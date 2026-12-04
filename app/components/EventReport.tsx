import { useRef, useState } from "react";
import { Button, Text, TextInput, View } from "react-native";
import { reportEvent } from "../services/friendZoneApi";

export default function EventReport({ eventId }: { eventId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  async function send() {
    if (pending.current) return;
    if (!reason.trim()) { setError("Descreva o motivo da denúncia."); return; }
    pending.current = true;
    setBusy(true);
    setError("");
    try { await reportEvent(eventId, reason.trim()); setSent(true); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível enviar a denúncia."); }
    finally { pending.current = false; setBusy(false); }
  }
  if (sent) return <Text accessibilityRole="alert">Denúncia recebida para análise.</Text>;
  return <View style={{ gap: 10, paddingVertical: 16 }}>
    <Button title={open ? "Fechar denúncia" : "Denunciar encontro"} onPress={() => setOpen(!open)} disabled={busy} />
    {open ? <>
      <Text>Descreva o que aconteceu. A denúncia será enviada para análise.</Text>
      <TextInput accessibilityLabel="Motivo da denúncia" placeholder="Motivo da denúncia" value={reason} onChangeText={setReason} maxLength={1000} multiline editable={!busy} style={{ borderWidth: 1, borderColor: "#94A3B8", borderRadius: 8, padding: 12 }} />
      {error ? <Text accessibilityRole="alert">{error}</Text> : null}
      <Button title={busy ? "Enviando..." : "Enviar denúncia"} onPress={() => void send()} disabled={busy} />
    </> : null}
  </View>;
}
