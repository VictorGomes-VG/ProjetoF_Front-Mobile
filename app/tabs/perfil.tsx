import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { logout, useAuthSession } from "../data/authStore";
import { fetchMyEvents, getAdminCapabilities, mediaUrl } from "../services/friendZoneApi";
import { friendsZoneTheme, useThemeSettings } from "../theme";
import ProfileEditor from "../components/ProfileEditor";
import AdminInvites from "../components/AdminInvites";
import { calculateProfileStats, getProfileInitials, type ProfileStats } from "../utils/profile";

export default function Perfil() {
  useThemeSettings();
  const styles = createStyles();
  const session = useAuthSession();
  const insets = useSafeAreaInsets();
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [statsError, setStatsError] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [canInvite, setCanInvite] = useState(false);
  const requestId = useRef(0);
  const user = session.user;
  useEffect(() => setPhotoFailed(false), [user?.profilePhotoId]);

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
    let active = true;
    setCanInvite(false);
    if (session.user?.id) void getAdminCapabilities().then((result) => { if (active) setCanInvite(result.canInvite); }).catch(() => { if (active) setCanInvite(false); });
    setStats(null);
    void loadStats();
    return () => { active = false; requestId.current += 1; };
  }, [loadStats, session.user?.id]));

  function openEditor() {
    setSaved(false);
    setEditing(true);
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 100 + insets.bottom }]}>
        <View style={styles.pageHeading}>
          <Text style={styles.eyebrow}>SEU ESPAÇO NO FRIENDSZONE</Text>
          <Text style={styles.pageTitle}>Meu perfil</Text>
        </View>
        <View style={styles.heroCard}>
          <View style={styles.identityRow}>
            <View style={styles.avatar} accessibilityLabel={`Iniciais de ${user?.fullName ?? "seu perfil"}`}>
              {user?.profilePhotoId && !photoFailed ? <Image source={{ uri: mediaUrl(user.profilePhotoId) }} onError={() => setPhotoFailed(true)} style={styles.avatarImage} /> : <Text style={styles.initials}>{getProfileInitials(user?.fullName ?? "")}</Text>}
            </View>
            <View style={styles.identity}>
              <Text style={styles.name}>{user?.fullName ?? "Seu perfil"}</Text>
              <View style={styles.locationRow}>
                <Ionicons name="location-outline" size={16} color={friendsZoneTheme.colors.textMuted} />
                <Text style={styles.locationText}>{user?.city || "Adicione sua cidade"}</Text>
              </View>
            </View>
          </View>
          <Pressable accessibilityRole="button" onPress={openEditor} style={styles.editButton}>
            <Ionicons name="create-outline" size={19} color={friendsZoneTheme.colors.onAction} />
            <Text style={styles.editButtonText}>Editar perfil</Text>
          </Pressable>
        </View>
        {saved && <View style={styles.success} accessibilityLiveRegion="polite"><Ionicons name="checkmark-circle-outline" size={20} color={friendsZoneTheme.colors.secondary} /><Text style={styles.successText}>Perfil atualizado com sucesso.</Text></View>}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Sobre você</Text>
          {user?.bio ? <Text style={styles.bioText}>{user.bio}</Text> : <>
            <Text style={styles.mutedText}>Conte o que você gosta de fazer e quem gostaria de conhecer.</Text>
            <Pressable accessibilityRole="button" onPress={openEditor} style={styles.textAction}><Text style={styles.linkText}>Adicionar bio</Text><Ionicons name="arrow-forward" size={17} color={friendsZoneTheme.colors.secondary} /></Pressable>
          </>}
        </View>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Seus interesses</Text>
          {user?.interests.length ? <View style={styles.interestsWrap}>
            {Array.from(new Set(user.interests)).map((interest) => <View key={interest} style={styles.interestChip}><Text style={styles.interestChipText}>{interest}</Text></View>)}
          </View> : <>
            <Text style={styles.mutedText}>Mostre quais atividades combinam com você.</Text>
            <Pressable accessibilityRole="button" onPress={openEditor} style={styles.textAction}><Text style={styles.linkText}>Escolher interesses</Text><Ionicons name="arrow-forward" size={17} color={friendsZoneTheme.colors.secondary} /></Pressable>
          </>}
        </View>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Sua jornada</Text>
          {isLoading ? <View style={styles.feedbackRow} accessibilityLiveRegion="polite"><ActivityIndicator color={friendsZoneTheme.colors.secondary} /><Text style={styles.mutedText}>Atualizando seus encontros…</Text></View> : statsError ? <View style={styles.errorBlock}>
            <Text accessibilityRole="alert" style={styles.mutedText}>Não foi possível carregar seus encontros.</Text>
            <Pressable accessibilityRole="button" onPress={() => void loadStats()} style={styles.textAction}><Ionicons name="refresh-outline" size={18} color={friendsZoneTheme.colors.secondary} /><Text style={styles.linkText}>Tentar novamente</Text></Pressable>
          </View> : stats && <>
            <View style={styles.statsGrid}>
              <Stat value={stats.createdCount} label="Organizados" icon="flag-outline" />
              <Stat value={stats.joinedCount} label="Inscrições" icon="people-outline" />
              <Stat value={stats.upcomingCount} label="Na agenda" icon="calendar-outline" />
              <Stat value={stats.historyCount} label="No histórico" icon="time-outline" />
            </View>
            <View style={styles.ratingRow}>
              <Ionicons name="star-outline" size={22} color={friendsZoneTheme.colors.secondary} />
              <View style={styles.ratingCopy}>
                <Text style={styles.ratingTitle}>Avaliação dos seus encontros</Text>
                <Text style={styles.ratingHint}>{stats.totalRatings ? `${stats.totalRatings} ${stats.totalRatings === 1 ? "avaliação recebida" : "avaliações recebidas"}` : "Seus encontros ainda não receberam avaliações."}</Text>
              </View>
              {stats.totalRatings > 0 && <Text style={styles.ratingValue}>{stats.averageRating.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</Text>}
            </View>
            {stats.createdCount === 0 && stats.joinedCount === 0 && <Text style={styles.mutedText}>Sua jornada começa no primeiro encontro. Explore o mapa para encontrar uma atividade.</Text>}
            <Pressable accessibilityRole="button" onPress={() => router.push(stats.createdCount === 0 && stats.joinedCount === 0 ? "/tabs/buscar" : "/tabs/locais")} style={styles.textAction}><Text style={styles.linkText}>{stats.createdCount === 0 && stats.joinedCount === 0 ? "Explorar encontros" : "Ver meus encontros"}</Text><Ionicons name="arrow-forward" size={17} color={friendsZoneTheme.colors.secondary} /></Pressable>
          </>}
        </View>
        {canInvite && <AdminInvites />}
        <View style={styles.accountSection}>
          <Text style={styles.accountLabel}>E-mail da conta</Text>
          <Text style={styles.accountEmail} selectable>{user?.email}</Text>
          <Pressable accessibilityRole="button" onPress={logout} style={styles.logoutButton}><Ionicons name="log-out-outline" size={20} color={friendsZoneTheme.colors.danger} /><Text style={styles.logoutText}>Sair da conta</Text></Pressable>
        </View>
      </ScrollView>
      {editing && user && <ProfileEditor user={user} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); setSaved(true); }} />}
    </SafeAreaView>
  );
}

