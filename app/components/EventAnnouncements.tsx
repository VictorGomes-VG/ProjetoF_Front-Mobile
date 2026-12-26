import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { fetchEventAnnouncements, publishEventAnnouncement, type EventAnnouncement } from "../services/friendZoneApi";
import { friendsZoneTheme as theme } from "../theme";

export default function EventAnnouncements({ eventId, isOwner, cancelled }: { eventId: string; isOwner: boolean; cancelled: boolean }) {
  const [items, setItems] = useState<EventAnnouncement[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => { let active = true; setBusy(true); setError(""); fetchEventAnnouncements(eventId).then(result => { if (active) setItems(result); }).catch(() => { if (active) setError("Não foi possível carregar os avisos. Confira sua conexão."); }).finally(() => { if (active) setBusy(false); }); return () => { active = false; }; }, [eventId, retry]);
  async function publish() {
    if (!message.trim() || busy) return;
    setBusy(true); setError("");
    try { const item = await publishEventAnnouncement(eventId, message.trim()); setItems(previous => [item, ...previous]); setMessage(""); }
    catch { setError("Não foi possível publicar o aviso. Tente novamente."); }
    finally { setBusy(false); }
  }
  return <View style={styles.card}>
    <Text accessibilityRole="header" style={styles.title}>Avisos do anfitrião</Text>
    <Text style={styles.muted}>Novidades para quem participa do encontro.</Text>
    {isOwner && !cancelled && <><TextInput value={message} onChangeText={setMessage} maxLength={1000} multiline placeholder="Compartilhe uma informação com os participantes" style={styles.input} /><Pressable accessibilityRole="button" disabled={busy || !message.trim()} onPress={() => void publish()} style={[styles.button, (busy || !message.trim()) && { opacity: 0.5 }]}><Text style={styles.buttonText}>Publicar aviso</Text></Pressable></>}
    {!!error && <><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Pressable accessibilityRole="button" onPress={() => setRetry(value => value + 1)} style={styles.retry}><Text style={styles.retryText}>Tentar novamente</Text></Pressable></>}
    {busy && <ActivityIndicator color={theme.colors.secondary} />}
    {!busy && !error && items.length === 0 && <Text style={styles.muted}>Nenhum aviso por enquanto.</Text>}
    {items.map(item => <View key={item.id} style={styles.notice}><Text style={styles.text}>{item.message}</Text><Text style={styles.muted}>{new Date(item.createdAtUtc).toLocaleString("pt-BR")}</Text></View>)}
  </View>;
}
const styles = StyleSheet.create({ card: { backgroundColor: theme.colors.surface, borderRadius: 20, borderWidth: 1, borderColor: theme.colors.border, padding: 16, gap: 10 }, title: { fontWeight: "800", fontSize: 17, color: theme.colors.text }, text: { color: theme.colors.text, lineHeight: 20 }, muted: { color: theme.colors.textMuted, fontSize: 12, lineHeight: 18 }, input: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, minHeight: 70, padding: 12, color: theme.colors.text }, button: { backgroundColor: theme.colors.action, borderRadius: 12, paddingVertical: 11, paddingHorizontal: 15, alignSelf: "flex-start" }, buttonText: { color: theme.colors.onAction, fontWeight: "800" }, notice: { padding: 12, borderRadius: 12, backgroundColor: theme.colors.surfaceAlt, gap: 6 }, error: { color: theme.colors.danger }, retry: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }, retryText: { color: theme.colors.secondary, fontWeight: "700" } });
