import { act, create, type ReactTestRenderer } from "react-test-renderer";
import CommunityMembers from "../app/components/CommunityMembers";

jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: require("react-native").View }));
jest.mock("../app/services/friendZoneApi", () => ({ mediaUrl: (id: string) => `https://example.test/${id}` }));

test("busca membros e oferece gestão somente ao dono", async () => {
  const onProfile = jest.fn(); const onManage = jest.fn();
  const members = [{ userId: "owner", name: "Ana", canCreateEvents: true }, { userId: "guest", name: "André", canCreateEvents: false }];
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<CommunityMembers visible members={members} ownerId="owner" currentUserId="owner" onClose={() => {}} onProfile={onProfile} onManage={onManage} />); });
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Buscar participantes" }).props.onChangeText("andre"));
  expect(screen.root.findAllByProps({ accessibilityLabel: "Ver perfil de Ana" })).toHaveLength(0);
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Ver perfil de André" }).props.onPress());
  expect(onProfile).toHaveBeenCalledWith(members[1]);
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Gerenciar André" }).props.onPress());
  expect(onManage).toHaveBeenCalledWith(members[1]);
  await act(async () => screen.update(<CommunityMembers visible members={members} ownerId="owner" currentUserId="guest" onClose={() => {}} onProfile={onProfile} onManage={onManage} />));
  expect(screen.root.findAllByProps({ accessibilityLabel: "Gerenciar André" })).toHaveLength(0);
  await act(async () => screen.unmount());
});
