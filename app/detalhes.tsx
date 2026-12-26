import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Image, Linking, Modal, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useLocalSearchParams, router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuthSession } from "./data/authStore";
import ScalePressable from "./components/ScalePressable";
import EventEditor from "./components/EventEditor";
import EventParticipants from "./components/EventParticipants";
import AttendanceWord from "./components/AttendanceWord";
import LegacyAttendanceWord from "./components/LegacyAttendanceWord";
import PrivateParticipation from "./components/PrivateParticipation";
import { cancelEncontro, joinEncontro, leaveEncontro, loadEncontroById, useEncontros, useEncontrosStatus } from "./data/encontrosStore";
import { type EncontroTipo } from "./data/mockEncontros";
import AvaliacaoInfo from "./components/AvaliacaoInfo";
import { useEntranceAnimation } from "./hooks/useEntranceAnimation";
import { friendsZoneTheme, useThemeSettings } from "./theme";
import { eventImageSource, fetchEventPhotos, openEventChat } from "./services/friendZoneApi";
import EventAnnouncements from "./components/EventAnnouncements";
import { googleMapsDirectionsUrl } from "../src/utils/directions";
import { formatEventSlot, getEventDetailsPresentation } from "../src/utils/eventDetailsPresentation";

const tipoLabel: Record<EncontroTipo, string> = {
  esporte: "Esporte", networking: "Networking", games: "Games", musica: "Música", cafe: "Café",
};
const fallbackImageByTipo: Record<EncontroTipo, string> = {
  esporte: "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=1200&q=80",
  networking: "https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1200&q=80",
  games: "https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1200&q=80",
  musica: "https://images.unsplash.com/photo-1511379938547-c1f69419868d?auto=format&fit=crop&w=1200&q=80",
  cafe: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=80",
};

