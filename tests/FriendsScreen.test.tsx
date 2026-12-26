import { act, create, type ReactTestRenderer } from "react-test-renderer";
import Friends from "../app/tabs/friends";
import { fetchFriends, getGroup, groupEvents, groupMembers, groupRequests, listGroups } from "../app/services/friendZoneApi";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@react-navigation/native", () => ({ useFocusEffect: (callback: () => void) => require("react").useEffect(callback, [callback]) }));
jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: require("react-native").View }));
jest.mock("../app/data/authStore", () => ({ useAuthSession: () => ({ user: { id: "user-1" } }) }));
jest.mock("../app/services/friendZoneApi", () => ({ listGroups: jest.fn(), fetchFriends: jest.fn(), getGroup: jest.fn(), groupEvents: jest.fn(), groupMembers: jest.fn(), groupRequests: jest.fn() }));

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
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Minhas comunidades" }).props.onPress());
  expect(screen.root.findAllByProps({ children: "Você ainda não participa de comunidades." }).length).toBeGreaterThan(0);
  await act(async () => screen.unmount());
});

test("voltar dos detalhes preserva a área de comunidades", async () => {
  const group = { id: "g1", name: "Pedal", description: "Vamos pedalar", interests: "Ciclismo", ownerId: "user-1", memberCount: 1, isMember: true, requestStatus: null, canCreateEvents: true };
  jest.mocked(listGroups).mockResolvedValue([group]);
  jest.mocked(fetchFriends).mockResolvedValue([]);
  jest.mocked(getGroup).mockResolvedValue(group);
  jest.mocked(groupMembers).mockResolvedValue([]);
  jest.mocked(groupRequests).mockResolvedValue([]);
  jest.mocked(groupEvents).mockResolvedValue([]);
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<Friends />); });
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Minhas comunidades" }).props.onPress());
  const card = screen.root.findAll(node => node.props.accessibilityRole === "button" && node.findAllByProps({ children: "Pedal" }).length > 0)[0];
  await act(async () => card.props.onPress());
  expect(screen.root.findAllByProps({ children: "Próximos encontros" }).length).toBeGreaterThan(0);
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Voltar para Friends" }).props.onPress());
  expect(screen.root.findByProps({ accessibilityLabel: "Comunidades" }).props.accessibilityState.selected).toBe(true);
  expect(screen.root.findByProps({ accessibilityLabel: "Minhas comunidades" }).props.accessibilityState.selected).toBe(true);
  await act(async () => screen.unmount());
});

test("separa comunidades descobertas e minhas e preserva buscas independentes", async () => {
  const common = { description: "Amizades", ownerId: "outro", memberCount: 1, requestStatus: null };
  jest.mocked(listGroups).mockResolvedValue([{ ...common, id: "g1", name: "Pedal", interests: "Ciclismo", isMember: true }, { ...common, id: "g2", name: "Trilha", interests: "Natureza", isMember: false }]);
  jest.mocked(fetchFriends).mockResolvedValue([]);
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<Friends />); });
  expect(screen.root.findByProps({ accessibilityLabel: "Descobrir" }).props.accessibilityState.selected).toBe(true);
  expect(screen.root.findAllByProps({ children: "Trilha" }).length).toBeGreaterThan(0);
  expect(screen.root.findAllByProps({ children: "Pedal" })).toHaveLength(0);
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Buscar comunidades" }).props.onChangeText("Trilha"));
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Minhas comunidades" }).props.onPress());
  expect(screen.root.findByProps({ accessibilityLabel: "Buscar comunidades" }).props.value).toBe("");
  expect(screen.root.findAllByProps({ children: "Pedal" }).length).toBeGreaterThan(0);
  expect(screen.root.findAllByProps({ children: "Trilha" })).toHaveLength(0);
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Descobrir" }).props.onPress());
  expect(screen.root.findByProps({ accessibilityLabel: "Buscar comunidades" }).props.value).toBe("Trilha");
  expect(screen.root.findAllByProps({ children: "Criar comunidade" }).length).toBeGreaterThan(0);
  await act(async () => screen.unmount());
});

test("erro nas comunidades oferece nova tentativa sem ocultar Friends", async () => {
  jest.mocked(listGroups).mockRejectedValueOnce(new Error("offline"));
  jest.mocked(fetchFriends).mockResolvedValueOnce([]);
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<Friends />); });
  expect(screen.root.findAllByProps({ children: "Não foi possível carregar as comunidades. Confira sua conexão e tente novamente." }).length).toBeGreaterThan(0);
  expect(screen.root.findAllByProps({ children: "Tentar novamente" }).length).toBeGreaterThan(0);
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Amigos" }).props.onPress());
  expect(screen.root.findAllByProps({ children: "Suas conexões" }).length).toBeGreaterThan(0);
  expect(screen.root.findAllByProps({ children: "Não foi possível carregar as comunidades. Confira sua conexão e tente novamente." })).toHaveLength(0);
  await act(async () => screen.unmount());
});

test("alterna entre comunidades e amigos sem misturar conteúdo", async () => {
  jest.mocked(listGroups).mockResolvedValueOnce([]);
  jest.mocked(fetchFriends).mockResolvedValueOnce([{ userId: "u2", name: "Ana", profilePhotoId: null, status: "accepted", incoming: false, eventId: "e1" }]);
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<Friends />); });
  expect(screen.root.findByProps({ accessibilityLabel: "Comunidades" }).props.accessibilityState.selected).toBe(true);
  expect(screen.root.findAllByProps({ children: "Ana" })).toHaveLength(0);
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Amigos" }).props.onPress());
  expect(screen.root.findByProps({ accessibilityLabel: "Amigos" }).props.accessibilityState.selected).toBe(true);
  expect(screen.root.findAllByProps({ children: "Ana" }).length).toBeGreaterThan(0);
  expect(screen.root.findAllByProps({ accessibilityLabel: "Buscar comunidades" })).toHaveLength(0);
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Comunidades" }).props.onPress());
  expect(screen.root.findAllByProps({ accessibilityLabel: "Buscar comunidades" }).length).toBeGreaterThan(0);
  await act(async () => screen.unmount());
});
