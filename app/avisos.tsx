import { useEffect, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { ActivityIndicator, Alert, Button, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Redirect, router } from "expo-router";
import { fetchNotices, markNoticeRead, type UserNotice } from "./services/friendZoneApi";
import { useAuthSession } from "./data/authStore";
import { friendsZoneTheme } from "./theme";

export default function Avisos() {
  const session = useAuthSession();
  const focused = useIsFocused();
  const [notices, setNotices] = useState<UserNotice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (!focused) return;
    let active = true;
    setNotices([]);
    setLoading(true);
    setError("");
    if (!session.accessToken) { setLoading(false); return; }
    void fetchNotices().then((items) => { if (active) setNotices(items); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "Não foi possível carregar os avisos."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [session.accessToken, refresh, focused]);

  if (!session.user) return <Redirect href="/login" />;

  async function open(notice: UserNotice) {
    if (!notice.readAtUtc) {
      try { await markNoticeRead(notice.id); }
      catch { Alert.alert("Aviso", "Não foi possível marcar o aviso como lido."); }
    }
    router.push({ pathname: "/detalhes", params: { id: notice.eventId } });
  }

  return <SafeAreaView style={styles.screen}>
    <View style={styles.header}><Text style={styles.title}>Avisos dos encontros</Text><Button title="Voltar" onPress={() => router.back()} /></View>
    {loading ? <ActivityIndicator /> : error ? <View style={styles.header}><Text accessibilityRole="alert">{error}</Text><Button title="Tentar novamente" onPress={() => setRefresh((value) => value + 1)} /></View> :
      <ScrollView contentContainerStyle={styles.content}>
        <Text>Até 100 avisos recentes sobre seus encontros e participantes.</Text>
        {notices.length === 0 ? <Text>Nenhum aviso por enquanto.</Text> : notices.map((notice) => <Pressable key={notice.id} style={styles.card} onPress={() => void open(notice)} accessibilityRole="button">
          <Text style={styles.label}>{notice.readAtUtc ? "Lido" : "Novo aviso"}</Text>
          <Text>{notice.message}</Text><Text>{new Date(notice.createdAtUtc).toLocaleString("pt-BR")}</Text>
          <Text style={styles.label}>Ver encontro</Text>
        </Pressable>)}
        <Button title="Atualizar avisos" onPress={() => setRefresh((value) => value + 1)} />
      </ScrollView>}
  </SafeAreaView>;
}

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: friendsZoneTheme.colors.background }, header: { padding: 20, gap: 12 }, title: { fontSize: 24, fontWeight: "700" }, content: { padding: 20, gap: 16 }, card: { padding: 18, gap: 12, backgroundColor: friendsZoneTheme.colors.surface, borderRadius: 12 }, label: { color: friendsZoneTheme.colors.primary, fontWeight: "700" } });
