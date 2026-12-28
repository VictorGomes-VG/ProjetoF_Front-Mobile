import { act, create, type ReactTestRenderer } from "react-test-renderer";
import CommunityRequestProfile from "../app/components/CommunityRequestProfile";
import { getCommunityMemberProfile, getCommunityRequestProfile } from "../app/services/friendZoneApi";

jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: require("react-native").View }));
jest.mock("../app/services/friendZoneApi", () => ({ getCommunityMemberProfile: jest.fn(), getCommunityRequestProfile: jest.fn(), mediaUrl: (id: string) => `https://example.test/media/${id}` }));

test("abre o perfil básico de um membro e permite acessar seu perfil de Friend", async () => {
  jest.mocked(getCommunityMemberProfile).mockResolvedValueOnce({ userId: "user-2", name: "Bia", city: "São Paulo", bio: "Pedalo", interests: ["Ciclismo"], profilePhotoId: null });
  const onOpenFriend = jest.fn();
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<CommunityRequestProfile communityId="group-1" request={{ userId: "user-2" }} member onClose={() => {}} onOpenFriend={onOpenFriend} />); });
  expect(getCommunityMemberProfile).toHaveBeenCalledWith("group-1", "user-2");
  expect(screen.root.findAllByProps({ children: "Pedalo" }).length).toBeGreaterThan(0);
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Ver perfil completo e conversar" }).props.onPress());
  expect(onOpenFriend).toHaveBeenCalledTimes(1);
  await act(async () => screen.unmount());
});

test("mostra os dados de apresentação da solicitação e permite voltar", async () => {
  jest.mocked(getCommunityRequestProfile).mockResolvedValueOnce({ userId: "user-1", name: "Andreia", city: "São Paulo", bio: "Adoro correr", interests: ["Corrida"], profilePhotoId: null });
  const onClose = jest.fn();
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<CommunityRequestProfile communityId="group-1" request={{ userId: "user-1", name: "Andreia", createdAtUtc: "" }} onClose={onClose} />); });
  expect(getCommunityRequestProfile).toHaveBeenCalledWith("group-1", "user-1");
  expect(screen.root.findAllByProps({ children: "Adoro correr" }).length).toBeGreaterThan(0);
  expect(screen.root.findAllByProps({ children: "Corrida" }).length).toBeGreaterThan(0);
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Voltar para solicitações" }).props.onPress());
  expect(onClose).toHaveBeenCalledTimes(1);
  await act(async () => screen.unmount());
});

test("permite tentar novamente quando o perfil não carrega", async () => {
  jest.mocked(getCommunityRequestProfile).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ userId: "user-1", name: "Andreia", city: "", bio: "", interests: [], profilePhotoId: null });
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<CommunityRequestProfile communityId="group-1" request={{ userId: "user-1", name: "Andreia", createdAtUtc: "" }} onClose={() => {}} />); });
  expect(screen.root.findAllByProps({ accessibilityRole: "alert" }).length).toBeGreaterThan(0);
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Tentar carregar perfil novamente" }).props.onPress());
  expect(screen.root.findAllByProps({ children: "Andreia" }).length).toBeGreaterThan(0);
  await act(async () => screen.unmount());
});
