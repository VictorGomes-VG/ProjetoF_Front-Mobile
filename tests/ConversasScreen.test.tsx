import { act, create, type ReactTestRenderer } from "react-test-renderer";
import Conversas from "../app/conversas";
import { listChats } from "../app/services/friendZoneApi";
import { AppState } from "react-native";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@react-navigation/native", () => ({ useIsFocused: () => true, useFocusEffect: (callback: () => void) => require("react").useEffect(callback, [callback]) }));
jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: require("react-native").View }));
jest.mock("../app/services/friendZoneApi", () => ({ listChats: jest.fn() }));
jest.mock("../app/data/authStore", () => ({ useAuthSession: () => ({ accessToken: null }) }));
jest.mock("../app/hooks/useChatRealtime", () => ({ useChatRealtime: () => false }));

test("filtra conversas por tipo e busca sem alterar os dados", async () => {
  Object.defineProperty(AppState, "currentState", { configurable: true, value: "active" });
  jest.mocked(listChats).mockResolvedValue([
    { id: "c1", title: "Pedal no parque", eventId: "e1", otherUserId: null, canSend: true, unread: 2, lastMessageAtUtc: null },
    { id: "c2", title: "André", eventId: null, otherUserId: "u1", canSend: true, unread: 0, lastMessageAtUtc: null },
  ]);
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<Conversas />); });
  expect(screen.root.findAllByProps({ children: "Pedal no parque" }).length).toBeGreaterThan(0);
  expect(screen.root.findAllByProps({ children: "André" }).length).toBeGreaterThan(0);
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Friends" }).props.onPress());
  expect(screen.root.findAllByProps({ children: "Pedal no parque" })).toHaveLength(0);
  expect(screen.root.findAllByProps({ children: "André" }).length).toBeGreaterThan(0);
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Buscar conversas" }).props.onChangeText("andre"));
  expect(screen.root.findAllByProps({ children: "André" }).length).toBeGreaterThan(0);
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Encontros" }).props.onPress());
  expect(screen.root.findAllByProps({ children: "Nenhuma conversa encontrada" }).length).toBeGreaterThan(0);
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Limpar busca" }).props.onPress());
  expect(screen.root.findAllByProps({ children: "Pedal no parque" }).length).toBeGreaterThan(0);
  await act(async () => screen.unmount());
});