export default function Detalhes() {
  useThemeSettings();
  const styles = createStyles();
  const colors = friendsZoneTheme.colors;
  const motion = useEntranceAnimation({ duration: 320, distance: 10, scaleFrom: 1 });
  const width = Math.min(useWindowDimensions().width, 640);
  const voltar = () => router.canGoBack() ? router.back() : router.replace("/tabs");
  const session = useAuthSession();
  const encontros = useEncontros();
  const { isLoading, isInitialized } = useEncontrosStatus();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [checkedId, setCheckedId] = useState<string | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ eventId: string; text: string } | null>(null);
  const [photos, setPhotos] = useState<{ eventId: string; items: string[] } | null>(null);
  const busy = useRef(false);
  const encontro = encontros.find((item) => item.id === id);
  const currentPhotos = photos?.eventId === id ? photos?.items ?? [] : [];

  useEffect(() => {
    let active = true;
    if (id && session.accessToken) void fetchEventPhotos(id).then((items) => {
      if (active) setPhotos({ eventId: id, items });
    }).catch(() => {});
    return () => { active = false; };
  }, [id, session.accessToken]);

  useFocusEffect(useCallback(() => {
    let active = true;
    if (id && session.accessToken) void loadEncontroById(id).finally(() => { if (active) setCheckedId(id); });
    return () => { active = false; };
  }, [id, session.accessToken]));

  const header = <View style={styles.header}>
    <ScalePressable accessibilityRole="button" accessibilityLabel="Voltar" style={styles.back} onPress={voltar}>
      <Ionicons name="arrow-back" size={21} color={colors.text} />
    </ScalePressable>
    <Text style={styles.headerTitle}>Detalhes do encontro</Text>
  </View>;

  if (!encontro) {
    const pending = !isInitialized || isLoading || Boolean(id && session.accessToken && checkedId !== id);
    return <SafeAreaView style={styles.container}>
      {header}
      <View style={styles.empty} accessibilityLiveRegion="polite">
        {pending && <ActivityIndicator color={colors.primary} />}
        <Text style={styles.sectionTitle}>{pending ? "Carregando encontro…" : "Encontro não encontrado"}</Text>
        {!pending && <Text style={styles.muted}>Ele pode ter sido removido ou não estar mais disponível.</Text>}
      </View>
    </SafeAreaView>;
  }

  const details = getEventDetailsPresentation(encontro);
  const url = details.locationVisible ? googleMapsDirectionsUrl(encontro.latitude, encontro.longitude) : null;
  const photosToShow = currentPhotos.length ? currentPhotos : [encontro.imagemUrl || fallbackImageByTipo[encontro.tipo]].filter(Boolean);
  const local = [encontro.bairro, encontro.cidade].filter(Boolean).join(" · ");
  const isOwner = Boolean(encontro.isOwner);
  const isJoined = Boolean(encontro.isJoined);
  const showManagement = isOwner || (isJoined && !details.unavailable);

  async function openDirections() {
    if (!url || !encontro) return;
    try { await Linking.openURL(url); }
    catch { setFeedback({ eventId: encontro.id, text: "Não foi possível abrir o Google Maps. Tente novamente." }); }
  }

  async function changeParticipation(shouldJoin: boolean) {
    if (!encontro || busy.current) return;
    if (!session.user) { router.replace("/login"); return; }
    busy.current = true;
    setIsSubmitting(true);
    setFeedback(null);
    try {
      if (shouldJoin) await joinEncontro(encontro.id);
      else await leaveEncontro(encontro.id);
    } catch (error) {
      setFeedback({ eventId: encontro.id, text: error instanceof Error ? error.message : "Não foi possível atualizar a participação." });
    } finally {
      busy.current = false;
      setIsSubmitting(false);
    }
  }

  async function cancelSelectedEvent() {
    if (!encontro?.version || busy.current || cancelId !== encontro.id) return;
    const { id, version } = encontro;
    setCancelId(null);
    busy.current = true;
    setIsSubmitting(true);
    setFeedback(null);
    try { await cancelEncontro(id, version); }
    catch (error) { setFeedback({ eventId: id, text: error instanceof Error ? error.message : "Não foi possível cancelar." }); }
    finally { busy.current = false; setIsSubmitting(false); }
  }

  return <SafeAreaView style={styles.container} edges={["top", "left", "right", "bottom"]}>
    {header}
    {editing && isOwner && <EventEditor event={encontro} onClose={() => { setEditing(false); void loadEncontroById(encontro.id); }} onSaved={() => setEditing(false)} />}
    {cancelId === encontro.id && <Modal transparent visible animationType="none" onRequestClose={() => setCancelId(null)}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard} accessibilityViewIsModal>
          <Text accessibilityRole="header" style={styles.sectionTitle}>Cancelar encontro?</Text>
          <Text style={styles.muted}>Os participantes serão avisados do cancelamento.</Text>
          <ScalePressable accessibilityRole="button" style={styles.primary} onPress={() => setCancelId(null)}><Text style={styles.primaryText}>Manter encontro</Text></ScalePressable>
          <ScalePressable accessibilityRole="button" style={styles.secondary} onPress={() => void cancelSelectedEvent()}><Text style={styles.danger}>Confirmar cancelamento</Text></ScalePressable>
        </View>
      </View>
    </Modal>}
    <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
      <Animated.View style={[styles.content, motion]}>
        <View style={styles.hero}>
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={photosToShow.length > 1} scrollEnabled={photosToShow.length > 1}>
            {photosToShow.map((photo) => <Image key={photo} source={eventImageSource(photo)} style={[styles.heroImage, { width }]} resizeMode="cover" />)}
          </ScrollView>
        </View>
        <View style={styles.intro}>
          <View style={styles.badges}>
            <Text style={styles.badge}>{tipoLabel[encontro.tipo]}</Text>
            <Text style={styles.badge}>{encontro.preco === "gratis" ? "Grátis" : "Pago"}</Text>
            {encontro.isPrivate && <Text style={styles.badge}>Privado</Text>}
          </View>
          <Text accessibilityRole="header" style={styles.title}>{encontro.titulo}</Text>
          <Text style={styles.muted}>Organizado por {encontro.anfitriao}</Text>
        </View>
        <View style={styles.card}>
          <Info icon="calendar-outline" label="Quando" text={formatEventSlot(encontro.data, encontro.hora)} />
          <View style={styles.separator} />
          <Info icon="location-outline" label="Onde" text={details.locationVisible ? [encontro.endereco, local].filter(Boolean).join(" · ") || "Local a confirmar" : local ? `${local} · endereço após aprovação` : "Endereço após aprovação"} />
          {url && details.showVisitorDirections && <ScalePressable
            accessibilityRole="button"
            accessibilityLabel="Como chegar"
            accessibilityHint="Abre a rota no Google Maps sem confirmar participação."
            style={styles.previewDirections}
            onPress={() => void openDirections()}
          >
            <Ionicons name="navigate-outline" size={17} color={colors.text} />
            <Text style={styles.previewDirectionsText}>Como chegar</Text>
            <Ionicons name="open-outline" size={15} color={colors.textMuted} />
          </ScalePressable>}
          <View style={styles.separator} />
          <Info icon={details.cancelled ? "close-circle-outline" : "people-outline"} label="Participação" text={details.availability} />
        </View>
        {isOwner && encontro.codigo && !details.cancelled ? <View style={[styles.card, styles.codeCard]}>
          <Info icon="qr-code-outline" label="Código do encontro" text={encontro.codigo} selectable />
        </View> : null}
        {isOwner && !encontro.codigo && !details.cancelled && <LegacyAttendanceWord eventId={encontro.id} onSaved={() => void loadEncontroById(encontro.id)} />}
        {isJoined && !isOwner && !details.cancelled && <AttendanceWord eventId={encontro.id} />}
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>Sobre o encontro</Text>
          <Text style={styles.description}>{encontro.descricao}</Text>
          {encontro.comunidadeTags.length > 0 && <View style={styles.badges}>
            {encontro.comunidadeTags.map((tag) => <Text key={tag} style={styles.badge}>{tag}</Text>)}
          </View>}
          {encontro.totalAvaliacoes > 0 && <AvaliacaoInfo nota={encontro.nota} totalAvaliacoes={encontro.totalAvaliacoes} />}
        </View>
        {details.isMember && <EventAnnouncements eventId={encontro.id} isOwner={isOwner} cancelled={details.cancelled} />}
        {(isOwner || isJoined) && <ScalePressable accessibilityRole="button" accessibilityLabel="Conversar com Friends" style={styles.chatCard} onPress={() => void openEventChat(encontro.id).then(chat => router.push({ pathname: "/conversa", params: { id: chat.id, title: encontro.titulo } })).catch(() => setFeedback({ eventId: encontro.id, text: "Não foi possível abrir o chat. Tente novamente." }))}><View style={styles.chatIcon}><Ionicons name="chatbubbles" size={22} color="#C7FA3D" /></View><View style={styles.chatCopy}><Text style={styles.chatTitle}>Conversar com Friends</Text><Text style={styles.chatSubtitle}>Combine detalhes com o pessoal do encontro.</Text></View><Ionicons name="arrow-forward" size={20} color="#315E31" /></ScalePressable>}
        {details.isMember && <View style={styles.card}>
          <EventParticipants eventId={encontro.id} canView count={encontro.participantes} isOwner={isOwner} currentUserId={session.user?.id} onChanged={() => void loadEncontroById(encontro.id)} />
        </View>}
        {showManagement && <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>{isOwner ? "Organização" : "Sua participação"}</Text>
          {encontro.isPrivate && isOwner && <PrivateParticipation key={encontro.id} eventId={encontro.id} isOwner isJoined={isJoined} unavailable={details.unavailable} full={!details.slots} onChanged={() => void loadEncontroById(encontro.id)} />}
          {isOwner && !details.unavailable && !!encontro.version ? <>
            <ScalePressable accessibilityRole="button" style={styles.secondary} disabled={isSubmitting} onPress={() => setEditing(true)}><Text style={styles.secondaryText}>Editar encontro</Text></ScalePressable>
            <ScalePressable accessibilityRole="button" style={styles.secondary} disabled={isSubmitting} onPress={() => setCancelId(encontro.id)}><Text style={styles.danger}>Cancelar encontro</Text></ScalePressable>
          </> : !isOwner ? <ScalePressable accessibilityRole="button" style={styles.secondary} disabled={isSubmitting} onPress={() => void changeParticipation(false)}><Text style={styles.danger}>Cancelar participação</Text></ScalePressable> : details.unavailable && !encontro.isPrivate ? <Text style={styles.muted}>Este encontro não aceita mais alterações.</Text> : null}
        </View>}
      </Animated.View>
    </ScrollView>
    <View style={styles.footer}>
      {feedback && feedback.eventId === encontro.id && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.danger}>{feedback.text}</Text>}
      {details.action === "request" ? <PrivateParticipation key={encontro.id} eventId={encontro.id} isOwner={false} isJoined={false} unavailable={false} full={!details.slots} onChanged={() => void loadEncontroById(encontro.id)} />
      : details.action === "join" ? <ScalePressable accessibilityRole="button" accessibilityLabel={isSubmitting ? "Confirmando…" : "Participar"} accessibilityState={{ busy: isSubmitting, disabled: isSubmitting }} disabled={isSubmitting} onPress={() => void changeParticipation(true)} style={[styles.primary, isSubmitting && styles.disabled]}>
        <Ionicons name="person-add-outline" size={20} color={colors.onAction} /><Text style={styles.primaryText}>{isSubmitting ? "Confirmando…" : "Participar"}</Text>
      </ScalePressable>
      : details.action === "directions" ? <>
        <View style={styles.confirmed} accessibilityLiveRegion="polite">
          <Ionicons name="checkmark-circle-outline" size={17} color={colors.text} /><Text style={styles.confirmedText}>{isOwner ? "Você organiza este encontro" : "Sua vaga está confirmada"}</Text>
        </View>
        {url ? <ScalePressable accessibilityRole="button" accessibilityLabel="Como chegar" style={styles.primary} onPress={() => void openDirections()}>
          <Ionicons name="navigate-outline" size={19} color={colors.onAction} /><Text style={styles.primaryText}>Como chegar</Text>
        </ScalePressable> : <Text style={styles.muted}>Local indisponível no mapa.</Text>}
      </> : <Text style={styles.footerStatus}>{details.availability}</Text>}
    </View>
  </SafeAreaView>;
}

