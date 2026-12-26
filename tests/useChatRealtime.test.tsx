import { useState } from "react";
import { AppState, Text } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { useChatRealtime } from "../app/hooks/useChatRealtime";

const mockHandlers: Record<string, (...args: any[]) => void> = {};
const mockConnection = {
  state: "Disconnected",
  on: jest.fn((name: string, handler: (...args: any[]) => void) => { mockHandlers[name] = handler; }),
  onreconnecting: jest.fn((handler: () => void) => { mockHandlers.reconnecting = handler; }),
  onreconnected: jest.fn((handler: () => void) => { mockHandlers.reconnected = handler; }),
  onclose: jest.fn((handler: () => void) => { mockHandlers.close = handler; }),
  start: jest.fn(async () => {}), stop: jest.fn(async () => {}),
};
jest.mock("@microsoft/signalr", () => ({
  HttpTransportType: { WebSockets: 1 }, LogLevel: { None: 6 },
  HubConnectionBuilder: class { withUrl() { return this; } configureLogging() { return this; } withAutomaticReconnect() { return this; } build() { return mockConnection; } },
}));
jest.mock("../app/services/friendZoneApi", () => ({ chatHubUrl: () => "http://127.0.0.1:5085/api/chat-hub" }));

function Probe() {
  const [refreshes, setRefreshes] = useState(0);
  const connected = useChatRealtime("token-de-teste", true, () => setRefreshes(value => value + 1));
  return <Text>{connected ? `conectado:${refreshes}` : `desconectado:${refreshes}`}</Text>;
}

test("atualiza ao conectar e receber sinal, e recupera após reconectar", async () => {
  Object.defineProperty(AppState, "currentState", { configurable: true, value: "active" });
  const listener = jest.spyOn(AppState, "addEventListener").mockReturnValue({ remove: jest.fn() });
  let screen!: ReactTestRenderer;
  await act(async () => { screen = create(<Probe />); });
  expect(screen.root.findAllByProps({ children: "conectado:1" }).length).toBeGreaterThan(0);
  await act(async () => mockHandlers.ChatChanged());
  expect(screen.root.findAllByProps({ children: "conectado:2" }).length).toBeGreaterThan(0);
  await act(async () => mockHandlers.reconnecting());
  expect(screen.root.findAllByProps({ children: "desconectado:2" }).length).toBeGreaterThan(0);
  await act(async () => mockHandlers.reconnected());
  expect(screen.root.findAllByProps({ children: "conectado:3" }).length).toBeGreaterThan(0);
  await act(async () => screen.unmount());
  expect(mockConnection.stop).toHaveBeenCalled(); listener.mockRestore();
});
