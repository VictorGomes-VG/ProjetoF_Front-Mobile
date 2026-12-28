import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useAuthSession } from "../data/authStore";
import FriendProfile from "../components/FriendProfile";
import CommunityRequestProfile from "../components/CommunityRequestProfile";
import CommunityMembers, { MemberAvatar } from "../components/CommunityMembers";
import SafetyReportButton from "../components/SafetyReportButton";
import { friendsZoneTheme as theme } from "../theme";
import { acceptFriend, blockFriend, fetchFriends, mediaUrl, uploadCommunityCover, openFriendChat, removeFriend, createGroup, decideGroupRequest, getGroup, groupEvents, groupMembers, groupRequests, listGroups, removeGroupMember, requestGroup, setGroupPermission, transferGroup, type FriendEntry, type Community, type CommunityEvent, type CommunityMember, type ParticipationRequest } from "../services/friendZoneApi";

const normalize = (value: string) => value.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
const groupInterests = (value: string) => value.split(/[,;]+/).map(part => part.trim()).filter(Boolean);

function CommunityCover({ photoId }: { photoId?: string | null }) {
  const [failedId, setFailedId] = useState<string | null>(null);
  return <View style={styles.cover}>
    {photoId && failedId !== photoId ? <Image source={{ uri: mediaUrl(photoId) }} style={styles.coverImage} resizeMode="cover" onError={() => setFailedId(photoId)} /> : <View style={styles.coverFallback}><View style={styles.coverCircle}><Ionicons name="people" size={54} color="#C5F85A" /></View><Ionicons name="sparkles" size={23} color="#BFFF35" style={styles.coverSparkle} /></View>}
  </View>;
}

