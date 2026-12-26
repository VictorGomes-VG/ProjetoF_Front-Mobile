import { act, create, type ReactTestRenderer } from "react-test-renderer";
import RecuperarSenha from "../app/recuperar-senha";
import { requestPasswordReset, resetPassword } from "../app/services/friendZoneApi";

jest.mock("expo-router", () => ({ router: { replace: jest.fn() } }));
jest.mock("../app/services/friendZoneApi", () => ({ requestPasswordReset: jest.fn(), resetPassword: jest.fn() }));
jest.mock("react-native-safe-area-context", () => ({ SafeAreaView: require("react-native").View }));

test("recuperação orienta o usuário e permite redefinir a senha", async () => {
  jest.mocked(requestPasswordReset).mockResolvedValueOnce(undefined);
  jest.mocked(resetPassword).mockResolvedValueOnce(undefined);
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<RecuperarSenha />); });
  await act(async () => { screen.root.findByProps({ accessibilityLabel: "E-mail" }).props.onChangeText("pessoa@example.com"); });
  await act(async () => { screen.root.findByProps({ accessibilityLabel: "Enviar código" }).props.onPress(); });
  expect(requestPasswordReset).toHaveBeenCalledWith("pessoa@example.com");
  await act(async () => { screen.root.findByProps({ accessibilityLabel: "Código de recuperação" }).props.onChangeText("123456"); });
  await act(async () => { screen.root.findByProps({ accessibilityLabel: "Nova senha" }).props.onChangeText("senha-segura-123"); });
  await act(async () => { screen.root.findByProps({ accessibilityLabel: "Salvar nova senha" }).props.onPress(); });
  expect(resetPassword).toHaveBeenCalledWith("123456", "senha-segura-123");
  expect(screen.root.findAllByProps({ accessibilityRole: "header" })[0].props.children).toBe("Senha atualizada");
  await act(async () => screen.unmount());
});

test("e-mail inválido mostra uma mensagem sem solicitar recuperação", async () => {
  jest.mocked(requestPasswordReset).mockClear();
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<RecuperarSenha />); });
  await act(async () => { screen.root.findByProps({ accessibilityLabel: "E-mail" }).props.onChangeText("invalido"); });
  await act(async () => { screen.root.findByProps({ accessibilityLabel: "Enviar código" }).props.onPress(); });
  expect(requestPasswordReset).not.toHaveBeenCalled();
  expect(screen.root.findByProps({ accessibilityRole: "alert" }).props.children).toBe("Informe um e-mail válido.");
  await act(async () => screen.unmount());
});

test("falha de conexão explica como tentar novamente", async () => {
  jest.mocked(requestPasswordReset).mockRejectedValueOnce(new Error("Network request failed"));
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<RecuperarSenha />); });
  await act(async () => { screen.root.findByProps({ accessibilityLabel: "E-mail" }).props.onChangeText("pessoa@example.com"); });
  await act(async () => { screen.root.findByProps({ accessibilityLabel: "Enviar código" }).props.onPress(); });
  expect(screen.root.findByProps({ accessibilityRole: "alert" }).props.children).toBe("Não foi possível conectar. Confira sua internet e tente novamente.");
  await act(async () => screen.unmount());
});
