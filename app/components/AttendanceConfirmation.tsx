import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { confirmAttendance, getAttendance, requestPresenceVerification, type AttendanceStatus } from "../services/friendZoneApi";
import { friendsZoneTheme as theme } from "../theme";

export default function AttendanceConfirmation({ eventId, allowSelfConfirm = true }: { eventId: string; allowSelfConfirm?: boolean }) {
  const [status, setStatus] = useState<AttendanceStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => { let active = true; setError(false); setStatus(null); void getAttendance(eventId).then((result) => { if (active) setStatus(result); }).catch(() => { if (active) setError(true); }); return () => { active = false; }; }, [eventId, retry]);
  async function confirm() {
    if (busy) return; setBusy(true);
    try { await confirmAttendance(eventId); setStatus(await getAttendance(eventId)); setError(false); }
    catch (e) { Alert.alert("Não foi possível confirmar", e instanceof Error ? e.message : "Tente novamente."); }
    finally { setBusy(false); }
  }
  async function requestPresence() {
    setBusy(true); try { await requestPresenceVerification(eventId); setStatus(await getAttendance(eventId)); }
    catch (e) { Alert.alert("Não foi possível solicitar", e instanceof Error ? e.message : "Tente novamente."); } finally { setBusy(false); }
  }
  return <View style={styles.box}>{status?.confirmed ? <><Text style={styles.title}>Você confirmou que vai</Text><Text style={styles.text}>{status.word ? <>Palavra do encontro: <Text style={styles.title}>{status.word}</Text></> : "O anfitrião ainda não definiu a palavra do encontro."}</Text></> : error ? <><Text accessibilityRole="alert" style={styles.text}>Não foi possível carregar a confirmação.</Text><Pressable accessibilityRole="button" onPress={() => setRetry(value => value + 1)} style={styles.retry}><Text style={styles.retryText}>Tentar novamente</Text></Pressable></> : status && allowSelfConfirm ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => void confirm()} style={styles.button}>{busy ? <ActivityIndicator color={theme.colors.onAction} /> : <Text style={styles.buttonText}>Confirmar que vou</Text>}</Pressable> : !status ? <ActivityIndicator color={theme.colors.secondary} /> : null}
    {status?.presenceVerified ? <Text style={styles.title}>Comparecimento confirmado pelo anfitrião</Text> : status?.presenceRequested ? <Text style={styles.text}>Solicitação de comparecimento enviada ao anfitrião.</Text> : status?.canRequestPresence ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => void requestPresence()} style={styles.button}><Text style={styles.buttonText}>Solicitar confirmação de comparecimento</Text></Pressable> : null}
  </View>;
}
const styles = StyleSheet.create({ box: { paddingHorizontal: 14, paddingBottom: 14, gap: 5 }, title: { color: theme.colors.text, fontWeight: "800" }, text: { color: theme.colors.textMuted, fontSize: 13 }, button: { backgroundColor: theme.colors.action, borderRadius: 12, minHeight: 44, alignItems: "center", justifyContent: "center" }, buttonText: { color: theme.colors.onAction, fontWeight: "800" }, retry: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }, retryText: { color: theme.colors.secondary, fontWeight: "700" } });
