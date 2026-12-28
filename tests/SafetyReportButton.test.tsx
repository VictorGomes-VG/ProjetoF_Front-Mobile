import { act, create, type ReactTestRenderer } from "react-test-renderer";
import SafetyReportButton from "../app/components/SafetyReportButton";
import { reportSafety } from "../app/services/friendZoneApi";

jest.mock("../app/services/friendZoneApi", () => ({ reportSafety: jest.fn() }));

test("envia denúncia com motivo e confirma o recebimento", async () => {
  jest.mocked(reportSafety).mockResolvedValueOnce({ message: "Denúncia recebida para análise." });
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<SafetyReportButton targetType="message" targetId="42" label="Denunciar mensagem" />); });
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Denunciar mensagem" }).props.onPress());
  await act(async () => screen.root.findByProps({ accessibilityLabel: "Motivo da denúncia" }).props.onChangeText("Conteúdo inadequado"));
  const send = screen.root.findAllByProps({ accessibilityRole: "button" }).find(node => node.findAllByProps({ children: "Enviar denúncia" }).length > 0);
  expect(send).toBeDefined();
  await act(async () => send!.props.onPress());
  expect(reportSafety).toHaveBeenCalledWith("message", "42", "Conteúdo inadequado");
  expect(screen.root.findAllByProps({ children: "Denúncia recebida para análise." }).length).toBeGreaterThan(0);
  await act(async () => screen.unmount());
});
