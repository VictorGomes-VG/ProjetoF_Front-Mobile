import { useCallback, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { fetchMyEvents } from "../services/friendZoneApi";
import FloatingCreateButton from "../components/FloatingCreateButton";
import AttendanceConfirmation from "../components/AttendanceConfirmation";
import { friendsZoneTheme as theme, useThemeSettings } from "../theme";
import { useAuthSession } from "../data/authStore";
import { useUnreadNotices } from "../hooks/useUnreadNotices";
import { normalizeTime } from "../utils/eventTimeline";
import { collectMyMeetups, getMyMeetupCode, splitMyMeetups, type MeuEncontro } from "../../src/utils/myMeetups";

const diasSemana = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const iso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const modes = [{ id: "upcoming", label: "Próximos" }, { id: "history", label: "Histórico" }, { id: "calendar", label: "Calendário" }] as const;
type Mode = typeof modes[number]["id"];
type Styles = ReturnType<typeof createStyles>;

function dateFromKey(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatMeetupDate(key: string, options: Intl.DateTimeFormatOptions) {
  const date = dateFromKey(key);
  return Number.isFinite(date.getTime()) ? date.toLocaleDateString("pt-BR", options) : "Data a confirmar";
}

function describeStatus(item: MeuEncontro) {
  return item.state === "cancelled" ? "Cancelado" : item.state === "started" ? "Iniciado" : item.status;
}

function openDetails(item: MeuEncontro) {
  router.push({ pathname: "/detalhes", params: { id: item.id } });
}

function isEventToday(date: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value;
  return date === `${get("year")}-${get("month")}-${get("day")}`;
}

export default function MeusEncontros() {
  useThemeSettings();
  const styles = createStyles();
  const session = useAuthSession();
  const unread = useUnreadNotices();
  const [meusEncontros, setMeusEncontros] = useState<MeuEncontro[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestVersion = useRef(0);
  const [mode, setMode] = useState<Mode>("upcoming");

  const loadAgenda = useCallback(() => {
    const version = ++requestVersion.current;
    setMeusEncontros([]);
    setError(null);
    if (!session.accessToken) { setIsLoading(false); return; }
    setIsLoading(true);
    fetchMyEvents().then((response) => {
      if (version === requestVersion.current) setMeusEncontros(collectMyMeetups(response.created, response.joined));
    }).catch((err) => { if (version === requestVersion.current) setError(err instanceof Error ? err.message : "Não foi possível carregar seus encontros."); })
      .finally(() => { if (version === requestVersion.current) setIsLoading(false); });
  }, [session.accessToken]);

  useFocusEffect(useCallback(() => {
    loadAgenda();
    return () => { requestVersion.current += 1; };
  }, [loadAgenda]));

  const { upcoming, history } = splitMyMeetups(meusEncontros);
  const [next, ...later] = upcoming;

  return <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={styles.eyebrow}>SUA AGENDA</Text>
          <Text accessibilityRole="header" style={styles.heading}>Meus encontros</Text>
          <Text style={styles.subheading}>Seus planos, todos em um só lugar.</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={unread ? `Ver avisos dos encontros, ${unread} não lidos` : "Ver avisos dos encontros"} onPress={() => router.push("../avisos")} style={styles.notice}>
          <Ionicons name="notifications-outline" size={22} color={theme.colors.secondary} />
          {unread > 0 && <View style={styles.noticeBadge}><Text style={styles.noticeBadgeText}>{unread > 99 ? "99+" : unread}</Text></View>}
        </Pressable>
      </View>

      <View style={styles.switcher}>
        {modes.map(({ id, label }) => <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: id === mode }} onPress={() => setMode(id)} style={[styles.switchButton, id === mode && styles.switchActive]}>
          <Text style={[styles.switchText, id === mode && styles.switchTextActive]}>{label}</Text>
        </Pressable>)}
      </View>

      {isLoading ? <View style={styles.empty} accessibilityLiveRegion="polite"><ActivityIndicator color={theme.colors.primary} /><Text style={styles.emptyText}>Carregando sua agenda…</Text></View> :
        error ? <View style={styles.empty}><Text accessibilityRole="alert" style={styles.emptyTitle}>Não foi possível carregar</Text><Text style={styles.emptyText}>{error}</Text><Pressable accessibilityRole="button" onPress={loadAgenda} style={styles.linkButton}><Text style={styles.link}>Tentar novamente</Text></Pressable></View> :
        <>{/* Keep the calendar mounted so switching tabs preserves the chosen date. */}
          <View style={mode === "calendar" ? styles.section : styles.hidden} accessibilityElementsHidden={mode !== "calendar"} importantForAccessibility={mode === "calendar" ? "auto" : "no-hide-descendants"}>
            <Calendar items={meusEncontros} styles={styles} />
          </View>
          {mode === "upcoming" && (next ? <>
            <NextMeetup item={next} styles={styles} />
            {later.length > 0 && <View style={styles.section}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>Mais na sua agenda</Text>
              {later.map((item) => <MeetupRow item={item} key={item.id} styles={styles} showDate />)}
            </View>}
          </> : <View style={styles.empty}>
            <View style={styles.emptyIcon}><Ionicons name="calendar-outline" size={24} color={theme.colors.text} /></View>
            <Text accessibilityRole="header" style={styles.emptyTitle}>Nenhum próximo encontro</Text>
            <Text style={styles.emptyText}>Encontre um rolê novo no mapa ou crie o seu.</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Explorar o mapa" onPress={() => router.push("/tabs/buscar")} style={styles.linkButton}><Text style={styles.link}>Explorar o mapa</Text><Ionicons name="arrow-forward" size={16} color={theme.colors.text} /></Pressable>
          </View>)}
          {mode === "history" && <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>Histórico de encontros</Text>
            {history.length ? history.map((item) => <MeetupRow item={item} key={item.id} styles={styles} showDate />) :
              <View style={styles.empty}><Text style={styles.emptyTitle}>Seu histórico está vazio</Text><Text style={styles.emptyText}>Encontros iniciados, encerrados ou cancelados aparecem aqui.</Text></View>}
          </View>}
        </>}
    </ScrollView>
    <FloatingCreateButton />
  </SafeAreaView>;
}

function NextMeetup({ item, styles }: { item: MeuEncontro; styles: Styles }) {
  const code = getMyMeetupCode(item);
  const place = Array.from(new Set([item.bairro, item.cidade].filter(Boolean))).join(" · ");
  return <View style={styles.hero}>
    <View style={styles.heroBand}>
      <View style={styles.eventEmoji}><Text style={styles.emoji}>{item.pinEmoji || "📍"}</Text></View>
      <View style={styles.eventBody}><Text style={styles.eyebrow}>PRÓXIMO ENCONTRO</Text><Text accessibilityRole="header" style={styles.heroTitle}>{item.titulo}</Text></View>
    </View>
    <View style={styles.heroBody}>
      <View style={styles.infoRow}>
        <Ionicons name="calendar-outline" size={19} color={theme.colors.primary} />
        <Text style={styles.infoText}>{formatMeetupDate(item.data, { weekday: "short", day: "numeric", month: "long" })} às {normalizeTime(item.hora)}</Text>
      </View>
      <View style={styles.infoRow}>
        <Ionicons name="location-outline" size={20} color={theme.colors.primary} />
        <View style={styles.eventBody}>
          {place ? <Text style={styles.infoText}>{place}</Text> : null}
          {item.endereco ? <Text style={styles.eventMeta}>{item.endereco}</Text> : !place ? <Text style={styles.infoText}>Local a confirmar</Text> : null}
        </View>
      </View>
      {code && <View style={styles.codeCard}>
        <Ionicons name="ticket-outline" size={20} color={theme.colors.primary} />
        <View style={styles.eventBody}><Text style={styles.codeLabel}>CÓDIGO DO ENCONTRO</Text><Text selectable style={styles.code}>{code}</Text></View>
      </View>}
      <Pressable accessibilityRole="button" accessibilityLabel="Ver detalhes" onPress={() => openDetails(item)} style={styles.detailsButton}>
        <Text style={styles.detailsText}>Ver detalhes</Text><Ionicons name="arrow-forward" size={17} color={theme.colors.onAction} />
      </Pressable>
    </View>
  </View>;
}

function MeetupRow({ item, styles, showDate = false }: { item: MeuEncontro; styles: Styles; showDate?: boolean }) {
  const meta = [showDate ? formatMeetupDate(item.data, { day: "2-digit", month: "2-digit" }) : "", normalizeTime(item.hora), item.bairro || item.cidade].filter(Boolean).join(" · ");
  return <Pressable accessibilityRole="button" onPress={() => openDetails(item)} style={styles.eventCard}>
    <View style={styles.eventEmoji}><Text style={styles.emoji}>{item.pinEmoji || "📍"}</Text></View>
    <View style={styles.eventBody}><Text style={styles.eventTitle}>{item.titulo}</Text><Text style={styles.eventMeta}>{meta}</Text><Text style={styles.eventStatus}>{describeStatus(item)}</Text></View>
    <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
  </Pressable>;
}

function Calendar({ items, styles }: { items: MeuEncontro[]; styles: Styles }) {
  const [mes, setMes] = useState(() => { const hoje = new Date(); return new Date(hoje.getFullYear(), hoje.getMonth(), 1); });
  const [selecionado, setSelecionado] = useState(() => iso(new Date()));
  const diasComEncontros = useMemo(() => new Set(items.map((item) => item.data)), [items]);
  const encontrosDoDia = useMemo(() => items.filter((item) => item.data === selecionado).sort((a, b) => a.hora.localeCompare(b.hora)), [items, selecionado]);
  const primeiroDia = new Date(mes.getFullYear(), mes.getMonth(), 1).getDay();
  const quantidadeDias = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  const celulas: (number | null)[] = [...Array.from({ length: primeiroDia }, () => null), ...Array.from({ length: quantidadeDias }, (_, i) => i + 1)];
  while (celulas.length % 7) celulas.push(null);
  const tituloMes = mes.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const tituloDia = formatMeetupDate(selecionado, { day: "numeric", month: "long" });
  const mudarMes = (delta: number) => { const novo = new Date(mes.getFullYear(), mes.getMonth() + delta, 1); setMes(novo); setSelecionado(iso(novo)); };
  return <>
    <View style={styles.calendar}>
      <View style={styles.monthRow}>
        <Text accessibilityRole="header" style={styles.monthTitle}>{tituloMes.charAt(0).toUpperCase() + tituloMes.slice(1)}</Text>
        <View style={styles.arrows}>
          <Pressable accessibilityRole="button" accessibilityLabel="Mês anterior" onPress={() => mudarMes(-1)} style={styles.arrow}><Ionicons name="chevron-back" size={20} color={theme.colors.text} /></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Próximo mês" onPress={() => mudarMes(1)} style={styles.arrow}><Ionicons name="chevron-forward" size={20} color={theme.colors.text} /></Pressable>
        </View>
      </View>
      <View style={styles.weekRow}>{diasSemana.map((dia) => <Text key={dia} style={styles.weekDay}>{dia}</Text>)}</View>
      <View style={styles.grid}>{celulas.map((dia, index) => {
        if (!dia) return <View key={`vazio-${index}`} style={styles.dayCell} />;
        const data = iso(new Date(mes.getFullYear(), mes.getMonth(), dia));
        const ativo = data === selecionado;
        const hoje = data === iso(new Date());
        const temEncontro = diasComEncontros.has(data);
        return <Pressable key={data} accessibilityRole="button" accessibilityLabel={`${dia} de ${tituloMes}${temEncontro ? ", tem encontro" : ""}`} accessibilityState={{ selected: ativo }} onPress={() => setSelecionado(data)} style={styles.dayCell}>
          <View style={[styles.dayCircle, ativo && styles.daySelected, hoje && !ativo && styles.dayToday]}>
            <Text style={[styles.dayText, ativo && styles.dayTextSelected]}>{dia}</Text>{temEncontro && <View style={[styles.dot, ativo && styles.dotSelected]} />}
          </View>
        </Pressable>;
      })}</View>
      <View style={styles.legend}>
        <View style={styles.legendDot} /><Text style={styles.legendText}>Dia com encontro</Text>
        <Pressable accessibilityRole="button" onPress={() => { const hoje = new Date(); setMes(new Date(hoje.getFullYear(), hoje.getMonth(), 1)); setSelecionado(iso(hoje)); }} style={styles.linkButton}><Text style={styles.link}>Hoje</Text></Pressable>
      </View>
    </View>
    <Text accessibilityRole="header" style={styles.sectionTitle}>{tituloDia}</Text>
    {encontrosDoDia.length ? encontrosDoDia.map((item) => <View key={item.id}><MeetupRow item={item} styles={styles} />{item.status === "Confirmado" && item.state !== "cancelled" && (item.state === "started" || isEventToday(item.data, item.timeZoneId ?? "America/Sao_Paulo")) && <AttendanceConfirmation eventId={item.id} allowSelfConfirm={isEventToday(item.data, item.timeZoneId ?? "America/Sao_Paulo")} />}</View>) :
      <View style={styles.empty}><Text style={styles.emptyTitle}>Nada marcado neste dia</Text><Text style={styles.emptyText}>Escolha outra data no calendário.</Text></View>}
  </>;
}

function createStyles() {
 const c = theme.colors;
 return StyleSheet.create({
  container: { flex: 1, backgroundColor: c.background },
  content: { alignSelf: "center", width: "100%", maxWidth: 640, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 148, gap: 15 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  headerCopy: { flex: 1 },
  eyebrow: { color: c.primary, fontSize: 11, fontWeight: "800", letterSpacing: 1, marginBottom: 4 },
  heading: { color: c.text, fontSize: 28, fontWeight: "800", letterSpacing: -0.6 },
  subheading: { color: c.textMuted, fontSize: 14, marginTop: 4 },
  notice: { width: 46, height: 46, borderRadius: 16, backgroundColor: c.secondarySoft, alignItems: "center", justifyContent: "center" },
  noticeBadge: { position: "absolute", right: -5, top: -5, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 4, backgroundColor: "#B7273E", alignItems: "center", justifyContent: "center" },
  noticeBadgeText: { fontSize: 10, color: "#fff", fontWeight: "800" },
  switcher: { flexDirection: "row", padding: 4, gap: 4, borderWidth: 1, borderColor: c.border, borderRadius: 16, backgroundColor: c.surfaceMuted },
  switchButton: { flexBasis: 0, flexGrow: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 12, padding: 4, borderWidth: 1, borderColor: "transparent" },
  switchActive: { borderColor: c.border, backgroundColor: c.surface },
  switchText: { color: c.textMuted, fontSize: 13, fontWeight: "600", textAlign: "center" },
  switchTextActive: { color: c.text, fontWeight: "800" },
  hero: { borderRadius: 24, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: "hidden" },
  heroBand: { padding: 15, flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: c.surfaceMuted },
  heroTitle: { color: c.text, fontWeight: "800", fontSize: 22, letterSpacing: -0.3 },
  heroBody: { padding: 15, gap: 13 },
  infoRow: { flexDirection: "row", alignItems: "flex-start", gap: 9 },
  infoText: { color: c.text, fontSize: 14, fontWeight: "700", flexShrink: 1, lineHeight: 20 },
  codeCard: { flexDirection: "row", alignItems: "center", gap: 9, padding: 11, borderRadius: 14, backgroundColor: c.surfaceAlt, borderWidth: 1, borderColor: c.border },
  codeLabel: { fontSize: 10, letterSpacing: 0.8, color: c.textMuted, fontWeight: "800" },
  code: { fontSize: 18, color: c.text, fontWeight: "800", letterSpacing: 1.5 },
  detailsButton: { minHeight: 46, padding: 8, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: c.action },
  detailsText: { color: c.onAction, fontSize: 14, fontWeight: "800", flexShrink: 1 },
  hidden: { display: "none" },
  calendar: { backgroundColor: c.surface, borderRadius: 22, padding: 12, borderWidth: 1, borderColor: c.border },
  monthRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 13, gap: 7 },
  monthTitle: { fontSize: 17, fontWeight: "800", color: c.text, flexShrink: 1 },
  arrows: { flexDirection: "row", gap: 5 },
  arrow: { height: 44, width: 44, borderRadius: 13, backgroundColor: c.surfaceAlt, justifyContent: "center", alignItems: "center" },
  weekRow: { flexDirection: "row", marginBottom: 5 },
  weekDay: { width: "14.28%", textAlign: "center", color: c.textMuted, fontSize: 11, fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  dayCell: { width: "14.28%", minHeight: 48, alignItems: "center", justifyContent: "center" },
  dayCircle: { width: "95%", maxWidth: 46, minHeight: 42, alignItems: "center", justifyContent: "center", borderRadius: 12 },
  daySelected: { backgroundColor: c.action },
  dayToday: { backgroundColor: c.secondarySoft },
  dayText: { fontSize: 14, fontWeight: "600", color: c.text },
  dayTextSelected: { color: c.onAction, fontWeight: "800" },
  dot: { position: "absolute", bottom: 5, width: 5, height: 5, borderRadius: 3, backgroundColor: c.primary },
  dotSelected: { backgroundColor: c.onAction },
  legend: { flexDirection: "row", alignItems: "center", marginTop: 4, gap: 7 },
  legendDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: c.primary },
  legendText: { flex: 1, fontSize: 12, color: c.textMuted },
  section: { gap: 10 },
  sectionTitle: { fontSize: 18, fontWeight: "800", color: c.text },
  empty: { borderRadius: 20, padding: 20, alignItems: "center", gap: 8, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border },
  emptyIcon: { width: 46, height: 46, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: c.secondarySoft },
  emptyTitle: { fontSize: 16, fontWeight: "800", color: c.text, textAlign: "center" },
  emptyText: { fontSize: 14, color: c.textMuted, textAlign: "center", lineHeight: 20 },
  linkButton: { minHeight: 44, justifyContent: "center", flexDirection: "row", alignItems: "center", gap: 7 },
  link: { color: c.text, fontSize: 13, fontWeight: "800" },
  eventCard: { flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 17, padding: 12 },
  eventEmoji: { width: 44, height: 44, borderRadius: 14, backgroundColor: c.primarySoft, alignItems: "center", justifyContent: "center" },
  emoji: { fontSize: 22 },
  eventBody: { flex: 1, gap: 3 },
  eventTitle: { color: c.text, fontSize: 15, fontWeight: "800" },
  eventMeta: { color: c.textMuted, fontSize: 13, lineHeight: 18 },
  eventStatus: { color: c.textMuted, fontSize: 12, fontWeight: "700" },
 });
}