function Stat({ value, label, icon }: { value: number; label: string; icon: keyof typeof Ionicons.glyphMap }) {
  const styles = createStyles();
  return <View style={styles.statItem}><Ionicons name={icon} size={19} color={friendsZoneTheme.colors.secondary} /><Text style={styles.statValue}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>;
}

function createStyles() {
  return StyleSheet.create({
  container: { flex: 1, backgroundColor: friendsZoneTheme.colors.background },
  content: { padding: 20, gap: 16 },
  pageHeading: { gap: 6, marginBottom: 4 },
  eyebrow: { fontSize: 10, letterSpacing: 1.2, fontWeight: "700", color: friendsZoneTheme.colors.textMuted },
  pageTitle: { fontSize: 28, fontWeight: "800", color: friendsZoneTheme.colors.text },
  heroCard: { backgroundColor: friendsZoneTheme.colors.surface, padding: 20, borderRadius: 22, borderWidth: 1, borderColor: friendsZoneTheme.colors.border, gap: 20 },
  identityRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  avatar: { width: 76, height: 76, borderRadius: 38, alignItems: "center", justifyContent: "center", backgroundColor: friendsZoneTheme.colors.primarySoft },
  avatarImage: { width: 76, height: 76, borderRadius: 38 },
  initials: { fontSize: 25, fontWeight: "800", color: friendsZoneTheme.colors.primary },
  identity: { flex: 1, gap: 8 },
  name: { fontSize: 22, fontWeight: "700", color: friendsZoneTheme.colors.text },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  locationText: { flex: 1, color: friendsZoneTheme.colors.textMuted, fontSize: 14 },
  editButton: { minHeight: 48, borderRadius: 14, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", padding: 12, backgroundColor: friendsZoneTheme.colors.action },
  editButtonText: { color: friendsZoneTheme.colors.onAction, fontSize: 15, fontWeight: "700" },
  success: { flexDirection: "row", gap: 8, alignItems: "center", padding: 12, borderRadius: 14, backgroundColor: friendsZoneTheme.colors.secondarySoft },
  successText: { flex: 1, color: friendsZoneTheme.colors.secondary, lineHeight: 20 },
  card: { backgroundColor: friendsZoneTheme.colors.surface, borderRadius: 18, padding: 18, gap: 12, borderWidth: 1, borderColor: friendsZoneTheme.colors.border },
  cardTitle: { fontSize: 17, fontWeight: "700", color: friendsZoneTheme.colors.text },
  bioText: { color: friendsZoneTheme.colors.text, lineHeight: 23, fontSize: 15 },
  mutedText: { color: friendsZoneTheme.colors.textMuted, lineHeight: 21, flexShrink: 1 },
  textAction: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start" },
  linkText: { color: friendsZoneTheme.colors.secondary, fontWeight: "700", fontSize: 14, flexShrink: 1 },
  interestsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  interestChip: { borderRadius: 24, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: friendsZoneTheme.colors.secondarySoft },
  interestChipText: { color: friendsZoneTheme.colors.secondary, fontWeight: "600", fontSize: 13 },
  feedbackRow: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 64 },
  errorBlock: { gap: 4 },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  statItem: { width: "48%", flexGrow: 1, backgroundColor: friendsZoneTheme.colors.surfaceAlt, borderRadius: 14, padding: 14, gap: 6 },
  statValue: { fontSize: 24, fontWeight: "800", color: friendsZoneTheme.colors.text },
  statLabel: { color: friendsZoneTheme.colors.textMuted, fontSize: 13 },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 16, borderTopWidth: 1, borderTopColor: friendsZoneTheme.colors.border },
  ratingCopy: { flex: 1, gap: 5 },
  ratingTitle: { color: friendsZoneTheme.colors.text, fontSize: 14, fontWeight: "600" },
  ratingHint: { color: friendsZoneTheme.colors.textMuted, fontSize: 12, lineHeight: 18 },
  ratingValue: { fontSize: 22, fontWeight: "800", color: friendsZoneTheme.colors.secondary },
  accountSection: { paddingHorizontal: 4, paddingTop: 4, gap: 6 },
  accountLabel: { color: friendsZoneTheme.colors.textMuted, fontSize: 12 },
  accountEmail: { color: friendsZoneTheme.colors.text, fontSize: 14 },
  logoutButton: { minHeight: 48, flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 8, marginTop: 8 },
  logoutText: { color: friendsZoneTheme.colors.danger, fontWeight: "600", fontSize: 14 },
});
}
