import { useEffect, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { ActivityIndicator, Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, router } from "expo-router";
import { fetchNotices, markNoticeRead, type UserNotice } from "./services/friendZoneApi";
import { useAuthSession } from "./data/authStore";
import { enablePushNotifications } from "./hooks/usePushNotifications";
import { friendsZoneTheme as theme, useThemeSettings } from "./theme";

export default function Avisos() {
  useThemeSettings();
  const styles = createStyles();
  const session = useAuthSession();
  const focused = useIsFocused();
  const [notices, setNotices] = useState<UserNotice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [enabling, setEnabling] = useState(false);
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    if (!focused) return;
    let active = true;
    setLoading(true); setError("");
    if (!session.accessToken) { setLoading(false); return () => { active = false; }; }
    void fetchNotices().then((items) => { if (active) setNotices(items); }).catch(() => { if (active) setError("Não foi possível carregar os avisos."); }).finally(() => { if (active) setLoading(false); });
    if (Platform.OS !== "web") void import("expo-notifications").then((n) => n.getPermissionsAsync()).then((p) => { if (active) setEnabled(p.granted); }).catch(() => {});
    return () => { active = false; };
  }, [session.accessToken, refresh, focused]);
  if (!session.user) return <Redirect href="/login" />;

  async function open(notice: UserNotice) {
    if (!notice.readAtUtc) {
      try { await markNoticeRead(notice.id); setNotices((items) => items.map((item) => item.id === notice.id ? { ...item, readAtUtc: new Date().toISOString() } : item)); }
      catch { Alert.alert("Aviso", "Não foi possível marcar o aviso como lido."); }
    }
    if (notice.chatConversationId) router.push({ pathname: "/conversa", params: { id: notice.chatConversationId } });
    else if (notice.eventId !== "00000000-0000-0000-0000-000000000000") router.push({ pathname: "/detalhes", params: { id: notice.eventId } });
  }
  async function enable() {
    if (!session.accessToken || enabling) return;
    setEnabling(true);
    try {
      const granted = await enablePushNotifications(session.accessToken);
      setEnabled(granted);
      if (!granted) Alert.alert("Notificações desativadas", "Você pode ativá-las nas configurações do celular. Seus avisos continuam disponíveis aqui.", [{ text: "Agora não" }, { text: "Configurações", onPress: () => void Linking.openSettings() }]);
    } catch { Alert.alert("Não foi possível ativar", "Tente novamente mais tarde. Seus avisos continuam disponíveis aqui."); }
    finally { setEnabling(false); }
  }
  return <SafeAreaView style={styles.screen}>
    <View style={styles.header}><Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={() => router.canGoBack() ? router.back() : router.replace("/tabs")} style={styles.back}><Ionicons name="arrow-back" size={22} color={theme.colors.text} /></Pressable><View style={styles.headerText}><Text style={styles.eyebrow}>ACOMPANHE SEUS PLANOS</Text><Text style={styles.title}>Notificações</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Atualizar avisos" onPress={() => setRefresh((value) => value + 1)} style={styles.back}><Ionicons name="refresh" size={20} color={theme.colors.text} /></Pressable></View>
    <ScrollView contentContainerStyle={styles.content}>
      {Platform.OS !== "web" && !enabled && <View style={styles.prompt}><View style={styles.promptIcon}><Ionicons name="notifications-outline" size={22} color={theme.colors.secondary} /></View><View style={styles.promptCopy}><Text style={styles.promptTitle}>Não perca seus encontros</Text><Text style={styles.muted}>Ative as notificações para receber novidades e lembretes no celular.</Text><Pressable accessibilityRole="button" disabled={enabling} onPress={() => void enable()} style={styles.enable}><Text style={styles.enableText}>{enabling ? "Ativando..." : "Ativar notificações"}</Text></Pressable></View></View>}
      {loading ? <View style={styles.empty}><ActivityIndicator color={theme.colors.secondary} /><Text style={styles.muted}>Carregando avisos...</Text></View> : error ? <View style={styles.empty}><Text accessibilityRole="alert" style={styles.emptyTitle}>{error}</Text><Pressable accessibilityRole="button" onPress={() => setRefresh((value) => value + 1)}><Text style={styles.link}>Tentar novamente</Text></Pressable></View> : notices.length === 0 ? <View style={styles.empty}><Ionicons name="notifications-off-outline" size={28} color={theme.colors.secondary} /><Text style={styles.emptyTitle}>Tudo tranquilo por aqui</Text><Text style={styles.muted}>As novidades sobre seus encontros aparecerão neste espaço.</Text></View> : notices.map((notice) => <Pressable key={notice.id} style={styles.card} onPress={() => void open(notice)} accessibilityRole="button" accessibilityLabel={`${notice.readAtUtc ? "Aviso lido" : "Novo aviso"}: ${notice.message}`}><View style={[styles.noticeIcon, !notice.readAtUtc && styles.noticeIconNew]}><Ionicons name="calendar-outline" size={19} color={theme.colors.secondary} /></View><View style={styles.noticeCopy}><View style={styles.row}><Text style={styles.label}>{notice.readAtUtc ? "Aviso" : "Novo aviso"}</Text>{!notice.readAtUtc && <View style={styles.dot} />}</View><Text style={styles.message}>{notice.message}</Text><Text style={styles.date}>{new Date(notice.createdAtUtc).toLocaleString("pt-BR")}</Text></View><Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} /></Pressable>)}
    </ScrollView>
  </SafeAreaView>;
}
function createStyles() { return StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background }, header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 18, paddingVertical: 14 }, headerText: { flex: 1, gap: 4 }, back: { width: 44, height: 44, borderRadius: 15, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, alignItems: "center", justifyContent: "center" }, eyebrow: { fontSize: 10, fontWeight: "700", letterSpacing: 1, color: theme.colors.textMuted }, title: { fontSize: 24, fontWeight: "800", color: theme.colors.text }, content: { padding: 18, gap: 12, paddingBottom: 60 },
  prompt: { flexDirection: "row", gap: 12, padding: 16, borderRadius: 20, backgroundColor: theme.colors.secondarySoft }, promptIcon: { width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.surface }, promptCopy: { flex: 1, gap: 7 }, promptTitle: { fontSize: 15, fontWeight: "800", color: theme.colors.text }, muted: { color: theme.colors.textMuted, lineHeight: 19, fontSize: 13 }, enable: { alignSelf: "flex-start", backgroundColor: theme.colors.action, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 13, marginTop: 3 }, enableText: { color: theme.colors.onAction, fontWeight: "800", fontSize: 12 },
  empty: { minHeight: 170, borderRadius: 20, alignItems: "center", justifyContent: "center", gap: 10, padding: 24, backgroundColor: theme.colors.surface }, emptyTitle: { color: theme.colors.text, fontWeight: "700", textAlign: "center" }, link: { color: theme.colors.secondary, fontWeight: "700" }, card: { flexDirection: "row", alignItems: "center", gap: 12, padding: 15, borderRadius: 19, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface }, noticeIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: theme.colors.surfaceAlt, alignItems: "center", justifyContent: "center" }, noticeIconNew: { backgroundColor: theme.colors.secondarySoft }, noticeCopy: { flex: 1, gap: 5 }, row: { flexDirection: "row", alignItems: "center", gap: 6 }, label: { color: theme.colors.secondary, fontSize: 11, fontWeight: "800" }, dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: theme.colors.secondary }, message: { color: theme.colors.text, fontSize: 13, lineHeight: 19 }, date: { color: theme.colors.textMuted, fontSize: 11 },
}); }