export default function Friends() {
  const session = useAuthSession();
  const [activeTab, setActiveTab] = useState<"communities" | "friends">("communities");
  const [communityTab, setCommunityTab] = useState<"discover" | "mine">("discover");
  const [groups, setGroups] = useState<Community[]>([]);
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [friendProfile, setFriendProfile] = useState<FriendEntry | null>(null);
  const [requestProfile, setRequestProfile] = useState<ParticipationRequest | null>(null);
  const [friendsError, setFriendsError] = useState(false);
  const [groupLoadError, setGroupLoadError] = useState(false);
  const [selected, setSelected] = useState<Community | null>(null);
  const [members, setMembers] = useState<CommunityMember[]>([]);
  const [membersOpen, setMembersOpen] = useState(false);
  const [memberProfile, setMemberProfile] = useState<CommunityMember | null>(null);
  const [events, setEvents] = useState<CommunityEvent[]>([]);
  const [requests, setRequests] = useState<ParticipationRequest[]>([]);
  const [communityFilters, setCommunityFilters] = useState<{ discover: { search: string; category: string | null }; mine: { search: string; category: string | null } }>({ discover: { search: "", category: null }, mine: { search: "", category: null } });
  const { search, category } = communityFilters[communityTab];
  const setSearch = (value: string) => setCommunityFilters(current => ({ ...current, [communityTab]: { ...current[communityTab], search: value } }));
  const setCategory = (value: string | null) => setCommunityFilters(current => ({ ...current, [communityTab]: { ...current[communityTab], category: value } }));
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
    if (groupResult.status === "fulfilled") { setGroups(groupResult.value); setGroupLoadError(false); }
    else setGroupLoadError(true);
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
    groups.filter(group => communityTab === "mine" ? group.isMember : !group.isMember).forEach(group => groupInterests(group.interests).forEach(interest => {
      const key = normalize(interest);
      if (key && !unique.has(key)) unique.set(key, interest);
    }));
    return Array.from(unique, ([key, label]) => ({ key, label })).sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
  }, [groups, communityTab]);
  const filtered = groups.filter(g => normalize(`${g.name} ${g.interests}`).includes(normalize(search)) &&
    (!category || groupInterests(g.interests).some(interest => normalize(interest) === category)));
  const mine = filtered.filter(g => g.isMember);
  const discover = filtered.filter(g => !g.isMember);
  const pendingFriends = friends.filter(friend => friend.status === "pending").sort((a, b) => Number(b.incoming) - Number(a.incoming));
  const acceptedFriends = friends.filter(friend => friend.status === "accepted");
  const owner = selected?.ownerId === session.user?.id;
  function manageMember(member: CommunityMember) {
    if (!selected) return;
    Alert.alert(member.name, "Gerenciar participante", [
      { text: member.canCreateEvents ? "Retirar permissão para criar encontros" : "Permitir criar encontros", onPress: () => void run(async () => { await setGroupPermission(selected.id, member.userId, !member.canCreateEvents); await openGroup(selected.id); }) },
      { text: "Transferir comunidade", onPress: () => Alert.alert("Transferir comunidade?", `${member.name} será responsável pela comunidade e poderá gerenciá-la.`, [{ text: "Cancelar", style: "cancel" }, { text: "Transferir", onPress: () => void run(async () => { await transferGroup(selected.id, member.userId); await openGroup(selected.id); await refresh(); }) }]) },
      { text: "Remover da comunidade", style: "destructive", onPress: () => Alert.alert("Remover pessoa?", `Remover ${member.name} da comunidade?`, [{ text: "Cancelar", style: "cancel" }, { text: "Remover", style: "destructive", onPress: () => void run(async () => { await removeGroupMember(selected.id, member.userId); await openGroup(selected.id); await refresh(); }) }]) },
      { text: "Cancelar", style: "cancel" },
    ]);
  }
  const button = (label: string, onPress: () => void, secondary = false) => <Pressable disabled={busy} accessibilityRole="button" onPress={onPress} style={[styles.button, secondary && styles.secondaryButton, busy && { opacity: 0.6 }]}><Text style={secondary ? styles.secondaryText : styles.buttonText}>{label}</Text></Pressable>;
  const card = (g: Community) => <Pressable key={g.id} onPress={() => void run(() => openGroup(g.id))} style={styles.communityCard} accessibilityRole="button" accessibilityLabel={`${g.name}, ${g.memberCount} de ${g.capacity ?? 10} pessoas. Ver comunidade`}>
    <CommunityCover photoId={g.coverPhotoId} />
    <View style={styles.communityCardBody}>
      <View style={styles.cardTop}><Text style={styles.cardCategory} numberOfLines={1}>{groupInterests(g.interests)[0] || "COMUNIDADE"}</Text><Text style={styles.cardStatus}>{g.isMember ? "VOCÊ PARTICIPA" : g.requestStatus === "pending" ? "SOLICITAÇÃO ENVIADA" : "COMUNIDADE"}</Text></View>
      <Text style={styles.listCardTitle} numberOfLines={2}>{g.name}</Text>
      <Text style={styles.cardDescription} numberOfLines={2}>{g.description}</Text>
      <View style={styles.cardFooter}><View style={styles.cardMembers}><Ionicons name="people-outline" size={17} color="#3D6B3A" /><Text style={styles.cardMembersText}>{g.memberCount} de {g.capacity ?? 10} pessoas</Text></View><View style={styles.cardLink}><Text style={styles.cardLinkText}>Ver comunidade</Text><Ionicons name="arrow-forward" size={16} color="#315E31" /></View></View>
    </View>
  </Pressable>;
  const friendCard = (friend: FriendEntry) => <View key={friend.userId} style={styles.card}>
    <View style={styles.row}>{friend.profilePhotoId ? <Image source={{ uri: mediaUrl(friend.profilePhotoId) }} style={styles.friendAvatar} /> : <View style={styles.friendAvatarFallback}><Ionicons name="person" size={22} color="#31542B" /></View>}<View style={{ flex: 1 }}><Text style={styles.cardTitle}>{friend.name}</Text><Text style={styles.muted}>{friend.status === "accepted" ? "Friend" : friend.incoming ? "Quer ser seu Friend" : "Solicitação enviada"}</Text></View></View>
    <View style={styles.row}>
      {friend.status === "accepted" && button("Ver perfil", () => setFriendProfile(friend), true)}
      {friend.status === "accepted" && button("Conversar", () => void run(async () => { const chat = await openFriendChat(friend.userId); router.push({ pathname: "/conversa", params: { id: chat.id, title: friend.name } }); }))}
      {friend.status === "pending" && friend.incoming && button("Aceitar", () => void run(async () => { await acceptFriend(friend.userId); await refresh(); }))}
      {button(friend.status === "accepted" ? "Desfazer amizade" : friend.incoming ? "Recusar" : "Cancelar", () => Alert.alert("Confirmar", "Deseja continuar?", [{ text: "Voltar", style: "cancel" }, { text: "Confirmar", onPress: () => void run(async () => { await removeFriend(friend.userId); await refresh(); }) }]), true)}
      {button("Bloquear", () => Alert.alert("Bloquear pessoa?", "A amizade será encerrada e novas solicitações serão impedidas.", [{ text: "Cancelar", style: "cancel" }, { text: "Bloquear", style: "destructive", onPress: () => void run(async () => { await blockFriend(friend.userId); await refresh(); }) }]), true)}
    </View>
  </View>;

  return <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>{selected && <CommunityMembers visible={membersOpen && !memberProfile && !friendProfile} members={members} ownerId={selected.ownerId} currentUserId={session.user?.id} onClose={() => setMembersOpen(false)} onProfile={setMemberProfile} onManage={manageMember} />}{selected && memberProfile && <CommunityRequestProfile communityId={selected.id} request={memberProfile} member onClose={() => setMemberProfile(null)} onOpenFriend={acceptedFriends.some(f => f.userId === memberProfile.userId) ? () => { const friend = acceptedFriends.find(f => f.userId === memberProfile.userId); setMemberProfile(null); if (friend) setFriendProfile(friend); } : undefined} />}{friendProfile && <FriendProfile friend={friendProfile} onClose={() => setFriendProfile(null)} />}{requestProfile && selected && <CommunityRequestProfile communityId={selected.id} request={requestProfile} onClose={() => setRequestProfile(null)} />}<ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    {!selected && <View style={styles.heading}><Text style={styles.eyebrow}>FRIENDSZONE</Text><Text accessibilityRole="header" style={styles.title}>{creating ? "Criar comunidade" : "Friends"}</Text><Text style={styles.muted}>Encontre sua turma e compartilhe bons momentos.</Text></View>}
    {error && <View accessibilityLiveRegion="polite" style={styles.error}><Text style={styles.errorText}>{error}</Text>{selected && <Pressable accessibilityRole="button" onPress={() => void run(() => openGroup(selected.id))} style={styles.retry}><Text style={styles.errorText}>Tentar novamente</Text></Pressable>}</View>}
    {busy && <ActivityIndicator color="#31542B" />}
    {creating ? <>
      {button("Voltar", () => { setCreating(false); setError(null); }, true)}
      <Text style={styles.label}>Nome</Text><TextInput value={name} onChangeText={setName} maxLength={100} placeholder="Ex.: Pedal de domingo" style={styles.input} />
      <Text style={styles.label}>Descrição</Text><TextInput value={description} onChangeText={setDescription} maxLength={1000} placeholder="Conte sobre a comunidade" multiline style={[styles.input, { minHeight: 90 }]} />
      <Text style={styles.label}>Interesses</Text><TextInput value={interests} onChangeText={setInterests} maxLength={300} placeholder="Ex.: ciclismo, natureza" style={styles.input} />
      <Text style={styles.muted}>Até 10 pessoas, incluindo você. Novas entradas precisam da sua aprovação.</Text>
      {button("Criar comunidade", () => void run(async () => { if (!name.trim() || !description.trim() || !interests.trim()) throw new Error("Preencha nome, descrição e interesses."); const group = await createGroup({ name: name.trim(), description: description.trim(), interests: interests.trim() }); setCreating(false); setCommunityTab("mine"); setName(""); setDescription(""); setInterests(""); await refresh(); await openGroup(group.id); }))}
    </> : selected ? <>
      <Pressable accessibilityRole="button" accessibilityLabel="Voltar para Friends" onPress={() => { setSelected(null); setError(null); void refresh(); }} style={styles.back}><Ionicons name="arrow-back" size={20} color={theme.colors.text} /><Text style={styles.backText}>Friends</Text></Pressable>
      <View style={styles.detailCover}><CommunityCover photoId={selected.coverPhotoId} /></View>
      {owner && button(selected.coverPhotoId ? "Alterar foto de capa" : "Adicionar foto de capa", () => void run(async () => {
        const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [16, 9], quality: 0.8 });
        if (result.canceled || !result.assets[0]) return;
        await uploadCommunityCover(selected.id, result.assets[0]);
        await openGroup(selected.id); await refresh();
      }), true)}
      <View style={styles.communityHero}>
        <View style={styles.communityHeroTop}><View style={styles.communityIcon}><Ionicons name="people" size={27} color="#193B24" /></View><Text style={styles.communityBadge}>{owner ? "SUA COMUNIDADE" : selected.isMember ? "VOCÊ PARTICIPA" : "COMUNIDADE"}</Text></View>
        <Text accessibilityRole="header" style={styles.communityTitle}>{selected.name}</Text>
        <Text style={styles.communityDescription}>{selected.description}</Text>
        <View style={styles.heroMeta}><Ionicons name="people-outline" size={17} color="#D9E9D8" /><Text style={styles.heroMetaText}>{selected.memberCount} de {selected.capacity ?? 10} pessoas</Text></View>
        <View style={styles.interests}>{groupInterests(selected.interests).map(interest => <View key={interest} style={styles.interestPill}><Text style={styles.interestText}>{interest}</Text></View>)}</View>
      </View>
      {!owner && <SafetyReportButton targetType="community" targetId={selected.id} label="Denunciar comunidade" />}
      {!selected.isMember && (selected.requestStatus === "pending" ? <Text style={styles.muted}>Sua solicitação está aguardando aprovação.</Text> : button("Solicitar entrada", () => void run(async () => { await requestGroup(selected.id); await openGroup(selected.id); await refresh(); })))}
      {selected.isMember && <><View style={styles.sectionHeading}><View><Text style={styles.section}>Próximos encontros</Text><Text style={styles.muted}>Os momentos da sua comunidade</Text></View><View style={styles.countBadge}><Text style={styles.countText}>{events.length}</Text></View></View>
        {selected.canCreateEvents && button("Criar encontro da comunidade", () => router.push({ pathname: "/criar-encontro", params: { communityId: selected.id } }))}
        {events.length ? events.map(event => <Pressable accessibilityRole="button" key={event.id} style={styles.eventCard} onPress={() => router.push({ pathname: "/detalhes", params: { id: event.id } })}><View style={styles.eventEmoji}><Text style={{ fontSize: 25 }}>{event.pinEmoji || "📍"}</Text></View><View style={{ flex: 1, gap: 4 }}><Text style={styles.cardTitle}>{event.title}</Text><Text style={styles.eventDate}>{event.date.split("-").reverse().join("/")} · {event.time.slice(0, 5)}</Text><Text style={styles.muted}>{event.district}, {event.city} · {event.participants}/{event.capacity} pessoas</Text></View><Ionicons name="chevron-forward" size={19} color="#748178" /></Pressable>) : <View style={styles.emptyEvents}><View style={styles.emptyIcon}><Ionicons name="calendar-outline" size={25} color="#3B6838" /></View><Text style={styles.emptyTitle}>Ainda sem encontros por aqui</Text><Text style={styles.emptyText}>Quando houver um encontro da comunidade, ele vai aparecer neste espaço.</Text></View>}</>}
      {owner && <><View style={styles.sectionHeading}><View><Text style={styles.section}>Solicitações</Text><Text style={styles.muted}>Pessoas que querem fazer parte</Text></View><View style={styles.countBadge}><Text style={styles.countText}>{requests.length}</Text></View></View>{requests.length === 0 ? <Text style={styles.muted}>Nenhuma solicitação pendente.</Text> : requests.map(r => <View key={r.userId} style={styles.card}><View style={styles.row}><View style={styles.requestAvatar}><Ionicons name="person-outline" size={20} color="#315E31" /></View><View><Text style={styles.cardTitle}>{r.name}</Text><Text style={styles.muted}>Quer entrar na comunidade</Text></View></View><View style={styles.row}>{button("Ver perfil", () => setRequestProfile(r), true)}{button("Aprovar", () => void run(async () => { await decideGroupRequest(selected.id, r.userId, true); await openGroup(selected.id); await refresh(); }))}{button("Recusar", () => void run(async () => { await decideGroupRequest(selected.id, r.userId, false); await openGroup(selected.id); }), true)}</View></View>)}</>}
      {selected.isMember && <>
        <View style={styles.sectionHeading}><View><Text style={styles.section}>Participantes</Text><Text style={styles.muted}>Conheça as pessoas da comunidade</Text></View><View style={styles.countBadge}><Text style={styles.countText}>{members.length}</Text></View></View>
        <Pressable accessibilityRole="button" accessibilityLabel="Ver todos os participantes" onPress={() => setMembersOpen(true)} style={styles.membersPreview}>
          <View style={styles.avatarStack}>{members.slice(0, 4).map(m => <View key={m.userId} style={styles.avatarOverlap}><MemberAvatar member={m} size={42} /></View>)}</View>
          <View style={{ flex: 1 }}><Text style={styles.cardTitle}>Ver participantes</Text><Text style={styles.muted}>{selected.memberCount} de {selected.capacity ?? 10} pessoas</Text></View><Ionicons name="chevron-forward" size={20} color="#748178" />
        </Pressable>
        {!owner && session.user && button("Sair da comunidade", () => Alert.alert("Sair da comunidade?", "Você continuará com acesso aos encontros nos quais já participa.", [{ text: "Cancelar", style: "cancel" }, { text: "Sair", style: "destructive", onPress: () => void run(async () => { await removeGroupMember(selected.id, session.user!.id); await openGroup(selected.id); await refresh(); }) }]), true)}
      </>}
    </> : <>
      <View accessibilityRole="tablist" style={styles.tabs}>
        {([{ key: "communities", label: "Comunidades", icon: "people-outline" }, { key: "friends", label: "Amigos", icon: "heart-outline" }] as const).map(tab => <Pressable key={tab.key} accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{ selected: activeTab === tab.key }} onPress={() => setActiveTab(tab.key)} style={[styles.tab, activeTab === tab.key && styles.tabActive]}><Ionicons name={tab.icon} size={19} color={activeTab === tab.key ? "#173B24" : theme.colors.textMuted} /><Text style={[styles.tabText, activeTab === tab.key && styles.tabTextActive]}>{tab.label}</Text>{tab.key === "friends" && pendingFriends.some(friend => friend.incoming) && <View style={styles.tabDot} />}</Pressable>)}
      </View>
      {activeTab === "communities" ? <>
      {groupLoadError && !refreshing && <View accessibilityLiveRegion="polite" style={styles.error}><Text style={styles.errorText}>Não foi possível carregar as comunidades. Confira sua conexão e tente novamente.</Text><Pressable accessibilityRole="button" onPress={() => void refresh()} style={styles.retry}><Text style={styles.errorText}>Tentar novamente</Text></Pressable></View>}
      <View style={styles.hero}><Ionicons name="sparkles" size={25} color="#BFFF35" /><Text style={styles.heroTitle}>A vida fica melhor em boa companhia.</Text><Text style={styles.heroText}>Reúna pessoas que gostam das mesmas coisas que você.</Text>{button("Criar comunidade", () => { setError(null); setCreating(true); })}</View>
      <View accessibilityRole="tablist" accessibilityLabel="Navegar nas comunidades" style={styles.communityTabs}>
        {([{ key: "discover", label: "Descobrir", icon: "compass-outline" }, { key: "mine", label: "Minhas comunidades", icon: "people-outline" }] as const).map(tab => <Pressable key={tab.key} accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{ selected: communityTab === tab.key }} onPress={() => setCommunityTab(tab.key)} style={[styles.communityTab, communityTab === tab.key && styles.communityTabActive]}><Ionicons name={tab.icon} size={18} color={communityTab === tab.key ? "#244D28" : theme.colors.textMuted} /><Text style={[styles.communityTabText, communityTab === tab.key && styles.communityTabTextActive]}>{tab.label}</Text></Pressable>)}
      </View>
      <TextInput value={search} onChangeText={setSearch} placeholder="Buscar comunidades" accessibilityLabel="Buscar comunidades" style={styles.input} />
      {refreshing && <View accessibilityLiveRegion="polite" style={styles.loadingRow}><ActivityIndicator color={theme.colors.secondary} /><Text style={styles.muted}>Carregando suas comunidades e Friends...</Text></View>}
      {!groupLoadError && !refreshing && <ScrollView horizontal accessibilityLabel="Filtrar comunidades por interesse" showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.filters}>
        {[{ key: null, label: "Todos" }, ...categories].map(item => {
          const active = category === item.key;
          return <Pressable key={item.key ?? "all"} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => setCategory(item.key)} style={[styles.filter, active && styles.filterActive]}>
            <Text style={[styles.filterText, active && styles.filterTextActive]}>{item.label}</Text>
          </Pressable>;
        })}
      </ScrollView>}
      {!groupLoadError && !refreshing && (communityTab === "mine" ? <><Text style={styles.section}>Minhas comunidades</Text>{mine.length ? mine.map(card) : <Text style={styles.muted}>{category || search.trim() ? "Nenhuma das suas comunidades corresponde ao filtro." : "Você ainda não participa de comunidades."}</Text>}</> : <><Text style={styles.section}>Descobrir comunidades</Text>{discover.length ? discover.map(card) : <Text style={styles.muted}>{category || search.trim() ? "Nenhuma comunidade encontrada para este filtro." : "Nenhuma comunidade encontrada."}</Text>}</>)}
      </> : <>
      <View style={styles.friendsIntro}><View style={styles.friendIntroIcon}><Ionicons name="heart" size={24} color="#31542B" /></View><View style={{ flex: 1 }}><Text style={styles.friendsIntroTitle}>Suas amizades, mais perto</Text><Text style={styles.muted}>Reencontre pessoas com quem você compartilhou bons momentos.</Text></View></View>
      <Pressable accessibilityRole="button" accessibilityLabel="Ver conversas" style={styles.conversationsLink} onPress={() => router.push("/conversas")}><Ionicons name="chatbubbles-outline" size={20} color="#315E31" /><Text style={styles.conversationsText}>Minhas conversas</Text><Ionicons name="arrow-forward" size={19} color="#315E31" /></Pressable>
      {refreshing && <View accessibilityLiveRegion="polite" style={styles.loadingRow}><ActivityIndicator color={theme.colors.secondary} /><Text style={styles.muted}>Carregando seus Friends...</Text></View>}
      {!refreshing && (friendsError ? <View style={styles.card}><Text style={styles.muted}>Não foi possível carregar seus Friends.</Text><Pressable accessibilityRole="button" onPress={() => void refresh()} style={styles.retry}><Text style={styles.secondaryText}>Tentar novamente</Text></Pressable></View> : <>
        {pendingFriends.length > 0 && <><Text style={styles.subsection}>Solicitações</Text>{pendingFriends.map(friendCard)}</>}
        <Text style={styles.subsection}>Seus Friends</Text>
        {acceptedFriends.length ? acceptedFriends.map(friendCard) : <View style={styles.card}><View style={styles.row}><Ionicons name="heart-outline" size={24} color="#31542B" /><Text style={styles.cardTitle}>Suas conexões</Text></View><Text style={styles.muted}>Depois de um encontro, conecte-se com quem teve presença confirmada.</Text></View>}
      </>)}
      </>}
    </>}
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  requestAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: theme.colors.primarySoft, alignItems: "center", justifyContent: "center" },
  membersPreview: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 22, padding: 16, flexDirection: "row", alignItems: "center", gap: 14 }, avatarStack: { flexDirection: "row", paddingLeft: 7 }, avatarOverlap: { marginLeft: -7, borderWidth: 2, borderColor: theme.colors.surface, borderRadius: 30 },
  screen: { flex: 1, backgroundColor: theme.colors.background }, content: { padding: 20, paddingBottom: 120, gap: 12 },
  tabs: { flexDirection: "row", backgroundColor: "#EAF3E1", padding: 4, borderRadius: 18, gap: 4 }, tab: { flex: 1, minHeight: 48, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 }, tabActive: { backgroundColor: "#FFFFFF", elevation: 2 }, tabText: { color: theme.colors.textMuted, fontSize: 14, fontWeight: "700" }, tabTextActive: { color: "#173B24" }, tabDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#315E31" },
  communityTabs: { flexDirection: "row", gap: 8 }, communityTab: { flex: 1, minHeight: 48, paddingHorizontal: 8, borderRadius: 15, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6 }, communityTabActive: { backgroundColor: "#E5F5D4", borderColor: "#315E31" }, communityTabText: { color: theme.colors.textMuted, fontSize: 13, fontWeight: "700", flexShrink: 1, textAlign: "center" }, communityTabTextActive: { color: "#244D28" },
  conversationsLink: { flexDirection: "row", gap: 10, alignItems: "center", padding: 14, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface }, conversationsText: { flex: 1, color: "#315E31", fontSize: 15, fontWeight: "800" },
  friendsIntro: { flexDirection: "row", gap: 14, alignItems: "center", backgroundColor: "#EAF5DD", borderRadius: 20, padding: 16 }, friendIntroIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: "#D7EDC3", alignItems: "center", justifyContent: "center" }, friendsIntroTitle: { fontSize: 16, fontWeight: "800", color: theme.colors.text, marginBottom: 3 }, friendAvatar: { width: 48, height: 48, borderRadius: 24 }, friendAvatarFallback: { width: 48, height: 48, borderRadius: 24, backgroundColor: "#E5F3D2", justifyContent: "center", alignItems: "center" },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 }, retry: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  heading: { gap: 4, marginBottom: 8 }, eyebrow: { color: "#4A7540", fontWeight: "800", fontSize: 12, letterSpacing: 1 }, title: { fontSize: 32, fontWeight: "800", color: theme.colors.text },
  muted: { color: theme.colors.textMuted, fontSize: 14, lineHeight: 20 }, body: { color: theme.colors.text, fontSize: 15, lineHeight: 22 }, section: { color: theme.colors.text, fontSize: 19, fontWeight: "800", marginTop: 12 }, subsection: { color: theme.colors.textMuted, fontSize: 13, fontWeight: "700", marginTop: 2 },
  hero: { backgroundColor: "#16351E", borderRadius: 24, padding: 20, gap: 10 }, heroTitle: { color: "white", fontSize: 22, lineHeight: 27, fontWeight: "800" }, heroText: { color: "#D2E6D3", lineHeight: 20 },
  card: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 18, padding: 16, gap: 9 }, cardTitle: { color: theme.colors.text, fontWeight: "800", fontSize: 16 }, row: { flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap" }, avatar: { width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: "#E5F3D2" },
  communityCard: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 22, overflow: "hidden" }, cover: { height: 150, backgroundColor: "#214A30", overflow: "hidden" }, coverImage: { width: "100%", height: "100%" }, coverFallback: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#214A30" }, coverCircle: { width: 92, height: 92, borderRadius: 46, backgroundColor: "#356544", alignItems: "center", justifyContent: "center" }, coverSparkle: { position: "absolute", top: 25, right: 35 }, detailCover: { borderRadius: 22, overflow: "hidden" },
  communityCardBody: { padding: 16, gap: 8 }, cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }, cardCategory: { color: "#3F7137", fontSize: 12, fontWeight: "800", textTransform: "uppercase", flexShrink: 1 }, cardStatus: { color: "#4C6C4D", fontSize: 10, fontWeight: "800" }, listCardTitle: { color: theme.colors.text, fontSize: 19, fontWeight: "800" }, cardDescription: { color: theme.colors.textMuted, fontSize: 14, lineHeight: 20 }, cardFooter: { borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: 12, marginTop: 3, flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }, cardMembers: { flexDirection: "row", alignItems: "center", gap: 6 }, cardMembersText: { color: theme.colors.textMuted, fontSize: 13 }, cardLink: { flexDirection: "row", alignItems: "center", gap: 5 }, cardLinkText: { color: "#315E31", fontWeight: "800", fontSize: 13 },
  button: { backgroundColor: "#BFFF35", paddingHorizontal: 16, paddingVertical: 12, minHeight: 44, justifyContent: "center", borderRadius: 14, alignSelf: "flex-start" }, buttonText: { color: "#17311B", fontWeight: "800" }, secondaryButton: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border }, secondaryText: { color: theme.colors.text, fontWeight: "700" },
  input: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 14, padding: 14, color: theme.colors.text, fontSize: 15 }, label: { color: theme.colors.text, fontWeight: "700" }, error: { backgroundColor: "#FFF0ED", padding: 12, borderRadius: 12 }, errorText: { color: "#9C3024" },
  filters: { gap: 8, paddingVertical: 4, paddingRight: 4 }, filter: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface, justifyContent: "center" }, filterActive: { backgroundColor: theme.colors.secondarySoft, borderColor: theme.colors.secondary }, filterText: { color: theme.colors.text, fontSize: 14, fontWeight: "700" }, filterTextActive: { color: theme.colors.secondary },
  back: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", paddingVertical: 8 }, backText: { color: theme.colors.text, fontSize: 15, fontWeight: "700" },
  communityHero: { backgroundColor: "#16351E", borderRadius: 25, padding: 20, gap: 13 }, communityHeroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, communityIcon: { width: 54, height: 54, borderRadius: 18, backgroundColor: "#BFFF35", alignItems: "center", justifyContent: "center" }, communityBadge: { color: "#C5EEA6", fontSize: 10, fontWeight: "800", letterSpacing: 0.8 }, communityTitle: { color: "white", fontSize: 27, lineHeight: 32, fontWeight: "800" }, communityDescription: { color: "#D4E5D3", fontSize: 14, lineHeight: 21 }, heroMeta: { flexDirection: "row", alignItems: "center", gap: 7 }, heroMetaText: { color: "#E7F1E2", fontSize: 13, fontWeight: "700" }, interests: { flexDirection: "row", flexWrap: "wrap", gap: 7 }, interestPill: { backgroundColor: "#31573B", paddingHorizontal: 11, paddingVertical: 6, borderRadius: 14 }, interestText: { color: "#E3F3D7", fontSize: 12, fontWeight: "700" },
  sectionHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 4 }, countBadge: { backgroundColor: "#E6F4D6", width: 34, height: 34, borderRadius: 17, justifyContent: "center", alignItems: "center" }, countText: { color: "#315E31", fontWeight: "800" },
  emptyEvents: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 20, alignItems: "center", paddingVertical: 22, paddingHorizontal: 24, gap: 8 }, emptyIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: "#EAF5DD", alignItems: "center", justifyContent: "center" }, emptyTitle: { color: theme.colors.text, fontWeight: "800", fontSize: 15, textAlign: "center" }, emptyText: { color: theme.colors.textMuted, fontSize: 13, lineHeight: 19, textAlign: "center" }, comingSoon: { color: "#4A7540", fontWeight: "700", fontSize: 12 }, eventCard: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 18, padding: 14, flexDirection: "row", alignItems: "center", gap: 12 }, eventEmoji: { width: 50, height: 50, borderRadius: 16, backgroundColor: "#EAF5DD", justifyContent: "center", alignItems: "center" }, eventDate: { color: "#3C7137", fontSize: 13, fontWeight: "700" },
});
