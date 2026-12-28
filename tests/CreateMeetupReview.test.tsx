import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import CriarEncontro from "../app/criar-encontro";
import ScalePressable from "../app/components/ScalePressable";
import { addEncontro } from "../app/data/encontrosStore";
import { fetchAvailableEventCategories, uploadEventPhotos } from "../app/services/friendZoneApi";
import type { Encontro } from "../app/data/mockEncontros";

jest.mock("react-native/Libraries/Modal/Modal", () => ({ default: jest.requireActual("react-native").View }));
jest.mock("expo-router", () => ({ router: { back: jest.fn(), replace: jest.fn() }, useLocalSearchParams: () => ({}) }));
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock("expo-location", () => ({
  reverseGeocodeAsync: jest.fn().mockResolvedValue([{ city: "São Paulo", district: "Pinheiros", street: "Rua dos Pinheiros", streetNumber: "220" }]),
}));
jest.mock("../src/components/AppMap", () => "MapMock");
jest.mock("../app/components/EventEmojiPicker", () => () => null);
jest.mock("../app/data/authStore", () => ({ useAuthSession: () => ({ user: { fullName: "Marina", maxEventCapacity: 10 } }) }));
jest.mock("../app/hooks/useUserLocation", () => ({ useUserLocation: () => ({ location: null }) }));
jest.mock("../app/data/encontrosStore", () => ({ addEncontro: jest.fn() }));
jest.mock("../app/services/friendZoneApi", () => ({ uploadEventPhotos: jest.fn(), fetchAvailableEventCategories: jest.fn().mockResolvedValue(["esporte", "networking", "games", "musica", "cafe", "role", "gastronomia", "natureza", "cultura", "cinema", "danca", "viagem", "outros", "mulheres"]) }));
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
  jest.mocked(Location.reverseGeocodeAsync).mockReset().mockResolvedValue([{ city: "São Paulo", district: "Pinheiros", street: "Rua dos Pinheiros", streetNumber: "220" }] as Awaited<ReturnType<typeof Location.reverseGeocodeAsync>>);
  jest.mocked(addEncontro).mockResolvedValue({ id: "created" } as Encontro);
  await act(async () => { screen = create(<CriarEncontro />); });
});

test("mostra Rolê quando a API libera a categoria", async () => {
  expect(content(screen.root)).toContain("Rolê");
  await press("Rolê");
  expect(button("Rolê").props.accessibilityState).toEqual({ selected: true });
});

test("permite selecionar a categoria Mulheres quando liberada", async () => {
  await press("Mulheres");
  expect(button("Mulheres").props.accessibilityState).toEqual({ selected: true });
});

test("esconde novas categorias quando o servidor ainda não as libera", async () => {
  jest.mocked(fetchAvailableEventCategories).mockResolvedValueOnce(["esporte", "networking", "games", "musica", "cafe"]);
  await act(async () => { screen = create(<CriarEncontro />); });
  expect(content(screen.root)).not.toContain("Rolê");
  expect(content(screen.root)).toContain("Esporte");
});

test("tocar em um estabelecimento seleciona o ponto e preserva o nome no endereço", async () => {
  await press("Selecionar no mapa");
  const map = screen.root.findAll(node => node.type === ("MapMock" as never))[0];
  await act(async () => { map.props.onPoiClick({ nativeEvent: { name: "Shopping Eldorado", placeId: "place-1", coordinate: { latitude: -23.57, longitude: -46.69 } } }); });
  expect(content(screen.root)).toContain("Shopping Eldorado");
  await act(async () => { map.props.onRegionChangeComplete({ latitude: -23.57, longitude: -46.69 }, { isGesture: false }); });
  expect(content(screen.root)).toContain("Shopping Eldorado");
  await press("Confirmar local");
  expect(screen.root.findByProps({ accessibilityLabel: "Endereço ou ponto de referência (opcional)" }).props.value).toBe("Shopping Eldorado · Rua dos Pinheiros, 220");
  expect(jest.mocked(Location.reverseGeocodeAsync)).toHaveBeenCalledWith({ latitude: -23.57, longitude: -46.69 });
});

test("mover o mapa depois de escolher um estabelecimento remove o nome anterior", async () => {
  await press("Selecionar no mapa");
  const map = screen.root.findAll(node => node.type === ("MapMock" as never))[0];
  await act(async () => { map.props.onPoiClick({ nativeEvent: { name: "Shopping Eldorado", placeId: "place-1", coordinate: { latitude: -23.57, longitude: -46.69 } } }); });
  await act(async () => { map.props.onRegionChangeComplete({ latitude: -23.58, longitude: -46.70 }, { isGesture: true }); });
  expect(content(screen.root)).not.toContain("Shopping Eldorado");
  await press("Confirmar local");
  expect(screen.root.findByProps({ accessibilityLabel: "Endereço ou ponto de referência (opcional)" }).props.value).toBe("Rua dos Pinheiros, 220");
});

test("sem endereço identificado mantém o nome e permite informar cidade manualmente", async () => {
  jest.mocked(Location.reverseGeocodeAsync).mockRejectedValue(new Error("offline"));
  await press("Selecionar no mapa");
  const map = screen.root.findAll(node => node.type === ("MapMock" as never))[0];
  await act(async () => { map.props.onPoiClick({ nativeEvent: { name: "Shopping Eldorado", placeId: "place-1", coordinate: { latitude: -23.57, longitude: -46.69 } } }); });
  await press("Confirmar local");
  expect(screen.root.findByProps({ accessibilityLabel: "Endereço ou ponto de referência (opcional)" }).props.value).toBe("Shopping Eldorado");
  await fill("Cidade", "São Paulo");
  expect(screen.root.findByProps({ accessibilityLabel: "Cidade" }).props.value).toBe("São Paulo");
});

test("resposta de endereço antiga não substitui a seleção mais recente", async () => {
  type Result = Awaited<ReturnType<typeof Location.reverseGeocodeAsync>>;
  let finishOld!: (value: Result) => void;
  jest.mocked(Location.reverseGeocodeAsync).mockReset()
    .mockImplementationOnce(() => new Promise(resolve => { finishOld = resolve; }))
    .mockResolvedValueOnce([{ street: "Rua Nova", streetNumber: "20", city: "São Paulo" }] as Result);
  await press("Selecionar no mapa");
  const map = screen.root.findAll(node => node.type === ("MapMock" as never))[0];
  await act(async () => { map.props.onPoiClick({ nativeEvent: { name: "Local antigo", placeId: "a", coordinate: { latitude: -23.57, longitude: -46.69 } } }); });
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 300)); });
  expect(finishOld).toBeDefined();
  await act(async () => { map.props.onPoiClick({ nativeEvent: { name: "Local novo", placeId: "b", coordinate: { latitude: -23.58, longitude: -46.70 } } }); });
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 300)); });
  await act(async () => { finishOld([{ street: "Rua Antiga", streetNumber: "1", city: "São Paulo" }] as Result); });
  expect(content(screen.root)).toContain("Local novo");
  expect(content(screen.root)).toContain("Rua Nova");
  expect(content(screen.root)).not.toContain("Rua Antiga");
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
