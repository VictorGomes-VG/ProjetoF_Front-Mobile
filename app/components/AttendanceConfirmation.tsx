import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { confirmAttendance, getAttendance, type AttendanceStatus } from "../services/friendZoneApi";
import { friendsZoneTheme as theme } from "../theme";

export default function AttendanceConfirmation({ eventId }: { eventId: string }) {
  const [status, setStatus] = useState<AttendanceStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => { let active = true; void getAttendance(eventId).then((result) => { if (active) setStatus(result); }).catch(() => { if (active) setError(true); }); return () => { active = false; }; }, [eventId]);
  async function confirm() {
    if (busy) return; setBusy(true);
    try { setStatus(await confirmAttendance(eventId)); setError(false); }
    catch (e) { Alert.alert("Não foi possível confirmar", e instanceof Error ? e.message : "Tente novamente."); }
    finally { setBusy(false); }
  }
  return <View style={styles.box}>{status?.confirmed ? <><Text style={styles.title}>Presença confirmada</Text><Text style={styles.text}>{status.word ? <>Palavra do encontro: <Text style={styles.title}>{status.word}</Text></> : "O anfitrião ainda não definiu a palavra do encontro."}</Text></> : error ? <Text style={styles.text}>Não foi possível carregar a confirmação.</Text> : status ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => void confirm()} style={styles.button}>{busy ? <ActivityIndicator color={theme.colors.onAction} /> : <Text style={styles.buttonText}>Confirmar que vou</Text>}</Pressable> : <ActivityIndicator color={theme.colors.secondary} />}</View>;
}
const styles = StyleSheet.create({ box: { paddingHorizontal: 14, paddingBottom: 14, gap: 5 }, title: { color: theme.colors.text, fontWeight: "800" }, text: { color: theme.colors.textMuted, fontSize: 13 }, button: { backgroundColor: theme.colors.action, borderRadius: 12, minHeight: 44, alignItems: "center", justifyContent: "center" }, buttonText: { color: theme.colors.onAction, fontWeight: "800" } });
