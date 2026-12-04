import { act, create, type ReactTestRenderer } from "react-test-renderer";
import EventEditor from "../app/components/EventEditor";
import { editEncontro } from "../app/data/encontrosStore";
import { type Encontro } from "../app/data/mockEncontros";
import { ApiError } from "../app/services/friendZoneApi";

jest.mock("../app/data/encontrosStore", () => ({ editEncontro: jest.fn() }));
jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: jest.requireActual("react-native").View }));
const event = { id: "event", titulo: "Café", descricao: "Amigos", data: "2030-01-01", hora: "18:00", capacidade: 6, participantes: 3, version: 2, endereco: "Praça", latitude: -23, longitude: -46 } as Encontro;
let screen: ReactTestRenderer;
const onSaved = jest.fn();
beforeEach(async () => { jest.clearAllMocks(); await act(async () => { screen = create(<EventEditor event={event} onClose={jest.fn()} onSaved={onSaved} />); }); });
afterEach(async () => { await act(async () => screen.unmount()); });
async function save() { await act(async () => { screen.root.findByProps({ title: "Salvar alterações" }).props.onPress(); }); }
test("capacity cannot drop below confirmed participants", async () => {
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Capacidade" }).props.onChangeText("2"));
  await save();
  expect(editEncontro).not.toHaveBeenCalled();
});
test("conflict preserves edits and requires reopening before retry", async () => {
  jest.mocked(editEncontro).mockRejectedValue(new ApiError("Changed", 409));
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Título" }).props.onChangeText("Novo título"));
  await save();
  expect(screen.root.findByProps({ accessibilityLabel: "Título" }).props.value).toBe("Novo título");
  expect(screen.root.findByProps({ title: "Salvar alterações" }).props.disabled).toBe(true);
  expect(onSaved).not.toHaveBeenCalled();
});
