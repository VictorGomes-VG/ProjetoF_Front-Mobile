import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Alert, AppState, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useFocusEffect, useIsFocused } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuthSession } from "./data/authStore";
import { ApiError, blockFriend, fetchChatMessages, listChats, markChatRead, sendChatMessage, type ChatMessage } from "./services/friendZoneApi";
import { friendsZoneTheme as theme } from "./theme";
import ChatAvatar from "./components/ChatAvatar";
import SafetyReportButton from "./components/SafetyReportButton";
import { useChatRealtime } from "./hooks/useChatRealtime";

// This identifier is solely an idempotency key, not a credential.
const newClientId = () => "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => { const n = Math.floor(Math.random() * 16); return (c === "x" ? n : (n & 3) | 8).toString(16); });
function dateLabel(value: string) {
  const date = new Date(value), now = new Date();
  if (Number.isNaN(date.getTime())) return "";
  if (date.toDateString() === now.toDateString()) return "Hoje";
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return "Ontem";
  return date.toLocaleDateString("pt-BR", { day: "numeric", month: "long", ...(date.getFullYear() !== now.getFullYear() ? { year: "numeric" as const } : {}) });
}

export default function Conversa() {
  const { id, title: initialTitle } = useLocalSearchParams<{ id: string; title?: string }>();
  const session = useAuthSession();
  const focused = useIsFocused();
  const [title, setTitle] = useState(initialTitle || "Conversa");
  const [isEvent, setIsEvent] = useState<boolean | null>(null);
  const [otherUserId, setOtherUserId] = useState<string | null>(null);
  const [profilePhotoId, setProfilePhotoId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [canSend, setCanSend] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [retry, setRetry] = useState(0);
  const pending = useRef<{ text: string; id: string } | null>(null);
  const busy = useRef(false);
  const messagesRef = useRef<ChatMessage[]>([]);
  const refreshRef = useRef<() => void>(() => {});
  const connected = useChatRealtime(session.accessToken, focused, () => refreshRef.current());
  const connectedRef = useRef(connected);
  connectedRef.current = connected;
  const merge = (items: ChatMessage[]) => setMessages(old => { const byId = new Map(old.map(m => [m.id, m])); items.forEach(m => byId.set(m.id, m)); const next = [...byId.values()].sort((a, b) => b.id - a.id); messagesRef.current = next; return next; });
  useFocusEffect(useCallback(() => {
    let active = true;
    let polling = false;
    let refreshQueued = false;
    let lastRefresh = 0;
    messagesRef.current = []; setMessages([]); setLoading(true); setError("");
    const load = async () => {
      if (!id || AppState.currentState !== "active") return;
      if (polling) { refreshQueued = true; return; }
      polling = true;
      try {
        let page = await fetchChatMessages(id); if (!active) return;
        const latest = page.messages.at(-1); const targetCount = Math.max(50, messagesRef.current.length); let refreshed = [...page.messages];
        while (page.hasMore && refreshed.length < targetCount) { const oldest = refreshed[0]; if (!oldest) break; page = await fetchChatMessages(id, oldest.id); if (!active) return; refreshed = [...page.messages, ...refreshed]; }
        const next = refreshed.sort((a, b) => b.id - a.id); messagesRef.current = next; setMessages(next); setHasMore(page.hasMore); setCanSend(page.canSend); setError("");
        lastRefresh = Date.now();
        if (!page.canSend) setProfilePhotoId(null);
        void listChats().then(chats => { const chat = chats.find(c => c.id === id); if (active && chat) { setTitle(chat.title); setIsEvent(!!chat.eventId); setOtherUserId(chat.otherUserId); setProfilePhotoId(chat.canSend && !chat.eventId ? chat.profilePhotoId ?? null : null); } }).catch(() => {});
        if (latest) void markChatRead(id, latest.id).catch(() => {});
      }
      catch (e) { if (active) { if (e instanceof ApiError && (e.status === 403 || e.status === 404)) { messagesRef.current = []; setMessages([]); setCanSend(false); setError("Esta conversa não está mais disponível."); } else setError("Não foi possível atualizar a conversa. Confira sua conexão."); } }
      finally { polling = false; if (active) { setLoading(false); if (refreshQueued) { refreshQueued = false; void load(); } } }
    };
    refreshRef.current = () => void load();
    void load();
    const timer = setInterval(() => { if (!connectedRef.current || Date.now() - lastRefresh >= 60000) void load(); }, 5000);
    return () => { active = false; refreshRef.current = () => {}; clearInterval(timer); };
  }, [id, retry]));
  const loadOlder = async () => {
    if (!id || !messages.length || loadingOlder || !hasMore) return;
    setLoadingOlder(true); try { const page = await fetchChatMessages(id, messages[messages.length - 1].id); merge(page.messages); setHasMore(page.hasMore); } catch { setError("Não foi possível carregar mensagens anteriores."); } finally { setLoadingOlder(false); }
  };
  const send = async () => {
    const text = draft.trim(); if (!id || !text || busy.current || !canSend) return;
    busy.current = true; setSending(true); setError("");
    if (!pending.current || pending.current.text !== text) pending.current = { text, id: newClientId() };
    try { await sendChatMessage(id, text, pending.current.id); pending.current = null; setDraft(""); try { const page = await fetchChatMessages(id); merge(page.messages); setCanSend(page.canSend); } catch { setError("Mensagem enviada. Não foi possível atualizar a conversa."); } }
    catch { setError("Não foi possível enviar. Confira a conexão e tente novamente."); }
    finally { busy.current = false; setSending(false); }
  };
  return <SafeAreaView style={styles.screen}><KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={0}>
    <View style={styles.header}><Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={() => router.canGoBack() ? router.back() : router.replace("/conversas")} style={styles.back}><Ionicons name="arrow-back" size={21} color={theme.colors.text} /></Pressable><ChatAvatar isEvent={!!isEvent} photoId={canSend ? profilePhotoId : null} size={42} /><View style={{ flex: 1, gap: 3 }}><Text accessibilityRole="header" style={styles.title} numberOfLines={1}>{title}</Text><Text style={styles.headerSubtitle}>{isEvent === null ? "Conversa" : isEvent ? "Chat do encontro" : "Conversa entre Friends"}</Text></View>{!isEvent && otherUserId && <Pressable accessibilityRole="button" accessibilityLabel="Bloquear pessoa" onPress={() => Alert.alert("Bloquear pessoa?", "A amizade será encerrada e novas mensagens serão impedidas.", [{ text: "Cancelar", style: "cancel" }, { text: "Bloquear", style: "destructive", onPress: () => void blockFriend(otherUserId).then(() => setRetry(value => value + 1)).catch(() => setError("Não foi possível bloquear. Tente novamente.")) }])}><Ionicons name="ban-outline" size={22} color={theme.colors.textMuted} /></Pressable>}</View>
    {loading ? <View style={styles.loading}><ActivityIndicator color={theme.colors.secondary} /><Text style={styles.loadingText}>Abrindo conversa...</Text></View> : <FlatList inverted data={messages} keyExtractor={item => String(item.id)} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.list} onEndReached={() => void loadOlder()} onEndReachedThreshold={0.3} ListFooterComponent={loadingOlder ? <ActivityIndicator color={theme.colors.secondary} /> : null} ListEmptyComponent={!error ? <View style={styles.empty}><View style={styles.emptyIcon}><Ionicons name="chatbubbles-outline" size={26} color={theme.colors.secondary} /></View><Text style={styles.emptyTitle}>Comece uma boa conversa</Text><Text style={styles.emptyText}>Uma mensagem pode ser o começo de uma boa história.</Text></View> : null} renderItem={({ item, index }) => { const mine = item.senderId === session.user?.id; const older = messages[index + 1]; const showDate = !older || new Date(older.createdAtUtc).toDateString() !== new Date(item.createdAtUtc).toDateString(); return <View>{showDate && <View style={styles.dateRow}><Text style={styles.dateText}>{dateLabel(item.createdAtUtc)}</Text></View>}<View style={[styles.messageRow, mine && styles.messageRowMine]}>{!mine && <View style={styles.senderAvatar}><Text style={styles.senderInitial}>{item.senderName.trim().charAt(0).toLocaleUpperCase() || "F"}</Text></View>}<View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>{!mine && isEvent && <Text style={styles.sender}>{item.senderName}</Text>}<Text style={styles.message}>{item.text}</Text><Text style={styles.time}>{new Date(item.createdAtUtc).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</Text>{!mine && <SafetyReportButton targetType="message" targetId={String(item.id)} label="Denunciar mensagem" />}</View></View></View>; }} />}
    {!!error && <View style={styles.error}><Text accessibilityRole="alert" style={styles.errorText}>{error}</Text><Pressable accessibilityRole="button" onPress={() => setRetry(value => value + 1)}><Text style={styles.link}>Atualizar</Text></Pressable></View>}
    {!loading && (canSend ? <View style={styles.composer}><View style={styles.composerInput}><TextInput accessibilityLabel="Mensagem" value={draft} onChangeText={setDraft} placeholder="Escreva uma mensagem..." placeholderTextColor={theme.colors.textSoft} editable={!sending} multiline maxLength={2000} style={styles.input} />{draft.length >= 1800 && <Text style={styles.limit}>{draft.length}/2000</Text>}</View><Pressable accessibilityRole="button" accessibilityLabel="Enviar mensagem" accessibilityState={{ disabled: sending || !draft.trim(), busy: sending }} disabled={sending || !draft.trim()} onPress={() => void send()} style={[styles.send, (sending || !draft.trim()) && styles.sendDisabled]}>{sending ? <ActivityIndicator size="small" color="#17311B" /> : <Ionicons name="arrow-up" size={23} color="#17311B" />}</Pressable></View> : !error && <View style={styles.readOnly}><Ionicons name="lock-closed-outline" size={16} color={theme.colors.textMuted} /><Text style={styles.readOnlyText}>Esta conversa está disponível apenas para leitura.</Text></View>)}
  </KeyboardAvoidingView></SafeAreaView>;
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F3F8EF" }, header: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: theme.colors.surface, borderBottomWidth: 1, borderBottomColor: theme.colors.border }, back: { width: 42, height: 42, borderRadius: 14, justifyContent: "center", alignItems: "center", backgroundColor: theme.colors.surfaceAlt }, headerAvatar: { width: 42, height: 42, borderRadius: 15, justifyContent: "center", alignItems: "center", backgroundColor: "#204B31" }, title: { color: theme.colors.text, fontSize: 17, fontWeight: "800" }, headerSubtitle: { color: theme.colors.textMuted, fontSize: 12 },
  list: { paddingHorizontal: 16, paddingVertical: 18, gap: 10, flexGrow: 1 }, messageRow: { flexDirection: "row", alignItems: "flex-end", gap: 7 }, messageRowMine: { justifyContent: "flex-end" }, senderAvatar: { width: 29, height: 29, borderRadius: 11, justifyContent: "center", alignItems: "center", backgroundColor: "#DBEDCF" }, senderInitial: { color: "#315E31", fontSize: 12, fontWeight: "800" }, bubble: { maxWidth: "82%", borderRadius: 18, paddingHorizontal: 13, paddingVertical: 10, gap: 4 }, mine: { backgroundColor: "#DDF4BA", borderBottomRightRadius: 5 }, theirs: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: "#E3EDDD", borderBottomLeftRadius: 5 }, sender: { color: theme.colors.secondary, fontSize: 12, fontWeight: "800" }, message: { color: theme.colors.text, fontSize: 15, lineHeight: 21 }, time: { color: theme.colors.textSoft, fontSize: 10, alignSelf: "flex-end" }, dateRow: { alignItems: "center", marginTop: 10, marginBottom: 14 }, dateText: { overflow: "hidden", backgroundColor: "#E7F0E1", color: "#607461", borderRadius: 12, paddingHorizontal: 11, paddingVertical: 5, fontSize: 11, fontWeight: "700" },
  loading: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 }, loadingText: { color: theme.colors.textMuted, fontSize: 13 }, empty: { alignSelf: "center", alignItems: "center", gap: 9, padding: 24, maxWidth: 310 }, emptyIcon: { width: 54, height: 54, borderRadius: 19, backgroundColor: theme.colors.secondarySoft, justifyContent: "center", alignItems: "center" }, emptyTitle: { color: theme.colors.text, fontSize: 16, fontWeight: "800", textAlign: "center" }, emptyText: { color: theme.colors.textMuted, fontSize: 13, lineHeight: 19, textAlign: "center" },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 9, paddingHorizontal: 14, paddingVertical: 11, backgroundColor: theme.colors.surface, borderTopWidth: 1, borderTopColor: theme.colors.border }, composerInput: { flex: 1, minHeight: 46, borderRadius: 18, backgroundColor: "#F2F7EE", justifyContent: "center" }, input: { paddingHorizontal: 15, paddingVertical: 10, maxHeight: 120, color: theme.colors.text, fontSize: 15 }, limit: { color: theme.colors.textSoft, fontSize: 10, textAlign: "right", marginRight: 12, marginBottom: 5 }, send: { width: 46, height: 46, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.action }, sendDisabled: { backgroundColor: "#E5EDDF", opacity: 0.65 }, readOnly: { padding: 16, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.surface }, readOnlyText: { color: theme.colors.textMuted, fontSize: 13, flexShrink: 1 }, error: { paddingHorizontal: 16, paddingVertical: 10, flexDirection: "row", justifyContent: "space-between", gap: 10, backgroundColor: "#FFF0ED" }, errorText: { color: theme.colors.danger, flex: 1, fontSize: 12 }, link: { color: theme.colors.secondary, fontWeight: "800" },
});
