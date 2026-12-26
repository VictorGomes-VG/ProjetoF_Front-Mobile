import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { eligibleFriends, requestFriend, fetchEventParticipants, fetchHostPresence, fetchRemovedParticipants, removeEventParticipant, restoreEventParticipant, verifyParticipantPresence, type EventParticipant, type HostPresence } from "../services/friendZoneApi";
import { getProfileInitials } from "../utils/profile";
import { friendsZoneTheme as theme, useThemeSettings } from "../theme";

function Avatar({ participant, size = 38 }: { participant: EventParticipant; size?: number }) {
  const styles = createStyles();
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [participant.photoUrl]);
  return <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
    {participant.photoUrl && !failed ? <Image source={{ uri: participant.photoUrl }} onError={() => setFailed(true)} style={{ width: size, height: size, borderRadius: size / 2 }} /> : <Text style={[styles.initials, { fontSize: size * 0.34 }]}>{getProfileInitials(participant.fullName)}</Text>}
  </View>;
}

export default function EventParticipants({ eventId, canView, count, isOwner = false, currentUserId, onChanged }: { eventId: string; canView: boolean; count: number; isOwner?: boolean; currentUserId?: string; onChanged?: () => void }) {
  useThemeSettings();
  const styles = createStyles();
  const [participants, setParticipants] = useState<EventParticipant[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const [retry, setRetry] = useState(0);
  const [removed, setRemoved] = useState<{ userId: string; name: string }[]>([]);
  const [presence, setPresence] = useState<HostPresence | null>(null);
  const [eligible, setEligible] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(() => setRetry((value) => value + 1), []);
  useEffect(() => {
    let active = true;
    setParticipants([]); setError(null);
    if (!canView) { setLoading(false); setVisible(false); return () => { active = false; }; }
    setLoading(true);
    fetchEventParticipants(eventId).then((result) => { if (active) setParticipants(result); }).catch(() => { if (active) setError("Não foi possível carregar os participantes."); }).finally(() => { if (active) setLoading(false); });
    void eligibleFriends(eventId).then((result) => { if (active) setEligible(result); }).catch(() => { if (active) setEligible([]); });
    if (isOwner) void fetchRemovedParticipants(eventId).then((items) => { if (active) setRemoved(items); }).catch(() => { if (active) setError("Não foi possível carregar os participantes removidos."); });
    if (isOwner) void fetchHostPresence(eventId).then((result) => { if (active) setPresence(result); }).catch(() => { if (active) setPresence(null); });
    return () => { active = false; };
  }, [eventId, canView, count, retry, isOwner]);

  function remove(person: EventParticipant) { Alert.alert("Remover participante?", `${person.fullName} perderá a vaga e não poderá entrar novamente até ser liberado.`, [{ text: "Cancelar", style: "cancel" }, { text: "Remover", style: "destructive", onPress: () => { void (async () => { setBusy(true); try { await removeEventParticipant(eventId, person.id); refresh(); onChanged?.(); } catch (e) { Alert.alert("Não foi possível remover", e instanceof Error ? e.message : "Tente novamente."); } finally { setBusy(false); } })(); } }]); }
  async function restore(userId: string) { setBusy(true); try { await restoreEventParticipant(eventId, userId); refresh(); } catch { Alert.alert("Não foi possível liberar", "Tente novamente."); } finally { setBusy(false); } }
  async function verify(userId: string) { setBusy(true); try { await verifyParticipantPresence(eventId, userId); refresh(); } catch (e) { Alert.alert("Não foi possível confirmar", e instanceof Error ? e.message : "Tente novamente."); } finally { setBusy(false); } }
  async function invite(userId: string) { setBusy(true); try { await requestFriend(userId, eventId); setEligible(items => items.filter(id => id !== userId)); Alert.alert("Solicitação enviada", "A pessoa poderá aceitar na aba Friends."); } catch (e) { Alert.alert("Não foi possível enviar", e instanceof Error ? e.message : "Tente novamente."); } finally { setBusy(false); } }

  if (!canView) return <Text style={styles.hint}>Participe do encontro para conhecer os participantes.</Text>;
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel="Ver participantes" onPress={() => setVisible(true)} style={styles.preview}>
      {loading ? <ActivityIndicator size="small" color={theme.colors.secondary} /> : error ? <Ionicons name="people-outline" size={20} color={theme.colors.secondary} /> : <View style={styles.stack}>{participants.slice(0, 4).map((person, i) => <View key={person.id} style={[styles.stacked, i > 0 && { marginLeft: -10 }]}><Avatar participant={person} /></View>)}</View>}
      <Text style={styles.link}>Ver participantes</Text><Ionicons name="chevron-forward" size={16} color={theme.colors.secondary} />
    </Pressable>
    <Modal visible={visible} transparent animationType="slide" onRequestClose={() => setVisible(false)}>
      <View style={styles.backdrop}><View style={styles.panel}>
        <View style={styles.header}><View><Text style={styles.title}>Participantes</Text><Text style={styles.subtitle}>{count} {count === 1 ? "pessoa confirmada" : "pessoas confirmadas"}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Fechar participantes" onPress={() => setVisible(false)} style={styles.close}><Ionicons name="close" size={24} color={theme.colors.text} /></Pressable></View>
        {eligible.length > 0 && <View style={{ gap: 6, marginBottom: 12 }}><Text style={styles.subtitle}>Pessoas que você conheceu neste encontro</Text>{participants.filter(p => eligible.includes(p.id)).map(person => <Pressable key={person.id} accessibilityRole="button" disabled={busy} onPress={() => void invite(person.id)}><Text style={styles.link}>Adicionar {person.fullName} como Friend</Text></Pressable>)}</View>}
        {loading ? <ActivityIndicator style={styles.feedback} color={theme.colors.secondary} /> : error ? <View style={styles.feedback}><Text style={styles.subtitle}>{error}</Text><Pressable onPress={refresh} accessibilityRole="button"><Text style={styles.link}>Tentar novamente</Text></Pressable></View> : <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>{participants.map((person) => { const entry = presence?.participants.find(p => p.userId === person.id); return <View key={person.id} style={styles.row}><Avatar participant={person} size={52} /><View style={{ flex: 1, gap: 6 }}><Text style={styles.name}>{person.fullName}</Text>{isOwner && person.id !== currentUserId && entry && (entry.verified ? <Text style={styles.link}>Comparecimento confirmado</Text> : presence?.canVerify ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => void verify(person.id)}><Text style={styles.link}>{entry.requested ? "Confirmar comparecimento solicitado" : "Confirmar comparecimento"}</Text></Pressable> : <Text style={styles.subtitle}>Confirmação após o início</Text>)}</View>{isOwner && person.id !== currentUserId && <Pressable accessibilityRole="button" accessibilityLabel={`Remover ${person.fullName}`} disabled={busy} onPress={() => remove(person)}><Text style={styles.remove}>Remover</Text></Pressable>}</View>; })}{isOwner && removed.length > 0 && <><Text style={styles.title}>Pessoas removidas</Text>{removed.map((person) => <View key={person.userId} style={styles.row}><Text style={styles.name}>{person.name}</Text><Pressable accessibilityRole="button" disabled={busy} onPress={() => void restore(person.userId)}><Text style={styles.link}>Liberar</Text></Pressable></View>)}</>}</ScrollView>}
      </View></View>
    </Modal>
  </>;
}
function createStyles() {
  return StyleSheet.create({
  hint: { color: theme.colors.textMuted, fontSize: 12, marginLeft: 24, lineHeight: 18 },
  preview: { flexDirection: "row", alignItems: "center", gap: 8, marginLeft: 22, minHeight: 44 },
  stack: { flexDirection: "row", paddingLeft: 2 }, stacked: { borderRadius: 24, borderWidth: 2, borderColor: theme.colors.surface },
  avatar: { alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.secondarySoft, overflow: "hidden" }, initials: { color: theme.colors.secondary, fontWeight: "800" },
  link: { color: theme.colors.secondary, fontSize: 13, fontWeight: "700" },
  remove: { color: theme.colors.danger, fontSize: 13, fontWeight: "700" },
  backdrop: { flex: 1, backgroundColor: theme.colors.overlay, justifyContent: "flex-end" },
  panel: { backgroundColor: theme.colors.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 22, paddingHorizontal: 20, paddingBottom: 28, maxHeight: "75%", minHeight: 180 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }, title: { fontSize: 21, fontWeight: "800", color: theme.colors.text }, subtitle: { fontSize: 13, color: theme.colors.textMuted, marginTop: 4 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: theme.colors.surfaceAlt, alignItems: "center", justifyContent: "center" },
  list: { flexGrow: 0 }, listContent: { paddingBottom: 10 }, row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 }, name: { flex: 1, fontSize: 15, color: theme.colors.text, fontWeight: "700" }, feedback: { paddingVertical: 20, gap: 12, alignItems: "center" },
});
}
