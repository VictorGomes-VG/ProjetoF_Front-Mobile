import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useAuthSession } from "../data/authStore";
import FriendProfile from "../components/FriendProfile";
import { friendsZoneTheme as theme } from "../theme";
import { acceptFriend, blockFriend, fetchFriends, removeFriend, createGroup, decideGroupRequest, getGroup, groupEvents, groupMembers, groupRequests, listGroups, removeGroupMember, requestGroup, setGroupPermission, type FriendEntry, type Community, type CommunityEvent, type CommunityMember, type ParticipationRequest } from "../services/friendZoneApi";

const normalize = (value: string) => value.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
const groupInterests = (value: string) => value.split(/[,;]+/).map(part => part.trim()).filter(Boolean);

export default function Friends() {
  const session = useAuthSession();
  const [groups, setGroups] = useState<Community[]>([]);
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [friendProfile, setFriendProfile] = useState<FriendEntry | null>(null);
  const [friendsError, setFriendsError] = useState(false);
  const [selected, setSelected] = useState<Community | null>(null);
  const [members, setMembers] = useState<CommunityMember[]>([]);
  const [events, setEvents] = useState<CommunityEvent[]>([]);
  const [requests, setRequests] = useState<ParticipationRequest[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [interests, setInterests] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setRefreshing(true); setError(null);
    const [groupResult, friendResult] = await Promise.allSettled([listGroups(), fetchFriends()]);
    if (groupResult.status === "fulfilled") setGroups(groupResult.value);
    else setError("Não foi possível carregar as comunidades. Confira sua conexão e tente novamente.");
    if (friendResult.status === "fulfilled") { setFriends(friendResult.value); setFriendsError(false); }
    else setFriendsError(true);
    setRefreshing(false);
  }, []);
  useFocusEffect(useCallback(() => {
    void refresh();
    if (selected?.id) void openGroup(selected.id).catch(() => setError("Não foi possível atualizar a comunidade."));
  }, [refresh, selected?.id, session.user?.id]));

  async function openGroup(id: string) {
    const group = await getGroup(id);
    const [people, pending, meetings] = await Promise.all([
      group.isMember ? groupMembers(id) : Promise.resolve([]),
      group.ownerId === session.user?.id ? groupRequests(id) : Promise.resolve([]),
      group.isMember ? groupEvents(id) : Promise.resolve([]),
    ]);
    setSelected(group); setMembers(people); setRequests(pending); setEvents(meetings);
  }
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setError(null);
    try { await action(); } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível concluir. Tente novamente."); }
    finally { setBusy(false); }
  }
  const categories = useMemo(() => {
    const unique = new Map<string, string>();
    groups.forEach(group => groupInterests(group.interests).forEach(interest => {
      const key = normalize(interest);
      if (key && !unique.has(key)) unique.set(key, interest);
    }));
    return Array.from(unique, ([key, label]) => ({ key, label })).sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
  }, [groups]);
  const filtered = groups.filter(g => normalize(`${g.name} ${g.interests}`).includes(normalize(search)) &&
    (!category || groupInterests(g.interests).some(interest => normalize(interest) === category)));
  const mine = filtered.filter(g => g.isMember);
  const discover = filtered.filter(g => !g.isMember);
  const pendingFriends = friends.filter(friend => friend.status === "pending").sort((a, b) => Number(b.incoming) - Number(a.incoming));
  const acceptedFriends = friends.filter(friend => friend.status === "accepted");
  const owner = selected?.ownerId === session.user?.id;
  const button = (label: string, onPress: () => void, secondary = false) => <Pressable disabled={busy} accessibilityRole="button" onPress={onPress} style={[styles.button, secondary && styles.secondaryButton, busy && { opacity: 0.6 }]}><Text style={secondary ? styles.secondaryText : styles.buttonText}>{label}</Text></Pressable>;
  const card = (g: Community) => <Pressable key={g.id} onPress={() => void run(() => openGroup(g.id))} style={styles.card} accessibilityRole="button">
    <View style={styles.row}><View style={styles.avatar}><Ionicons name="people" size={24} color="#31542B" /></View><View style={{ flex: 1 }}><Text style={styles.cardTitle}>{g.name}</Text><Text style={styles.muted}>{g.interests}</Text></View><Ionicons name="chevron-forward" size={20} color="#748178" /></View>
    <Text style={styles.muted}>{g.memberCount}/10 pessoas {g.requestStatus === "pending" && !g.isMember ? "· Solicitação enviada" : ""}</Text>
  </Pressable>;
  const friendCard = (friend: FriendEntry) => <View key={friend.userId} style={styles.card}>
    <Text style={styles.cardTitle}>{friend.name}</Text>
    <Text style={styles.muted}>{friend.status === "accepted" ? "Friend" : friend.incoming ? "Quer ser seu Friend" : "Solicitação enviada"}</Text>
    <View style={styles.row}>
      {friend.status === "accepted" && button("Ver perfil", () => setFriendProfile(friend), true)}
      {friend.status === "pending" && friend.incoming && button("Aceitar", () => void run(async () => { await acceptFriend(friend.userId); await refresh(); }))}
      {button(friend.status === "accepted" ? "Desfazer amizade" : friend.incoming ? "Recusar" : "Cancelar", () => Alert.alert("Confirmar", "Deseja continuar?", [{ text: "Voltar", style: "cancel" }, { text: "Confirmar", onPress: () => void run(async () => { await removeFriend(friend.userId); await refresh(); }) }]), true)}
      {button("Bloquear", () => Alert.alert("Bloquear pessoa?", "A amizade será encerrada e novas solicitações serão impedidas.", [{ text: "Cancelar", style: "cancel" }, { text: "Bloquear", style: "destructive", onPress: () => void run(async () => { await blockFriend(friend.userId); await refresh(); }) }]), true)}
    </View>
  </View>;

  return <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>{friendProfile && <FriendProfile friend={friendProfile} onClose={() => setFriendProfile(null)} />}<ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    {!selected && <View style={styles.heading}><Text style={styles.eyebrow}>FRIENDSZONE</Text><Text accessibilityRole="header" style={styles.title}>{creating ? "Criar comunidade" : "Friends"}</Text><Text style={styles.muted}>Encontre sua turma e compartilhe bons momentos.</Text></View>}
    {error && <View accessibilityLiveRegion="polite" style={styles.error}><Text style={styles.errorText}>{error}</Text>{!selected && !creating && <Pressable accessibilityRole="button" onPress={() => void refresh()} style={styles.retry}><Text style={styles.errorText}>Tentar novamente</Text></Pressable>}</View>}
    {busy && <ActivityIndicator color="#31542B" />}
    {creating ? <>
      {button("Voltar", () => { setCreating(false); setError(null); }, true)}
      <Text style={styles.label}>Nome</Text><TextInput value={name} onChangeText={setName} maxLength={100} placeholder="Ex.: Pedal de domingo" style={styles.input} />
      <Text style={styles.label}>Descrição</Text><TextInput value={description} onChangeText={setDescription} maxLength={1000} placeholder="Conte sobre a comunidade" multiline style={[styles.input, { minHeight: 90 }]} />
      <Text style={styles.label}>Interesses</Text><TextInput value={interests} onChangeText={setInterests} maxLength={300} placeholder="Ex.: ciclismo, natureza" style={styles.input} />
      <Text style={styles.muted}>Até 10 pessoas, incluindo você. Novas entradas precisam da sua aprovação.</Text>
      {button("Criar comunidade", () => void run(async () => { if (!name.trim() || !description.trim() || !interests.trim()) throw new Error("Preencha nome, descrição e interesses."); const group = await createGroup({ name: name.trim(), description: description.trim(), interests: interests.trim() }); setCreating(false); setName(""); setDescription(""); setInterests(""); await refresh(); await openGroup(group.id); }))}
    </> : selected ? <>
      <Pressable accessibilityRole="button" accessibilityLabel="Voltar para Friends" onPress={() => { setSelected(null); setError(null); void refresh(); }} style={styles.back}><Ionicons name="arrow-back" size={20} color={theme.colors.text} /><Text style={styles.backText}>Friends</Text></Pressable>
      <View style={styles.communityHero}>
        <View style={styles.communityHeroTop}><View style={styles.communityIcon}><Ionicons name="people" size={27} color="#193B24" /></View><Text style={styles.communityBadge}>{owner ? "SUA COMUNIDADE" : selected.isMember ? "VOCÊ PARTICIPA" : "COMUNIDADE"}</Text></View>
        <Text accessibilityRole="header" style={styles.communityTitle}>{selected.name}</Text>
        <Text style={styles.communityDescription}>{selected.description}</Text>
        <View style={styles.heroMeta}><Ionicons name="people-outline" size={17} color="#D9E9D8" /><Text style={styles.heroMetaText}>{selected.memberCount} de 10 pessoas</Text></View>
        <View style={styles.interests}>{groupInterests(selected.interests).map(interest => <View key={interest} style={styles.interestPill}><Text style={styles.interestText}>{interest}</Text></View>)}</View>
      </View>
      {!selected.isMember && (selected.requestStatus === "pending" ? <Text style={styles.muted}>Sua solicitação está aguardando aprovação.</Text> : button("Solicitar entrada", () => void run(async () => { await requestGroup(selected.id); await openGroup(selected.id); await refresh(); })))}
      {selected.isMember && <><View style={styles.sectionHeading}><View><Text style={styles.section}>Próximos encontros</Text><Text style={styles.muted}>Os momentos da sua comunidade</Text></View><View style={styles.countBadge}><Text style={styles.countText}>{events.length}</Text></View></View>
        {selected.canCreateEvents && button("Criar encontro da comunidade", () => router.push({ pathname: "/criar-encontro", params: { communityId: selected.id } }))}
        {events.length ? events.map(event => <Pressable accessibilityRole="button" key={event.id} style={styles.eventCard} onPress={() => router.push({ pathname: "/detalhes", params: { id: event.id } })}><View style={styles.eventEmoji}><Text style={{ fontSize: 25 }}>{event.pinEmoji || "📍"}</Text></View><View style={{ flex: 1, gap: 4 }}><Text style={styles.cardTitle}>{event.title}</Text><Text style={styles.eventDate}>{event.date.split("-").reverse().join("/")} · {event.time.slice(0, 5)}</Text><Text style={styles.muted}>{event.district}, {event.city} · {event.participants}/{event.capacity} pessoas</Text></View><Ionicons name="chevron-forward" size={19} color="#748178" /></Pressable>) : <View style={styles.emptyEvents}><View style={styles.emptyIcon}><Ionicons name="calendar-outline" size={25} color="#3B6838" /></View><Text style={styles.emptyTitle}>Ainda sem encontros por aqui</Text><Text style={styles.emptyText}>Quando houver um encontro da comunidade, ele vai aparecer neste espaço.</Text></View>}</>}
      {owner && <><Text style={styles.section}>Solicitações</Text>{requests.length === 0 ? <Text style={styles.muted}>Nenhuma solicitação pendente.</Text> : requests.map(r => <View key={r.userId} style={styles.card}><Text style={styles.cardTitle}>{r.name}</Text><View style={styles.row}>{button("Aprovar", () => void run(async () => { await decideGroupRequest(selected.id, r.userId, true); await openGroup(selected.id); await refresh(); }))}{button("Recusar", () => void run(async () => { await decideGroupRequest(selected.id, r.userId, false); await openGroup(selected.id); }), true)}</View></View>)}</>}
      {selected.isMember && <><Text style={styles.section}>Pessoas</Text>{members.map(m => <View key={m.userId} style={styles.card}><Text style={styles.cardTitle}>{m.name}{m.userId === selected.ownerId ? " · Dono" : ""}</Text><Text style={styles.muted}>{m.canCreateEvents ? "Pode criar encontros" : "Membro"}</Text>{owner && m.userId !== selected.ownerId && <View style={styles.row}>{button(m.canCreateEvents ? "Retirar permissão" : "Permitir criar", () => void run(async () => { await setGroupPermission(selected.id, m.userId, !m.canCreateEvents); await openGroup(selected.id); }), true)}{button("Remover", () => Alert.alert("Remover pessoa?", `Remover ${m.name} da comunidade?`, [{ text: "Cancelar", style: "cancel" }, { text: "Remover", style: "destructive", onPress: () => void run(async () => { await removeGroupMember(selected.id, m.userId); await openGroup(selected.id); await refresh(); }) }]), true)}</View>}</View>)}{!owner && session.user && button("Sair da comunidade", () => Alert.alert("Sair da comunidade?", "Você continuará com acesso aos encontros nos quais já participa.", [{ text: "Cancelar", style: "cancel" }, { text: "Sair", style: "destructive", onPress: () => void run(async () => { await removeGroupMember(selected.id, session.user!.id); await openGroup(selected.id); await refresh(); }) }]), true)}</>}
    </> : <>
      <View style={styles.hero}><Ionicons name="sparkles" size={25} color="#BFFF35" /><Text style={styles.heroTitle}>A vida fica melhor em boa companhia.</Text><Text style={styles.heroText}>Reúna pessoas que gostam das mesmas coisas que você.</Text>{button("Criar comunidade", () => { setError(null); setCreating(true); })}</View>
      <TextInput value={search} onChangeText={setSearch} placeholder="Buscar comunidades" accessibilityLabel="Buscar comunidades" style={styles.input} />
      {refreshing && <View accessibilityLiveRegion="polite" style={styles.loadingRow}><ActivityIndicator color={theme.colors.secondary} /><Text style={styles.muted}>Carregando suas comunidades e Friends...</Text></View>}
      {!error && !refreshing && <ScrollView horizontal accessibilityLabel="Filtrar comunidades por interesse" showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.filters}>
        {[{ key: null, label: "Todos" }, ...categories].map(item => {
          const active = category === item.key;
          return <Pressable key={item.key ?? "all"} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => setCategory(item.key)} style={[styles.filter, active && styles.filterActive]}>
            <Text style={[styles.filterText, active && styles.filterTextActive]}>{item.label}</Text>
          </Pressable>;
        })}
      </ScrollView>}
      {!error && !refreshing && <><Text style={styles.section}>Minhas comunidades</Text>{mine.length ? mine.map(card) : <Text style={styles.muted}>{category || search.trim() ? "Nenhuma das suas comunidades corresponde ao filtro." : "Você ainda não participa de comunidades."}</Text>}
      <Text style={styles.section}>Descobrir comunidades</Text>{discover.length ? discover.map(card) : <Text style={styles.muted}>{category || search.trim() ? "Nenhuma comunidade encontrada para este filtro." : "Nenhuma comunidade encontrada."}</Text>}</>}
      <Text style={styles.section}>Amigos</Text>
      {!refreshing && (friendsError ? <View style={styles.card}><Text style={styles.muted}>Não foi possível carregar seus Friends.</Text><Pressable accessibilityRole="button" onPress={() => void refresh()} style={styles.retry}><Text style={styles.secondaryText}>Tentar novamente</Text></Pressable></View> : <>
        {pendingFriends.length > 0 && <><Text style={styles.subsection}>Solicitações</Text>{pendingFriends.map(friendCard)}</>}
        <Text style={styles.subsection}>Seus Friends</Text>
        {acceptedFriends.length ? acceptedFriends.map(friendCard) : <View style={styles.card}><View style={styles.row}><Ionicons name="heart-outline" size={24} color="#31542B" /><Text style={styles.cardTitle}>Suas conexões</Text></View><Text style={styles.muted}>Depois de um encontro, conecte-se com quem teve presença confirmada.</Text></View>}
      </>)}
    </>}
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background }, content: { padding: 20, paddingBottom: 120, gap: 12 },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 }, retry: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  heading: { gap: 4, marginBottom: 8 }, eyebrow: { color: "#4A7540", fontWeight: "800", fontSize: 12, letterSpacing: 1 }, title: { fontSize: 32, fontWeight: "800", color: theme.colors.text },
  muted: { color: theme.colors.textMuted, fontSize: 14, lineHeight: 20 }, body: { color: theme.colors.text, fontSize: 15, lineHeight: 22 }, section: { color: theme.colors.text, fontSize: 19, fontWeight: "800", marginTop: 12 }, subsection: { color: theme.colors.textMuted, fontSize: 13, fontWeight: "700", marginTop: 2 },
  hero: { backgroundColor: "#16351E", borderRadius: 24, padding: 20, gap: 10 }, heroTitle: { color: "white", fontSize: 22, lineHeight: 27, fontWeight: "800" }, heroText: { color: "#D2E6D3", lineHeight: 20 },
  card: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 18, padding: 16, gap: 9 }, cardTitle: { color: theme.colors.text, fontWeight: "800", fontSize: 16 }, row: { flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap" }, avatar: { width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: "#E5F3D2" },
  button: { backgroundColor: "#BFFF35", paddingHorizontal: 16, paddingVertical: 12, borderRadius: 14, alignSelf: "flex-start" }, buttonText: { color: "#17311B", fontWeight: "800" }, secondaryButton: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border }, secondaryText: { color: theme.colors.text, fontWeight: "700" },
  input: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 14, padding: 14, color: theme.colors.text, fontSize: 15 }, label: { color: theme.colors.text, fontWeight: "700" }, error: { backgroundColor: "#FFF0ED", padding: 12, borderRadius: 12 }, errorText: { color: "#9C3024" },
  filters: { gap: 8, paddingVertical: 4, paddingRight: 4 }, filter: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface, justifyContent: "center" }, filterActive: { backgroundColor: theme.colors.secondarySoft, borderColor: theme.colors.secondary }, filterText: { color: theme.colors.text, fontSize: 14, fontWeight: "700" }, filterTextActive: { color: theme.colors.secondary },
  back: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", paddingVertical: 8 }, backText: { color: theme.colors.text, fontSize: 15, fontWeight: "700" },
  communityHero: { backgroundColor: "#16351E", borderRadius: 25, padding: 20, gap: 13 }, communityHeroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, communityIcon: { width: 54, height: 54, borderRadius: 18, backgroundColor: "#BFFF35", alignItems: "center", justifyContent: "center" }, communityBadge: { color: "#C5EEA6", fontSize: 10, fontWeight: "800", letterSpacing: 0.8 }, communityTitle: { color: "white", fontSize: 27, lineHeight: 32, fontWeight: "800" }, communityDescription: { color: "#D4E5D3", fontSize: 14, lineHeight: 21 }, heroMeta: { flexDirection: "row", alignItems: "center", gap: 7 }, heroMetaText: { color: "#E7F1E2", fontSize: 13, fontWeight: "700" }, interests: { flexDirection: "row", flexWrap: "wrap", gap: 7 }, interestPill: { backgroundColor: "#31573B", paddingHorizontal: 11, paddingVertical: 6, borderRadius: 14 }, interestText: { color: "#E3F3D7", fontSize: 12, fontWeight: "700" },
  sectionHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 4 }, countBadge: { backgroundColor: "#E6F4D6", width: 34, height: 34, borderRadius: 17, justifyContent: "center", alignItems: "center" }, countText: { color: "#315E31", fontWeight: "800" },
  emptyEvents: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 20, alignItems: "center", paddingVertical: 22, paddingHorizontal: 24, gap: 8 }, emptyIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: "#EAF5DD", alignItems: "center", justifyContent: "center" }, emptyTitle: { color: theme.colors.text, fontWeight: "800", fontSize: 15, textAlign: "center" }, emptyText: { color: theme.colors.textMuted, fontSize: 13, lineHeight: 19, textAlign: "center" }, comingSoon: { color: "#4A7540", fontWeight: "700", fontSize: 12 }, eventCard: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 18, padding: 14, flexDirection: "row", alignItems: "center", gap: 12 }, eventEmoji: { width: 50, height: 50, borderRadius: 16, backgroundColor: "#EAF5DD", justifyContent: "center", alignItems: "center" }, eventDate: { color: "#3C7137", fontSize: 13, fontWeight: "700" },
});
