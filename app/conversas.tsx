import { useCallback, useMemo, useRef, useState } from "react";
import { ActivityIndicator, AppState, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useFocusEffect, useIsFocused } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { listChats, type ChatSummary } from "./services/friendZoneApi";
import { friendsZoneTheme as theme } from "./theme";
import ChatAvatar from "./components/ChatAvatar";
import { useAuthSession } from "./data/authStore";
import { useChatRealtime } from "./hooks/useChatRealtime";

type Filter = "all" | "friends" | "events";
const normalize = (value: string) => value.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
function lastActivity(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  return date.toDateString() === now.toDateString() ? date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : date.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "");
}

export default function Conversas() {
  const session = useAuthSession();
  const focused = useIsFocused();
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const refreshRef = useRef<() => void>(() => {});
  const connected = useChatRealtime(session.accessToken, focused, () => refreshRef.current());
  const connectedRef = useRef(connected);
  connectedRef.current = connected;
  useFocusEffect(useCallback(() => {
    let active = true;
    let loadingNow = false, refreshQueued = false, lastRefresh = 0;
    const load = () => { if (AppState.currentState !== "active") return; if (loadingNow) { refreshQueued = true; return; } loadingNow = true; void listChats().then(items => { if (active) { setChats(items.sort((a, b) => (b.lastMessageAtUtc ?? "").localeCompare(a.lastMessageAtUtc ?? ""))); setError(false); lastRefresh = Date.now(); } }).catch(() => { if (active) setError(true); }).finally(() => { loadingNow = false; if (active) { setLoading(false); if (refreshQueued) { refreshQueued = false; load(); } } }); };
    refreshRef.current = load;
    setLoading(true); load(); const timer = setInterval(() => { if (!connectedRef.current || Date.now() - lastRefresh >= 60000) load(); }, 10000);
    return () => { active = false; refreshRef.current = () => {}; clearInterval(timer); };
  }, [retry]));
  const visible = useMemo(() => chats.filter(chat => (filter === "all" || (filter === "events" ? !!chat.eventId : !chat.eventId)) && normalize(chat.title).includes(normalize(search))), [chats, filter, search]);
  const unread = chats.reduce((count, chat) => count + chat.unread, 0);
  return <SafeAreaView style={styles.screen}>
    <View style={styles.header}><Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={() => router.canGoBack() ? router.back() : router.replace("/tabs/friends")} style={styles.back}><Ionicons name="arrow-back" size={21} color={theme.colors.text} /></Pressable><View style={styles.heading}><Text style={styles.eyebrow}>FRIENDSZONE</Text><Text accessibilityRole="header" style={styles.title}>Conversas</Text></View><View style={styles.headerIcon}><Ionicons name="chatbubbles" size={23} color="#BFFF35" /></View></View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      <View style={styles.intro}><View style={styles.introMark}><Ionicons name="sparkles" size={19} color="#C7FA3D" /></View><View style={{ flex: 1, gap: 4 }}><Text style={styles.introTitle}>Boas conversas aproximam.</Text><Text style={styles.introText}>Seus Friends e encontros em um só lugar.</Text></View></View>
      <View style={styles.search}><Ionicons name="search-outline" size={20} color={theme.colors.textMuted} /><TextInput accessibilityLabel="Buscar conversas" value={search} onChangeText={setSearch} placeholder="Buscar uma conversa" placeholderTextColor={theme.colors.textSoft} style={styles.searchInput} returnKeyType="search" />{!!search && <Pressable accessibilityRole="button" accessibilityLabel="Limpar busca" onPress={() => setSearch("")} hitSlop={10}><Ionicons name="close-circle" size={20} color={theme.colors.textMuted} /></Pressable>}</View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters} keyboardShouldPersistTaps="handled">
        {([{ key: "all", label: "Todas" }, { key: "friends", label: "Friends" }, { key: "events", label: "Encontros" }] as const).map(item => <Pressable key={item.key} accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{ selected: filter === item.key }} onPress={() => setFilter(item.key)} style={[styles.filter, filter === item.key && styles.filterActive]}><Text style={[styles.filterText, filter === item.key && styles.filterTextActive]}>{item.label}</Text></Pressable>)}
      </ScrollView>
      <View style={styles.sectionHeader}><Text style={styles.section}>Suas conversas</Text>{unread > 0 && <Text style={styles.unreadLabel}>{unread > 99 ? "99+" : unread} {unread === 1 ? "não lida" : "não lidas"}</Text>}</View>
      {error && !loading && <View style={styles.error}><Text accessibilityRole="alert" style={styles.errorText}>Não foi possível atualizar as conversas.</Text><Pressable accessibilityRole="button" onPress={() => setRetry(value => value + 1)}><Text style={styles.link}>Tentar novamente</Text></Pressable></View>}
      {loading ? <View style={styles.loading}><ActivityIndicator color={theme.colors.secondary} /><Text style={styles.body}>Carregando conversas...</Text></View> : error && !chats.length ? null : visible.length === 0 ? <View style={styles.empty}><View style={styles.emptyIcon}><Ionicons name={search || filter !== "all" ? "search-outline" : "chatbubbles-outline"} size={27} color={theme.colors.secondary} /></View><Text style={styles.emptyTitle}>{search || filter !== "all" ? "Nenhuma conversa encontrada" : "Sua próxima conversa começa aqui"}</Text><Text style={styles.emptyText}>{search || filter !== "all" ? "Experimente outra busca ou filtro." : "Participe de um encontro ou converse com um Friend para começar."}</Text>{(!!search || filter !== "all") && <Pressable accessibilityRole="button" onPress={() => { setSearch(""); setFilter("all"); }} style={styles.clear}><Text style={styles.link}>Limpar filtros</Text></Pressable>}</View> : <View style={styles.list}>{visible.map(chat => <Pressable key={chat.id} accessibilityRole="button" accessibilityLabel={`Abrir conversa ${chat.title}${chat.unread ? `, ${chat.unread} não lidas` : ""}`} onPress={() => router.push({ pathname: "/conversa", params: { id: chat.id, title: chat.title } })} style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}><ChatAvatar isEvent={!!chat.eventId} photoId={chat.canSend ? chat.profilePhotoId : null} /><View style={styles.cardMain}><View style={styles.cardTop}><Text style={styles.cardTitle} numberOfLines={1}>{chat.title}</Text><Text style={styles.activity}>{lastActivity(chat.lastMessageAtUtc)}</Text></View><View style={styles.cardBottom}><Text style={styles.cardSubtitle} numberOfLines={1}>{chat.eventId ? "Encontro" : chat.canSend ? "Friend" : "Somente leitura"}</Text>{chat.unread > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{chat.unread > 99 ? "99+" : chat.unread}</Text></View>}</View></View><Ionicons name="chevron-forward" size={18} color="#8A9B8B" /></Pressable>)}</View>}
    </ScrollView>
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background }, header: { flexDirection: "row", alignItems: "center", gap: 13, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 18 }, back: { width: 44, height: 44, borderRadius: 15, backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, alignItems: "center", justifyContent: "center" }, heading: { flex: 1, gap: 2 }, eyebrow: { color: theme.colors.secondary, fontSize: 10, fontWeight: "800", letterSpacing: 1.1 }, title: { color: theme.colors.text, fontSize: 27, fontWeight: "800" }, headerIcon: { width: 43, height: 43, borderRadius: 15, backgroundColor: "#193B27", alignItems: "center", justifyContent: "center" },
  content: { paddingHorizontal: 20, paddingBottom: 42, gap: 14 }, intro: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#183B27", borderRadius: 22, padding: 16 }, introMark: { width: 40, height: 40, borderRadius: 14, backgroundColor: "#315B3A", alignItems: "center", justifyContent: "center" }, introTitle: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" }, introText: { color: "#D5E8D2", fontSize: 12, lineHeight: 17 },
  search: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 16, paddingHorizontal: 14, minHeight: 50 }, searchInput: { flex: 1, color: theme.colors.text, fontSize: 14, paddingVertical: 10 }, filters: { flexDirection: "row", gap: 8 }, filter: { paddingHorizontal: 17, minHeight: 40, borderRadius: 20, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, justifyContent: "center" }, filterActive: { backgroundColor: theme.colors.secondarySoft, borderColor: theme.colors.secondary }, filterText: { color: theme.colors.textMuted, fontSize: 13, fontWeight: "700" }, filterTextActive: { color: theme.colors.secondary },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 4 }, section: { color: theme.colors.text, fontSize: 16, fontWeight: "800" }, unreadLabel: { color: theme.colors.secondary, fontSize: 12, fontWeight: "700" }, list: { gap: 9 }, card: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 20, padding: 13, flexDirection: "row", alignItems: "center", gap: 12 }, cardPressed: { opacity: 0.75 }, avatar: { width: 49, height: 49, borderRadius: 17, alignItems: "center", justifyContent: "center" }, eventAvatar: { backgroundColor: "#214B32" }, friendAvatar: { backgroundColor: "#E6F5D5" }, cardMain: { flex: 1, gap: 5 }, cardTop: { flexDirection: "row", gap: 8, justifyContent: "space-between", alignItems: "center" }, cardTitle: { color: theme.colors.text, fontSize: 15, fontWeight: "800", flexShrink: 1 }, activity: { color: theme.colors.textSoft, fontSize: 11 }, cardBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }, cardSubtitle: { color: theme.colors.textMuted, fontSize: 12, flexShrink: 1 }, badge: { backgroundColor: theme.colors.action, borderRadius: 14, minWidth: 25, height: 25, alignItems: "center", justifyContent: "center", paddingHorizontal: 5 }, badgeText: { color: theme.colors.onAction, fontWeight: "800", fontSize: 11 },
  body: { color: theme.colors.textMuted, fontSize: 13 }, loading: { padding: 24, alignItems: "center", gap: 10 }, empty: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, padding: 24, borderRadius: 22, alignItems: "center", gap: 9 }, emptyIcon: { width: 54, height: 54, borderRadius: 18, backgroundColor: theme.colors.secondarySoft, alignItems: "center", justifyContent: "center" }, emptyTitle: { color: theme.colors.text, fontSize: 15, fontWeight: "800", textAlign: "center" }, emptyText: { color: theme.colors.textMuted, fontSize: 13, lineHeight: 19, textAlign: "center" }, clear: { padding: 8 }, link: { color: theme.colors.secondary, fontWeight: "800", fontSize: 13 }, error: { flexDirection: "row", gap: 10, alignItems: "center", padding: 12, borderRadius: 14, backgroundColor: "#FFF0ED" }, errorText: { color: theme.colors.danger, flex: 1, fontSize: 12 },
});
