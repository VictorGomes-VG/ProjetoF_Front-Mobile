import { useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import { HubConnectionBuilder, HttpTransportType, LogLevel } from "@microsoft/signalr";
import { chatHubUrl } from "../services/friendZoneApi";

// The hub only sends refresh signals. Messages are always fetched through the API.
export function useChatRealtime(token: string | null, enabled: boolean, onChange: () => void) {
  const [connected, setConnected] = useState(false);
  const callback = useRef(onChange);
  callback.current = onChange;
  useEffect(() => {
    if (!token || !enabled || Platform.OS === "web") { setConnected(false); return; }
    let active = true;
    let foreground = AppState.currentState === "active";
    let retry: ReturnType<typeof setTimeout> | undefined;
    let startPending = false;
    const connection = new HubConnectionBuilder().withUrl(chatHubUrl(), {
      accessTokenFactory: () => token,
      transport: HttpTransportType.WebSockets,
      skipNegotiation: true,
    }).configureLogging(LogLevel.None).withAutomaticReconnect([0, 2000, 10000, 30000]).build();
    const schedule = () => {
      if (!active || !foreground || retry) return;
      retry = setTimeout(() => { retry = undefined; void start(); }, 10000);
    };
    const start = async () => {
      if (!active || !foreground || startPending || connection.state !== "Disconnected") return;
      startPending = true;
      try { await connection.start(); if (active && foreground) { setConnected(true); callback.current(); } else await connection.stop(); }
      catch { if (active) { setConnected(false); schedule(); } }
      finally { startPending = false; }
    };
    connection.on("ChatChanged", () => { if (active && foreground) callback.current(); });
    connection.onreconnecting(() => { if (active) setConnected(false); });
    connection.onreconnected(() => { if (active && foreground) { setConnected(true); callback.current(); } });
    connection.onclose(() => { if (active) { setConnected(false); schedule(); } });
    const app = AppState.addEventListener("change", state => {
      foreground = state === "active";
      if (foreground) void start();
      else { if (retry) { clearTimeout(retry); retry = undefined; } setConnected(false); void connection.stop().catch(() => {}); }
    });
    if (foreground) void start();
    return () => { active = false; if (retry) clearTimeout(retry); app.remove(); setConnected(false); void connection.stop().catch(() => {}); };
  }, [token, enabled]);
  return connected;
}
