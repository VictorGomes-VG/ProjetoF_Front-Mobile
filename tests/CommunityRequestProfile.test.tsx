import { act, create, type ReactTestRenderer } from "react-test-renderer";
import CommunityRequestProfile from "../app/components/CommunityRequestProfile";
import { getCommunityRequestProfile } from "../app/services/friendZoneApi";

jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: require("react-native").View }));
jest.mock("../app/services/friendZoneApi", () => ({ getCommunityRequestProfile: jest.fn(), mediaUrl: (id: string) => `https://example.test/media/${id}` }));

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
