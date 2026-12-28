import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Animated, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { logout, useAuthSession } from "../data/authStore";
import { fetchMyEvents, linkGoogle, mediaUrl } from "../services/friendZoneApi";
import { obtainGoogleIdToken } from "../services/googleSignIn";
import { friendsZoneTheme, useThemeSettings } from "../theme";
import ProfileEditor from "../components/ProfileEditor";
import ProfileExtras from "../components/ProfileExtras";
import PersonalRating from "../components/PersonalRating";
import ScalePressable from "../components/ScalePressable";
import { useEntranceAnimation } from "../hooks/useEntranceAnimation";
import { calculateProfileStats, getProfileInitials, type ProfileStats } from "../utils/profile";

type Icon = keyof typeof Ionicons.glyphMap;

export default function Perfil() {
  const { currentThemeName } = useThemeSettings();
  const styles = createStyles();
  const colors = friendsZoneTheme.colors;
  const motion = useEntranceAnimation({ duration: 340, distance: 10, scaleFrom: 1 });
  const session = useAuthSession();
  const insets = useSafeAreaInsets();
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [statsError, setStatsError] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleMessage, setGoogleMessage] = useState("");
  const requestId = useRef(0);
  const user = session.user;
  const interests = Array.from(new Set(user?.interests ?? []));
  const hasEvents = !!stats && (stats.createdCount > 0 || stats.joinedCount > 0);
  const coverColor = { friends: "#16351E", midnight: "#203051", sunset: "#492844" }[currentThemeName];

  const loadStats = useCallback(async () => {
    const id = ++requestId.current;
    setIsLoading(true);
    setStatsError(false);
    try {
      const response = await fetchMyEvents();
      if (id === requestId.current) setStats(calculateProfileStats(response));
    } catch {
      if (id === requestId.current) setStatsError(true);
    } finally {
      if (id === requestId.current) setIsLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    setStats(null);
    void loadStats();
    return () => { requestId.current += 1; };
  }, [loadStats]));

  function openEditor() {
    setSaved(false);
    setEditing(true);
  }

  async function connectGoogle() {
    if (googleBusy) return;
    setGoogleBusy(true); setGoogleMessage("");
    try { const token = await obtainGoogleIdToken(); if (token) { await linkGoogle(token); setGoogleMessage("Conta Google conectada com sucesso."); } }
    catch (error) { setGoogleMessage(error instanceof Error ? error.message : "Não foi possível conectar o Google."); }
    finally { setGoogleBusy(false); }
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <ScrollView>
        <Animated.View style={[styles.content, { paddingBottom: 100 + insets.bottom }, motion]}>
          <View style={styles.heading}>
            <Text accessibilityRole="header" style={styles.pageTitle}>Meu perfil</Text>
            <Text style={styles.muted}>Seu espaço no FriendsZone</Text>
            <Pressable accessibilityRole="button" onPress={() => router.push("/tabs/menu")} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 10 }}>
              <Ionicons name="settings-outline" size={20} color={colors.secondary} />
              <Text style={styles.link}>Menu e configurações</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Abrir notificações" onPress={() => router.push("../avisos")} style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 }}>
              <Ionicons name="notifications-outline" size={20} color={colors.secondary} />
              <Text style={styles.link}>Notificações</Text>
            </Pressable>
          </View>
          <View style={styles.hero}>
            <View style={[styles.cover, { backgroundColor: coverColor }]}>
              <View pointerEvents="none" style={styles.orbit} />
              <View pointerEvents="none" style={[styles.orbit, styles.orbitInner]} />
              <View style={styles.coverMark}>
                <Ionicons name="people-outline" size={16} color={colors.action} />
                <Text style={styles.coverText}>FRIENDSZONE</Text>
              </View>
            </View>
            <View style={styles.heroBody}>
              <Avatar key={user?.profilePhotoId ?? "initials"} photoId={user?.profilePhotoId} name={user?.fullName ?? ""} />
              <Text style={styles.name}>{user?.fullName ?? "Seu perfil"}</Text>
              <PersonalRating rating={user?.personalRating} />
              {user?.city ? <View style={styles.inline}>
                <Ionicons name="location-outline" size={16} color={colors.textMuted} />
                <Text style={styles.muted}>{user.city}</Text>
              </View> : <Pressable accessibilityRole="button" onPress={openEditor} style={styles.cityAction}>
                <Ionicons name="location-outline" size={16} color={colors.text} />
                <Text style={styles.link}>Adicionar cidade</Text>
              </Pressable>}
              <ScalePressable accessibilityRole="button" onPress={openEditor} style={styles.editButton}>
                <Ionicons name="create-outline" size={19} color={colors.onAction} />
                <Text style={styles.editText}>Editar perfil</Text>
              </ScalePressable>
            </View>
          </View>
          {saved && <View accessibilityLiveRegion="polite" style={styles.success}>
            <Ionicons name="checkmark-circle" size={20} color={colors.text} />
            <Text style={styles.feedbackText}>Alterações salvas no perfil.</Text>
          </View>}
          <View style={styles.card}>
            <SectionHeading icon="chatbubble-ellipses-outline" label="Sobre mim" />
            {user?.bio ? <Text style={styles.bio}>{user.bio}</Text> : <>
              <Text style={styles.muted}>Uma frase sobre você já ajuda a puxar conversa.</Text>
              <Pressable accessibilityRole="button" style={styles.textAction} onPress={openEditor}>
                <Ionicons name="add-circle-outline" size={18} color={colors.text} />
                <Text style={styles.link}>Adicionar bio</Text>
              </Pressable>
            </>}
            <View style={styles.divider} />
            <SectionHeading icon="sparkles-outline" label="Meus interesses" />
            {interests.length > 0 ? <View style={styles.chips}>
              {interests.map((interest) => <View key={interest} style={styles.chip}><Text style={styles.chipText}>{interest}</Text></View>)}
            </View> : <>
              <Text style={styles.muted}>O que você curte fazer com a galera?</Text>
              <Pressable accessibilityRole="button" style={styles.textAction} onPress={openEditor}>
                <Ionicons name="add-circle-outline" size={18} color={colors.text} />
                <Text style={styles.link}>Escolher interesses</Text>
              </Pressable>
            </>}
          </View>
          {user && <ProfileExtras userId={user.id} />}
          <View style={styles.card}><SectionHeading icon="logo-google" label="Conta Google" /><Text style={styles.muted}>Conecte uma conta Google com o mesmo e-mail para entrar mais rápido.</Text><Pressable accessibilityRole="button" disabled={googleBusy} onPress={() => void connectGoogle()} style={styles.textAction}><Ionicons name="link-outline" size={18} color={colors.secondary} /><Text style={styles.link}>{googleBusy ? "Conectando..." : "Conectar Google"}</Text></Pressable>{!!googleMessage && <Text accessibilityLiveRegion="polite" style={styles.muted}>{googleMessage}</Text>}</View>
          <View style={styles.card}>
            <SectionHeading icon="calendar-outline" label="Minha atividade" />
            {isLoading ? <View style={styles.inline} accessibilityLiveRegion="polite">
              <ActivityIndicator color={colors.primary} /><Text style={styles.muted}>Atualizando seus encontros…</Text>
            </View> : statsError ? <>
              <Text accessibilityRole="alert" style={styles.muted}>Não foi possível carregar seus encontros.</Text>
              <Pressable accessibilityRole="button" onPress={() => void loadStats()} style={styles.textAction}>
                <Ionicons name="refresh-outline" size={18} color={colors.text} /><Text style={styles.link}>Tentar novamente</Text>
              </Pressable>
            </> : stats && (hasEvents ? <>
              <View style={styles.statsGrid}>
                <Stat value={stats.upcomingCount} label="Na agenda" icon="calendar-outline" />
                <Stat value={stats.historyCount} label="No histórico" icon="time-outline" />
                <Stat value={stats.createdCount} label="Organizados" icon="flag-outline" />
                <Stat value={stats.joinedCount} label="Inscrições" icon="people-outline" />
              </View>
              <Pressable accessibilityRole="button" onPress={() => router.push("/tabs/locais")} style={styles.textAction}>
                <Text style={styles.link}>Ver meus encontros</Text><Ionicons name="arrow-forward" size={17} color={colors.text} />
              </Pressable>
            </> : <>
              <Text style={styles.muted}>Acompanhe aqui os encontros que você organiza ou dos quais participa.</Text>
              <Pressable accessibilityRole="button" onPress={() => router.push("/tabs/buscar")} style={styles.textAction}>
                <Text style={styles.link}>Explorar o mapa</Text><Ionicons name="arrow-forward" size={17} color={colors.text} />
              </Pressable>
            </>)}
          </View>
          <View style={styles.card}>
            <SectionHeading icon="lock-closed-outline" label="Minha conta" />
            <View style={styles.account}>
              <Text style={styles.caption}>E-mail da conta</Text>
              <Text style={styles.bio} selectable>{user?.email}</Text>
            </View>
            <View style={styles.divider} />
            <Pressable accessibilityRole="button" onPress={logout} style={styles.textAction}>
              <Ionicons name="log-out-outline" size={20} color={colors.danger} /><Text style={styles.logoutText}>Sair da conta</Text>
            </Pressable>
          </View>
        </Animated.View>
      </ScrollView>
      {editing && user && <ProfileEditor user={user} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); setSaved(true); }} />}
    </SafeAreaView>
  );
}

