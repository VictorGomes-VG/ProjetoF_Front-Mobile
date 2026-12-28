import { useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { reportSafety, type SafetyTarget } from "../services/friendZoneApi";
import { friendsZoneTheme as theme } from "../theme";

export default function SafetyReportButton({ targetType, targetId, label = "Denunciar" }: { targetType: SafetyTarget; targetId: string; label?: string }) {
  const [open, setOpen] = useState(false); const [reason, setReason] = useState(""); const [busy, setBusy] = useState(false); const [message, setMessage] = useState("");
  async function send() {
    if (busy) return;
    if (!reason.trim()) { setMessage("Conte o motivo da denúncia."); return; }
    setBusy(true); setMessage("");
    try { const result = await reportSafety(targetType, targetId, reason.trim()); setReason(""); setMessage(result.message); }
    catch { setMessage("Não foi possível enviar. Confira sua conexão e tente novamente."); }
    finally { setBusy(false); }
  }
  return <><Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { setMessage(""); setOpen(true); }} style={styles.trigger}><Ionicons name="flag-outline" size={17} color={theme.colors.textMuted} /><Text style={styles.triggerText}>{label}</Text></Pressable>
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => !busy && setOpen(false)}><View style={styles.backdrop}><View style={styles.card}><Text accessibilityRole="header" style={styles.title}>Enviar denúncia</Text><Text style={styles.copy}>Conte o que aconteceu. Nossa equipe vai analisar a denúncia.</Text><TextInput accessibilityLabel="Motivo da denúncia" multiline maxLength={1000} editable={!busy} value={reason} onChangeText={setReason} placeholder="Descreva o motivo" style={styles.input} />{!!message && <Text accessibilityLiveRegion="polite" style={styles.copy}>{message}</Text>}<View style={styles.actions}><Pressable accessibilityRole="button" onPress={() => setOpen(false)} disabled={busy} style={styles.secondary}><Text style={styles.text}>Fechar</Text></Pressable><Pressable accessibilityRole="button" onPress={() => void send()} disabled={busy} style={styles.primary}>{busy ? <ActivityIndicator color={theme.colors.text} /> : <Text style={styles.text}>Enviar denúncia</Text>}</Pressable></View></View></View></Modal></>;
}
const styles = StyleSheet.create({ trigger: { alignSelf: "flex-start", minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6 }, triggerText: { color: theme.colors.textMuted, fontSize: 13, fontWeight: "700" }, backdrop: { flex: 1, backgroundColor: "#0008", justifyContent: "center", padding: 20 }, card: { backgroundColor: theme.colors.surface, borderRadius: 22, padding: 20, gap: 14 }, title: { color: theme.colors.text, fontSize: 20, fontWeight: "800" }, copy: { color: theme.colors.textMuted, lineHeight: 20 }, input: { color: theme.colors.text, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 14, minHeight: 100, padding: 12, textAlignVertical: "top" }, actions: { flexDirection: "row", justifyContent: "flex-end", gap: 10 }, primary: { padding: 13, borderRadius: 13, backgroundColor: theme.colors.action }, secondary: { padding: 13, borderRadius: 13, backgroundColor: theme.colors.surfaceAlt }, text: { color: theme.colors.text, fontWeight: "700" } });
