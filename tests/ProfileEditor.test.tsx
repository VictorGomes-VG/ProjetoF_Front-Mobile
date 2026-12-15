import { act, create, type ReactTestRenderer } from "react-test-renderer";
import ProfileEditor from "../app/components/ProfileEditor";
import { refreshCurrentUser, saveProfile } from "../app/data/authStore";
import * as ImagePicker from "expo-image-picker";
import { uploadProfilePhoto } from "../app/services/friendZoneApi";
import { type UserProfile } from "../app/services/friendZoneApi";

jest.mock("../app/data/authStore", () => ({ saveProfile: jest.fn(), refreshCurrentUser: jest.fn() }));
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock("../app/services/friendZoneApi", () => ({ ...jest.requireActual("../app/services/friendZoneApi"), uploadProfilePhoto: jest.fn() }));
jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: jest.requireActual("react-native").View }));

const user: UserProfile = { id: "1", fullName: "Marina", city: "Santos", email: "marina@example.test", bio: "Cinema", interests: ["Cinema", "Fotografia"], plan: "starter", maxEventCapacity: 10 };
let screen: ReactTestRenderer;
let onSaved: jest.Mock;
let onClose: jest.Mock;
const save = jest.mocked(saveProfile);

beforeEach(async () => {
  jest.clearAllMocks();
  onSaved = jest.fn();
  onClose = jest.fn();
  await act(async () => { screen = create(<ProfileEditor user={user} onSaved={onSaved} onClose={onClose} />); });
}, 15000);
afterEach(async () => { await act(async () => { screen.unmount(); }); });
async function change(label: string, value: string) {
  await act(async () => { screen.root.findByProps({ accessibilityLabel: label }).props.onChangeText(value); });
}
async function submit() {
  await act(async () => { screen.root.findByProps({ accessibilityLabel: "Salvar alterações" }).props.onPress(); });
}

test("unchanged profiles cannot be saved", () => {
  expect(screen.root.findByProps({ accessibilityLabel: "Salvar alterações" }).props.disabled).toBe(true);
});

test("a blank name produces a visible error without calling the API", async () => {
  await change("Nome", "   ");
  await submit();
  expect(save).not.toHaveBeenCalled();
  expect(screen.root.findByProps({ accessibilityRole: "alert" }).props.children).toContain("Informe seu nome");
});

test("failed saves keep edits and allow retry, including interests outside the catalog", async () => {
  save.mockRejectedValueOnce(new Error("Sem conexão"));
  await change("Nome", "  Marina Silva  ");
  await submit();
  expect(screen.root.findByProps({ accessibilityLabel: "Nome" }).props.value).toBe("  Marina Silva  ");
  expect(screen.root.findByProps({ accessibilityRole: "alert" }).props.children).toBe("Sem conexão");
  expect(onSaved).not.toHaveBeenCalled();
  save.mockResolvedValueOnce({ ...user, fullName: "Marina Silva" });
  await submit();
  expect(save).toHaveBeenLastCalledWith({ fullName: "Marina Silva", city: "Santos", bio: "Cinema", interests: ["Cinema", "Fotografia"] });
  expect(onSaved).toHaveBeenCalledTimes(1);
});

test("saving blocks duplicate requests and Android back dismissal", async () => {
  let resolve!: (value: UserProfile) => void;
  save.mockReturnValue(new Promise((done) => { resolve = done; }));
  await change("Cidade", "São Paulo");
  await submit();
  expect(screen.root.findByProps({ accessibilityLabel: "Salvar alterações" }).props.disabled).toBe(true);
  await submit();
  await act(async () => { screen.root.findByProps({ presentationStyle: "fullScreen" }).props.onRequestClose(); });
  expect(save).toHaveBeenCalledTimes(1);
  expect(onClose).not.toHaveBeenCalled();
  await act(async () => { resolve(user); });
  expect(onSaved).toHaveBeenCalledTimes(1);
});


test("a selected photo is uploaded on save and refreshes the current user", async () => {
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({ canceled: false, assets: [{ uri: "file:///test.jpg", mimeType: "image/jpeg" }] } as never);
  jest.mocked(uploadProfilePhoto).mockResolvedValueOnce({ id: "photo-1" });
  jest.mocked(refreshCurrentUser).mockResolvedValueOnce({ ...user, profilePhotoId: "photo-1" });
  await act(async () => { screen.root.findByProps({ accessibilityLabel: "Escolher foto de perfil" }).props.onPress(); });
  await submit();
  expect(uploadProfilePhoto).toHaveBeenCalledWith("file:///test.jpg", "image/jpeg");
  expect(refreshCurrentUser).toHaveBeenCalledTimes(1);
  expect(save).not.toHaveBeenCalled();
  expect(onSaved).toHaveBeenCalledTimes(1);
});

test("failed photo uploads show an error and keep the editor open", async () => {
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({ canceled: false, assets: [{ uri: "file:///test.jpg", mimeType: "image/jpeg" }] } as never);
  jest.mocked(uploadProfilePhoto).mockRejectedValueOnce(new Error("Foto muito grande"));
  await act(async () => { screen.root.findByProps({ accessibilityLabel: "Escolher foto de perfil" }).props.onPress(); });
  await submit();
  expect(screen.root.findByProps({ accessibilityRole: "alert" }).props.children).toBe("Foto muito grande");
  expect(onSaved).not.toHaveBeenCalled();
});

test("a photo picker failure is shown without losing edits", async () => {
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockRejectedValueOnce(new Error("Picker unavailable"));
  await change("Cidade", "São Paulo");
  await act(async () => { screen.root.findByProps({ accessibilityLabel: "Escolher foto de perfil" }).props.onPress(); });
  expect(screen.root.findByProps({ accessibilityRole: "alert" }).props.children).toContain("Não foi possível abrir suas fotos.");
  expect(screen.root.findByProps({ accessibilityLabel: "Cidade" }).props.value).toBe("São Paulo");
  expect(onClose).not.toHaveBeenCalled();
});
