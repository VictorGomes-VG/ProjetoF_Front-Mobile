import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { decideParticipation, getMyRequest, getParticipationRequests, requestParticipation, type ParticipationRequest } from "../services/friendZoneApi";
import { friendsZoneTheme as theme, useThemeSettings } from "../theme";

type Props = { eventId: string; isOwner: boolean; isJoined: boolean; unavailable: boolean; full: boolean; onChanged: () => void };
export default function PrivateParticipation({ eventId, isOwner, isJoined, unavailable, full, onChanged }: Props) {
  useThemeSettings();
  const styles = createStyles();
  const [status, setStatus] = useState<string | null>(null);
  const [requests, setRequests] = useState<ParticipationRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => { setError(""); try { if (isOwner) setRequests(await getParticipationRequests(eventId)); else setStatus((await getMyRequest(eventId)).status); } catch { setError("Não foi possível carregar as solicitações."); } finally { setLoading(false); } }, [eventId, isOwner]);
  useEffect(() => { void load(); }, [load]);
  async function submit() { setBusy(true); try { await requestParticipation(eventId); setStatus("pending"); Alert.alert("Solicitação enviada", "O anfitrião receberá seu pedido."); } catch (e) { Alert.alert("Solicitação", e instanceof Error ? e.message : "Não foi possível solicitar."); } finally { setBusy(false); } }
  async function decide(userId: string, approved: boolean) { setBusy(true); try { await decideParticipation(eventId, userId, approved); await load(); onChanged(); } catch (e) { Alert.alert("Solicitação", e instanceof Error ? e.message : "Não foi possível responder."); } finally { setBusy(false); } }
  if (loading) return <ActivityIndicator color={theme.colors.secondary} />;
  if (error) return <View style={styles.box}><Text style={styles.hint}>{error}</Text><Pressable onPress={() => void load()}><Text style={styles.link}>Tentar novamente</Text></Pressable></View>;
  if (isOwner) return <View style={styles.box}><Text style={styles.title}>Solicitações de participação</Text>{requests.length === 0 ? <Text style={styles.hint}>Nenhuma solicitação pendente.</Text> : requests.map((item) => <View key={item.userId} style={styles.row}><Text style={styles.name}>{item.name}</Text><Pressable disabled={busy || unavailable} onPress={() => void decide(item.userId, false)} style={styles.decline}><Text style={styles.declineText}>Recusar</Text></Pressable><Pressable disabled={busy || unavailable} onPress={() => void decide(item.userId, true)} style={styles.approve}><Text style={styles.approveText}>Aceitar</Text></Pressable></View>)}</View>;
  if (isJoined) return null;
  return <View style={styles.box}><Pressable accessibilityRole="button" disabled={busy || unavailable || full || status === "pending"} onPress={() => void submit()} style={[styles.request, (busy || unavailable || full || status === "pending") && styles.disabled]}><Text style={styles.approveText}>{status === "pending" ? "Solicitação enviada" : unavailable ? "Encontro indisponível" : full ? "Encontro lotado" : "Solicitar participação"}</Text></Pressable><Text style={styles.hint}>{status === "pending" ? "Aguarde a resposta do anfitrião." : status === "rejected" ? "Seu pedido anterior não foi aprovado. Você pode solicitar novamente." : "O anfitrião precisa aprovar seu pedido."}</Text></View>;
}
function createStyles() {
  return StyleSheet.create({ box: { gap: 10, paddingVertical: 8 }, title: { color: theme.colors.text, fontSize: 15, fontWeight: "800" }, hint: { color: theme.colors.textMuted, fontSize: 13, lineHeight: 19 }, link: { color: theme.colors.secondary, fontWeight: "700" }, row: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }, name: { flex: 1, minWidth: 100, color: theme.colors.text, fontWeight: "700" }, approve: { backgroundColor: theme.colors.action, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 }, decline: { backgroundColor: theme.colors.secondarySoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 }, declineText: { color: theme.colors.secondary, fontWeight: "700" }, approveText: { color: theme.colors.onAction, fontWeight: "800" }, request: { backgroundColor: theme.colors.action, borderRadius: 12, minHeight: 48, alignItems: "center", justifyContent: "center" }, disabled: { opacity: 0.55 } });
}
