import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Alert } from "react-native";
import { router } from "expo-router";
import DesativarConta from "../app/desativar-conta";
import { deactivateAccount } from "../app/services/friendZoneApi";
import { logout } from "../app/data/authStore";

jest.mock("expo-router", () => ({ router: { back: jest.fn(), replace: jest.fn(), push: jest.fn() } }));
jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: require("react-native").View }));
jest.mock("../app/data/authStore", () => ({ logout: jest.fn() }));
jest.mock("../app/services/friendZoneApi", () => ({ deactivateAccount: jest.fn() }));

test("confirma a pausa antes de encerrar a sessão", async () => {
  jest.mocked(deactivateAccount).mockResolvedValueOnce(undefined);
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<DesativarConta />); });
  const button = screen.root.findAllByProps({ accessibilityRole: "button" }).find(node => node.findAllByProps({ children: "Desativar temporariamente" }).length > 0)!;
  await act(async () => button.props.onPress());
  expect(deactivateAccount).not.toHaveBeenCalled();
  await act(async () => { alert.mock.calls[0][2]!.find(action => action.style === "destructive")!.onPress!(); });
  expect(deactivateAccount).toHaveBeenCalled();
  expect(logout).toHaveBeenCalled();
  expect(router.replace).toHaveBeenCalledWith("/login");
  alert.mockRestore(); await act(async () => screen.unmount());
});

test("mantém a sessão quando a desativação falha", async () => {
  jest.clearAllMocks();
  jest.mocked(deactivateAccount).mockRejectedValueOnce(new Error("indisponível"));
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<DesativarConta />); });
  const button = screen.root.findAllByProps({ accessibilityRole: "button" }).find(node => node.findAllByProps({ children: "Desativar temporariamente" }).length > 0)!;
  await act(async () => button.props.onPress());
  await act(async () => { alert.mock.calls[0][2]!.find(action => action.style === "destructive")!.onPress!(); });
  expect(logout).not.toHaveBeenCalled();
  expect(screen.root.findByProps({ accessibilityRole: "alert" }).props.children).toMatch(/Não foi possível/);
  alert.mockRestore(); await act(async () => screen.unmount());
});