function Avatar({ photoId, name }: { photoId?: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  const styles = createStyles();
  return <View style={styles.avatarFrame}>
    <View style={styles.avatar}>
      {photoId && !failed
        ? <Image accessible accessibilityLabel={`Foto de perfil de ${name}`} source={{ uri: mediaUrl(photoId) }} onError={() => setFailed(true)} style={styles.avatarImage} />
        : <Text accessible={false} style={styles.initials}>{getProfileInitials(name)}</Text>}
    </View>
  </View>;
}

function SectionHeading({ icon, label }: { icon: Icon; label: string }) {
  const styles = createStyles();
  return <View style={styles.inline}>
    <View style={styles.sectionIcon}><Ionicons name={icon} size={17} color={friendsZoneTheme.colors.text} /></View>
    <Text accessibilityRole="header" style={styles.sectionTitle}>{label}</Text>
  </View>;
}

function Stat({ value, label, icon }: { value: number; label: string; icon: Icon }) {
  const styles = createStyles();
  return <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
    <Ionicons name={icon} size={17} color={friendsZoneTheme.colors.textMuted} />
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.caption}>{label}</Text>
  </View>;
}

function createStyles() {
  const c = friendsZoneTheme.colors;
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    content: { width: "100%", maxWidth: 640, alignSelf: "center", paddingHorizontal: 18, paddingTop: 14, gap: 14 },
    heading: { gap: 3, marginBottom: 2 },
    pageTitle: { fontSize: 29, fontWeight: "800", letterSpacing: -0.8, color: c.text },
    hero: { borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, borderRadius: 26, overflow: "hidden" },
    cover: { minHeight: 104, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 42, overflow: "hidden" },
    orbit: { position: "absolute", width: 210, height: 210, borderRadius: 105, borderWidth: 1, borderColor: "rgba(255,255,255,0.24)", right: -45, top: -88 },
    orbitInner: { right: -18, top: -68, backgroundColor: "rgba(255,255,255,0.06)" },
    coverMark: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 7, paddingVertical: 6, paddingHorizontal: 9, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.10)" },
    coverText: { color: "#FFFFFF", fontWeight: "800", fontSize: 10, letterSpacing: 1.3 },
    heroBody: { marginTop: -36, paddingHorizontal: 18, paddingBottom: 16, gap: 6 },
    avatarFrame: { width: 82, height: 82, padding: 4, borderRadius: 41, backgroundColor: c.surface },
    avatar: { flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 37, backgroundColor: c.primarySoft, overflow: "hidden" },
    avatarImage: { width: "100%", height: "100%" },
    initials: { color: c.primary, fontSize: 25, fontWeight: "800" },
    name: { fontSize: 24, letterSpacing: -0.4, fontWeight: "800", color: c.text },
    inline: { flexDirection: "row", alignItems: "center", gap: 9 },
    editButton: { minHeight: 48, justifyContent: "center", alignItems: "center", flexDirection: "row", gap: 8, marginTop: 8, padding: 10, borderRadius: 15, backgroundColor: c.action },
    editText: { color: c.onAction, fontSize: 15, fontWeight: "800", flexShrink: 1 },
    success: { borderRadius: 16, backgroundColor: c.secondarySoft, padding: 13, alignItems: "center", flexDirection: "row", gap: 9 },
    feedbackText: { color: c.text, flex: 1, lineHeight: 20 },
    card: { borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, borderRadius: 22, padding: 15, gap: 11 },
    sectionIcon: { width: 34, height: 34, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceMuted },
    sectionTitle: { flexShrink: 1, color: c.text, fontSize: 17, fontWeight: "800" },
    muted: { flexShrink: 1, color: c.textMuted, fontSize: 14, lineHeight: 20 },
    bio: { color: c.text, fontSize: 15, lineHeight: 22 },
    caption: { color: c.textMuted, fontSize: 12, lineHeight: 17 },
    divider: { height: 1, backgroundColor: c.border, marginVertical: 2 },
    textAction: { alignSelf: "flex-start", minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, marginTop: -4 },
    cityAction: { alignSelf: "flex-start", minHeight: 44, flexDirection: "row", alignItems: "center", gap: 7 },
    link: { color: c.text, fontWeight: "700", flexShrink: 1, fontSize: 14 },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
    chip: { maxWidth: "100%", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 22, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceAlt },
    chipText: { color: c.text, fontSize: 13, lineHeight: 18, fontWeight: "600" },
    statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    stat: { width: "48%", flexGrow: 1, borderRadius: 14, backgroundColor: c.surfaceAlt, padding: 11, gap: 4 },
    statValue: { color: c.text, fontSize: 21, fontWeight: "800" },
    account: { gap: 3 },
    logoutText: { color: c.danger, fontWeight: "700", fontSize: 14, flexShrink: 1 },
  });
}
