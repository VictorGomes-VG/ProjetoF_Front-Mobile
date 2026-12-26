import { act, create, type ReactTestRenderer } from "react-test-renderer";
import Friends from "../app/tabs/friends";
import { fetchFriends, listGroups } from "../app/services/friendZoneApi";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@react-navigation/native", () => ({ useFocusEffect: (callback: () => void) => require("react").useEffect(callback, [callback]) }));
jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: require("react-native").View }));
jest.mock("../app/data/authStore", () => ({ useAuthSession: () => ({ user: { id: "user-1" } }) }));
jest.mock("../app/services/friendZoneApi", () => ({ listGroups: jest.fn(), fetchFriends: jest.fn() }));

afterEach(() => jest.clearAllMocks());

test("Friends não mostra uma lista vazia enquanto os dados carregam", async () => {
  let resolveGroups!: (value: never[]) => void;
  let resolveFriends!: (value: never[]) => void;
  jest.mocked(listGroups).mockReturnValueOnce(new Promise(resolve => { resolveGroups = resolve; }));
  jest.mocked(fetchFriends).mockReturnValueOnce(new Promise(resolve => { resolveFriends = resolve; }));
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<Friends />); });
  expect(screen.root.findAllByProps({ children: "Carregando suas comunidades e Friends..." }).length).toBeGreaterThan(0);
  expect(screen.root.findAllByProps({ children: "Você ainda não participa de comunidades." })).toHaveLength(0);
  await act(async () => { resolveGroups([]); resolveFriends([]); });
  expect(screen.root.findAllByProps({ children: "Você ainda não participa de comunidades." }).length).toBeGreaterThan(0);
  await act(async () => screen.unmount());
});

test("erro nas comunidades oferece nova tentativa sem ocultar Friends", async () => {
  jest.mocked(listGroups).mockRejectedValueOnce(new Error("offline"));
  jest.mocked(fetchFriends).mockResolvedValueOnce([]);
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<Friends />); });
  expect(screen.root.findAllByProps({ children: "Não foi possível carregar as comunidades. Confira sua conexão e tente novamente." }).length).toBeGreaterThan(0);
  expect(screen.root.findAllByProps({ children: "Tentar novamente" }).length).toBeGreaterThan(0);
  expect(screen.root.findAllByProps({ children: "Suas conexões" }).length).toBeGreaterThan(0);
  await act(async () => screen.unmount());
});
