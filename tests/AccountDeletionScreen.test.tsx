import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Alert } from "react-native";
import ExcluirConta from "../app/excluir-conta";
import { confirmAccountDeletion, requestAccountDeletion } from "../app/services/friendZoneApi";
import { logout } from "../app/data/authStore";
import { router } from "expo-router";

jest.mock("expo-router", () => ({ router: { back: jest.fn(), replace: jest.fn() } }));
jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: require("react-native").View }));
jest.mock("../app/data/authStore", () => ({ useAuthSession: () => ({ user: { email: "user@example.test" } }), logout: jest.fn() }));
jest.mock("../app/services/friendZoneApi", () => ({ requestAccountDeletion: jest.fn(), confirmAccountDeletion: jest.fn() }));

test("solicita código e exige confirmação antes de excluir", async () => {
  jest.mocked(requestAccountDeletion).mockResolvedValueOnce({ message: "Código enviado" });
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<ExcluirConta />); });
  const button = (label: string) => screen.root.findAllByProps({ accessibilityRole: "button" }).find(node => node.findAllByProps({ children: label }).length > 0)!;
  await act(async () => button("Enviar código").props.onPress());
  expect(requestAccountDeletion).toHaveBeenCalledWith("user@example.test");
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Código de exclusão" }).props.onChangeText("A".repeat(64)));
  await act(async () => button("Excluir minha conta").props.onPress());
  expect(alert).toHaveBeenCalled();
  expect(confirmAccountDeletion).not.toHaveBeenCalled();
  alert.mockRestore(); await act(async () => screen.unmount());
});

test("confirma a exclusão, encerra a sessão e retorna ao login", async () => {
  jest.mocked(requestAccountDeletion).mockResolvedValueOnce({ message: "Código enviado" });
  jest.mocked(confirmAccountDeletion).mockResolvedValueOnce(undefined);
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<ExcluirConta />); });
  const button = (label: string) => screen.root.findAllByProps({ accessibilityRole: "button" }).find(node => node.findAllByProps({ children: label }).length > 0)!;
  await act(async () => button("Enviar código").props.onPress());
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Código de exclusão" }).props.onChangeText("A".repeat(64)));
  await act(async () => button("Excluir minha conta").props.onPress());
  const actions = alert.mock.calls[0][2]!;
  await act(async () => { actions.find(action => action.style === "destructive")!.onPress!(); });
  expect(confirmAccountDeletion).toHaveBeenCalledWith("A".repeat(64));
  expect(logout).toHaveBeenCalled();
  expect(router.replace).toHaveBeenCalledWith("/login");
  alert.mockRestore(); await act(async () => screen.unmount());
});