function Info({ icon, label, text, selectable }: { icon: keyof typeof Ionicons.glyphMap; label: string; text: string; selectable?: boolean }) {
  const styles = createStyles();
  return <View style={styles.info}>
    <View style={styles.infoIcon}><Ionicons name={icon} size={18} color={friendsZoneTheme.colors.text} /></View>
    <View style={styles.infoCopy}><Text style={styles.infoLabel}>{label}</Text><Text selectable={selectable} style={styles.infoText}>{text}</Text></View>
  </View>;
}

function createStyles() {
  const c = friendsZoneTheme.colors;
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    header: { minHeight: 54, width: "100%", maxWidth: 640, alignSelf: "center", paddingHorizontal: 16, paddingVertical: 5, flexDirection: "row", alignItems: "center", gap: 11 },
    back: { width: 44, height: 44, borderRadius: 15, backgroundColor: c.surfaceMuted, alignItems: "center", justifyContent: "center" },
    headerTitle: { fontSize: 15, fontWeight: "800", color: c.text, flexShrink: 1 },
    scroll: { flex: 1 },
    content: { width: "100%", maxWidth: 640, alignSelf: "center", gap: 13, paddingBottom: 22 },
    hero: { overflow: "hidden", backgroundColor: c.surfaceMuted },
    heroImage: { height: 166, backgroundColor: c.surfaceMuted },
    intro: { gap: 5, paddingHorizontal: 16 },
    badges: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    badge: { borderRadius: 16, backgroundColor: c.primarySoft, color: c.text, fontSize: 12, fontWeight: "700", paddingHorizontal: 10, paddingVertical: 5 },
    title: { fontSize: 28, fontWeight: "800", color: c.text, letterSpacing: -0.6 },
    muted: { fontSize: 14, lineHeight: 20, color: c.textMuted, flexShrink: 1 },
    card: { marginHorizontal: 16, padding: 13, gap: 9, borderRadius: 20, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface },
    codeCard: { backgroundColor: c.primarySoft },
    info: { flexDirection: "row", alignItems: "center", gap: 10 },
    infoIcon: { width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceMuted },
    infoCopy: { flex: 1, gap: 2 },
    infoLabel: { color: c.textMuted, fontSize: 12 },
    infoText: { color: c.text, fontSize: 14, fontWeight: "700", lineHeight: 19 },
    previewDirections: { alignSelf: "flex-start", minHeight: 44, flexDirection: "row", alignItems: "center", gap: 7, borderWidth: 1, borderColor: c.border, borderRadius: 12, backgroundColor: c.surfaceAlt, paddingHorizontal: 10, paddingVertical: 7, maxWidth: "100%" },
    previewDirectionsText: { color: c.text, fontSize: 13, fontWeight: "800", flexShrink: 1 },
    separator: { height: 1, backgroundColor: c.border },
    sectionTitle: { fontSize: 17, fontWeight: "800", color: c.text },
    description: { fontSize: 15, lineHeight: 22, color: c.text },
    footer: { width: "100%", maxWidth: 640, alignSelf: "center", borderTopWidth: 1, borderColor: c.border, backgroundColor: c.surface, paddingHorizontal: 16, paddingVertical: 10, gap: 7 },
    primary: { minHeight: 48, backgroundColor: c.action, padding: 10, borderRadius: 15, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
    primaryText: { color: c.onAction, fontSize: 16, fontWeight: "800", flexShrink: 1 },
    disabled: { opacity: 0.55 },
    confirmed: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 5 },
    confirmedText: { color: c.text, fontWeight: "700", fontSize: 13, flexShrink: 1 },
    footerStatus: { color: c.text, fontWeight: "700", textAlign: "center", paddingVertical: 9 },
    secondary: { minHeight: 44, flexDirection: "row", alignItems: "center", paddingHorizontal: 10 },
    chatCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 15, borderRadius: 19, backgroundColor: c.surface, borderColor: c.border, borderWidth: 1 },
    chatIcon: { width: 46, height: 46, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: "#214B32" },
    chatCopy: { flex: 1, gap: 4 }, chatTitle: { color: c.text, fontSize: 15, fontWeight: "800" }, chatSubtitle: { color: c.textMuted, fontSize: 12, lineHeight: 18 },
    secondaryText: { color: c.text, fontWeight: "700", flexShrink: 1 },
    danger: { color: c.danger, fontWeight: "700", lineHeight: 19, flexShrink: 1 },
    modalOverlay: { flex: 1, backgroundColor: c.overlay, justifyContent: "center", alignItems: "center", padding: 18 },
    modalCard: { width: "100%", maxWidth: 400, borderRadius: 22, padding: 17, gap: 12, backgroundColor: c.surface },
    empty: { flex: 1, justifyContent: "center", alignItems: "center", gap: 9, padding: 20 },
  });
}
