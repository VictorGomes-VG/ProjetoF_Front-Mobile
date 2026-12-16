import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";
import * as ImagePicker from "expo-image-picker";
import CriarEncontro from "../app/criar-encontro";
import ScalePressable from "../app/components/ScalePressable";
import { addEncontro } from "../app/data/encontrosStore";
import { uploadEventPhotos } from "../app/services/friendZoneApi";
import type { Encontro } from "../app/data/mockEncontros";

jest.mock("react-native/Libraries/Modal/Modal", () => ({ default: jest.requireActual("react-native").View }));
jest.mock("expo-router", () => ({ router: { back: jest.fn(), replace: jest.fn() } }));
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock("expo-location", () => ({
  reverseGeocodeAsync: jest.fn().mockResolvedValue([{ city: "São Paulo", district: "Pinheiros", street: "Rua dos Pinheiros", streetNumber: "220" }]),
}));
jest.mock("../src/components/AppMap", () => "MapMock");
jest.mock("../app/components/EventEmojiPicker", () => () => null);
jest.mock("../app/data/authStore", () => ({ useAuthSession: () => ({ user: { fullName: "Marina", maxEventCapacity: 10 } }) }));
jest.mock("../app/hooks/useUserLocation", () => ({ useUserLocation: () => ({ location: null }) }));
jest.mock("../app/data/encontrosStore", () => ({ addEncontro: jest.fn() }));
jest.mock("../app/services/friendZoneApi", () => ({ uploadEventPhotos: jest.fn() }));
jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: jest.requireActual("react-native").View }));

function content(node: ReactTestInstance): string {
  return node.children.map((child) => typeof child === "string" ? child : content(child)).join("");
}

let screen: ReactTestRenderer;

function button(name: string) {
  const matches = (node: ReactTestInstance) => node.props.accessibilityLabel === name || node.findAll((part) => part.props.children === name).length > 0;
  const hit = screen.root.findAllByType(ScalePressable).find(matches) ?? screen.root.findAll((node) => typeof node.props.onPress === "function" && node.props.accessibilityRole === "button").find(matches);
  if (!hit) throw new Error(`Button not found: ${name}`);
  return hit;
}

async function press(name: string) {
  await act(async () => { await button(name).props.onPress(); });
}

async function fill(name: string, value: string) {
  await act(async () => { screen.root.findAll((input) => input.props.accessibilityLabel === name && typeof input.props.onChangeText === "function")[0].props.onChangeText(value); });
}

async function addRequiredDetails() {
  await fill("Título", "Café em Pinheiros");
  await fill("Palavra do encontro", "amizade");
  await fill("Descrição", "Vamos conhecer um café novo.");
  await press("Selecionar no mapa");
  await press("Confirmar local");
  await fill("Cidade", "São Paulo");
}

beforeEach(async () => {
  jest.clearAllMocks();
  jest.mocked(addEncontro).mockResolvedValue({ id: "created" } as Encontro);
  await act(async () => { screen = create(<CriarEncontro />); });
});

afterEach(async () => {
  await act(async () => { screen.unmount(); });
});

test("incomplete fields show a review error and do not send the request", async () => {
  await press("Revisar encontro");
  expect(content(screen.root)).toContain("Revise os campos abaixo");
  expect(content(screen.root)).toContain("Título · Descrição · Cidade · Local no mapa");
  expect(addEncontro).not.toHaveBeenCalled();
});

test("preview is read-only, supports returning to edit and publishes only on confirmation", async () => {
  await addRequiredDetails();
  await press("Privado");
  await press("Pago");
  await press("Revisar encontro");
  expect(content(screen.root)).toContain("Privado · requer aprovação");
  expect(content(screen.root)).toContain("3 vagas");
  expect(content(screen.root)).toContain("Café em Pinheiros");
  expect(addEncontro).not.toHaveBeenCalled();
  await press("Voltar e editar");
  await fill("Título", "Encontro no café");
  await press("Revisar encontro");
  expect(content(screen.root)).toContain("Encontro no café");
  await press("Publicar encontro");
  expect(addEncontro).toHaveBeenCalledTimes(1);
  expect(addEncontro).toHaveBeenCalledWith(expect.objectContaining({ titulo: "Encontro no café", attendanceWord: "amizade", isPrivate: true, preco: "pago", capacidade: 4, participantes: 1, cidade: "São Paulo" }));
  expect(content(screen.root)).toContain("Encontro publicado");
});

test("photo retry reuses the existing event without creating another", async () => {
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({ canceled: false, assets: [{ uri: "file:///photo.jpg", width: 1, height: 1, mimeType: "image/jpeg" }] });
  jest.mocked(uploadEventPhotos).mockRejectedValueOnce(new Error("offline"));
  await addRequiredDetails();
  await press("Escolher fotos");
  await press("Revisar encontro");
  await press("Publicar encontro");
  expect(content(screen.root)).toContain("O encontro já foi criado");
  await press("Tentar enviar fotos novamente");
  expect(addEncontro).toHaveBeenCalledTimes(1);
  expect(uploadEventPhotos).toHaveBeenCalledTimes(2);
  expect(uploadEventPhotos).toHaveBeenLastCalledWith("created", [{ uri: "file:///photo.jpg", mimeType: "image/jpeg" }]);
  expect(content(screen.root)).toContain("Encontro publicado");
});
