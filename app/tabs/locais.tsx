import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { fetchMyEvents } from "../services/friendZoneApi";
import { type Encontro } from "../data/mockEncontros";
import FloatingCreateButton from "../components/FloatingCreateButton";
import AttendanceConfirmation from "../components/AttendanceConfirmation";
import { friendsZoneTheme as theme } from "../theme";
import { useAuthSession } from "../data/authStore";
import { useUnreadNotices } from "../hooks/useUnreadNotices";

type MeuEncontro = Encontro & { status: "Criado por você" | "Confirmado" };
const diasSemana = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const iso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

function isEventToday(date: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value;
  return date === `${get("year")}-${get("month")}-${get("day")}`;
}

export default function MeusEncontros() {
  const session = useAuthSession();
  const unread = useUnreadNotices();
  const [meusEncontros, setMeusEncontros] = useState<MeuEncontro[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mes, setMes] = useState(() => { const hoje = new Date(); return new Date(hoje.getFullYear(), hoje.getMonth(), 1); });
  const [selecionado, setSelecionado] = useState(() => iso(new Date()));

  useFocusEffect(useCallback(() => {
    let active = true;
    setMeusEncontros([]);
    if (!session.accessToken) { setIsLoading(false); return; }
    setIsLoading(true);
    setError(null);
    fetchMyEvents().then((response) => {
      if (!active) return;
      const criados = response.created.map((item) => ({ ...item, status: "Criado por você" as const }));
      const confirmados = response.joined.filter((item) => !criados.some((criado) => criado.id === item.id)).map((item) => ({ ...item, status: "Confirmado" as const }));
      setMeusEncontros([...criados, ...confirmados]);
    }).catch((err) => { if (active) setError(err instanceof Error ? err.message : "Não foi possível carregar seus encontros."); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [session.accessToken]));

  const diasComEncontros = useMemo(() => new Set(meusEncontros.map((item) => item.data)), [meusEncontros]);
  const encontrosDoDia = useMemo(() => meusEncontros.filter((item) => item.data === selecionado).sort((a, b) => a.hora.localeCompare(b.hora)), [meusEncontros, selecionado]);
  const primeiroDia = new Date(mes.getFullYear(), mes.getMonth(), 1).getDay();
  const quantidadeDias = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  const celulas: (number | null)[] = [...Array.from({ length: primeiroDia }, () => null), ...Array.from({ length: quantidadeDias }, (_, i) => i + 1)];
  while (celulas.length % 7) celulas.push(null);
  const tituloMes = mes.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const [anoSelecionado, mesSelecionado, diaSelecionado] = selecionado.split("-").map(Number);
  const dataSelecionada = new Date(anoSelecionado, mesSelecionado - 1, diaSelecionado);
  const tituloDia = dataSelecionada.toLocaleDateString("pt-BR", { day: "numeric", month: "long" });
  const mudarMes = (delta: number) => { const novo = new Date(mes.getFullYear(), mes.getMonth() + delta, 1); setMes(novo); setSelecionado(iso(novo)); };

  return <SafeAreaView style={styles.container}>
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.header}><View><Text style={styles.eyebrow}>SUA AGENDA</Text><Text style={styles.heading}>Meus encontros</Text><Text style={styles.subheading}>Seus planos, todos em um só lugar.</Text></View><Pressable accessibilityRole="button" accessibilityLabel={unread ? `Ver avisos dos encontros, ${unread} não lidos` : "Ver avisos dos encontros"} onPress={() => router.push("../avisos")} style={styles.notice}><Ionicons name="notifications-outline" size={22} color={theme.colors.secondary} />{unread > 0 ? <View style={styles.noticeBadge}><Text style={styles.noticeBadgeText}>{unread > 99 ? "99+" : unread}</Text></View> : null}</Pressable></View>
      <View style={styles.calendar}>
        <View style={styles.monthRow}><View><Text style={styles.monthLabel}>CALENDÁRIO</Text><Text style={styles.monthTitle}>{tituloMes.charAt(0).toUpperCase() + tituloMes.slice(1)}</Text></View><View style={styles.arrows}><Pressable accessibilityRole="button" accessibilityLabel="Mês anterior" onPress={() => mudarMes(-1)} style={styles.arrow}><Ionicons name="chevron-back" size={20} color={theme.colors.text} /></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Próximo mês" onPress={() => mudarMes(1)} style={styles.arrow}><Ionicons name="chevron-forward" size={20} color={theme.colors.text} /></Pressable></View></View>
        <View style={styles.weekRow}>{diasSemana.map((dia) => <Text key={dia} style={styles.weekDay}>{dia}</Text>)}</View>
        <View style={styles.grid}>{celulas.map((dia, index) => {
          if (!dia) return <View key={`vazio-${index}`} style={styles.dayCell} />;
          const data = iso(new Date(mes.getFullYear(), mes.getMonth(), dia));
          const ativo = data === selecionado;
          const hoje = data === iso(new Date());
          const temEncontro = diasComEncontros.has(data);
          return <Pressable key={data} accessibilityRole="button" accessibilityLabel={`${dia} de ${tituloMes}${temEncontro ? ", tem encontro" : ""}`} accessibilityState={{ selected: ativo }} onPress={() => setSelecionado(data)} style={styles.dayCell}><View style={[styles.dayCircle, ativo && styles.daySelected, hoje && !ativo && styles.dayToday]}><Text style={[styles.dayText, ativo && styles.dayTextSelected]}>{dia}</Text>{temEncontro ? <View style={[styles.dot, ativo && styles.dotSelected]} /> : null}</View></Pressable>;
        })}</View>
        <View style={styles.legend}><View style={styles.legendDot} /><Text style={styles.legendText}>Dia com encontro</Text><Pressable accessibilityRole="button" onPress={() => { const hoje = new Date(); setMes(new Date(hoje.getFullYear(), hoje.getMonth(), 1)); setSelecionado(iso(hoje)); }}><Text style={styles.todayLink}>Hoje</Text></Pressable></View>
      </View>
      <View style={styles.sectionHeader}><View><Text style={styles.sectionTitle}>{tituloDia}</Text><Text style={styles.sectionSubtitle}>Encontros neste dia</Text></View><View style={styles.count}><Text style={styles.countText}>{encontrosDoDia.length}</Text></View></View>
      {isLoading ? <View style={styles.empty}><ActivityIndicator color={theme.colors.secondary} /><Text style={styles.emptyText}>Carregando sua agenda...</Text></View> : error ? <View style={styles.empty}><Text style={styles.emptyTitle}>Não foi possível carregar</Text><Text style={styles.emptyText}>{error}</Text></View> : encontrosDoDia.length === 0 ? <View style={styles.empty}><View style={styles.emptyIcon}><Ionicons name="calendar-outline" size={24} color={theme.colors.secondary} /></View><Text style={styles.emptyTitle}>Nada marcado neste dia</Text><Text style={styles.emptyText}>Escolha outra data no calendário ou encontre algo para fazer.</Text></View> : encontrosDoDia.map((item) => <View key={item.id}><Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/detalhes", params: { id: item.id } })} style={styles.eventCard}><View style={styles.eventEmoji}><Text style={styles.emoji}>{item.pinEmoji || "📍"}</Text></View><View style={styles.eventBody}><Text style={styles.eventTitle}>{item.titulo}</Text><Text style={styles.eventMeta}>{item.hora} · {item.bairro}</Text><Text style={styles.eventStatus}>{item.state === "cancelled" ? "Cancelado" : item.state === "started" ? "Iniciado" : item.status}</Text></View><Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} /></Pressable>{item.status === "Confirmado" && item.state !== "cancelled" && isEventToday(item.data, item.timeZoneId ?? "America/Sao_Paulo") && <AttendanceConfirmation eventId={item.id} />}</View>)}
    </ScrollView>
    <FloatingCreateButton />
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  content: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 140, gap: 18 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  eyebrow: { color: theme.colors.secondary, fontSize: 10, fontWeight: "800", letterSpacing: 1.4, marginBottom: 5 },
  heading: { color: theme.colors.text, fontSize: 27, fontWeight: "800" },
  subheading: { color: theme.colors.textMuted, fontSize: 13, marginTop: 4 },
  notice: { width: 44, height: 44, borderRadius: 15, backgroundColor: theme.colors.secondarySoft, alignItems: "center", justifyContent: "center" },
  noticeBadge: { position: "absolute", right: -5, top: -5, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 4, backgroundColor: "#D63D46", alignItems: "center", justifyContent: "center" },
  noticeBadgeText: { fontSize: 10, color: "#fff", fontWeight: "800" },
  calendar: { backgroundColor: theme.colors.surface, borderRadius: 24, padding: 18, borderWidth: 1, borderColor: theme.colors.border, ...theme.shadows.card },
  monthRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 22 },
  monthLabel: { fontSize: 10, fontWeight: "800", letterSpacing: 1, color: theme.colors.textMuted, marginBottom: 4 },
  monthTitle: { fontSize: 20, fontWeight: "800", color: theme.colors.text },
  arrows: { flexDirection: "row", gap: 8 },
  arrow: { height: 38, width: 38, borderRadius: 13, backgroundColor: theme.colors.surfaceAlt, justifyContent: "center", alignItems: "center" },
  weekRow: { flexDirection: "row", marginBottom: 6 },
  weekDay: { width: "14.2857%", textAlign: "center", color: theme.colors.textMuted, fontSize: 11, fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  dayCell: { width: "14.2857%", height: 54, alignItems: "center", justifyContent: "center" },
  dayCircle: { width: 42, height: 46, alignItems: "center", justifyContent: "center", borderRadius: 15 },
  daySelected: { backgroundColor: theme.colors.secondary },
  dayToday: { backgroundColor: theme.colors.secondarySoft },
  dayText: { fontSize: 15, fontWeight: "600", color: theme.colors.text },
  dayTextSelected: { color: "#fff", fontWeight: "800" },
  dot: { position: "absolute", bottom: 5, width: 5, height: 5, borderRadius: 3, backgroundColor: theme.colors.secondary },
  dotSelected: { backgroundColor: "#fff" },
  legend: { flexDirection: "row", alignItems: "center", marginTop: 15, gap: 7 },
  legendDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: theme.colors.secondary },
  legendText: { flex: 1, fontSize: 12, color: theme.colors.textMuted },
  todayLink: { color: theme.colors.secondary, fontSize: 12, fontWeight: "700" },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { fontSize: 19, fontWeight: "800", color: theme.colors.text },
  sectionSubtitle: { color: theme.colors.textMuted, marginTop: 3, fontSize: 12 },
  count: { minWidth: 32, height: 32, borderRadius: 11, backgroundColor: theme.colors.secondarySoft, alignItems: "center", justifyContent: "center" },
  countText: { fontWeight: "800", color: theme.colors.secondary },
  empty: { borderRadius: 20, padding: 22, alignItems: "center", gap: 8, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border },
  emptyIcon: { width: 46, height: 46, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.secondarySoft },
  emptyTitle: { fontSize: 15, fontWeight: "700", color: theme.colors.text, textAlign: "center" },
  emptyText: { fontSize: 13, color: theme.colors.textMuted, textAlign: "center", lineHeight: 19 },
  eventCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 18, padding: 14 },
  eventEmoji: { width: 48, height: 48, borderRadius: 15, backgroundColor: theme.colors.secondarySoft, alignItems: "center", justifyContent: "center" },
  emoji: { fontSize: 25 },
  eventBody: { flex: 1, gap: 4 },
  eventTitle: { color: theme.colors.text, fontSize: 15, fontWeight: "800" },
  eventMeta: { color: theme.colors.textMuted, fontSize: 12 },
  eventStatus: { color: theme.colors.secondary, fontSize: 11, fontWeight: "700" },
});
