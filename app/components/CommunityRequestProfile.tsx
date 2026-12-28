import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { getCommunityMemberProfile, getCommunityRequestProfile, mediaUrl, type CommunityRequestProfile as Profile, type ParticipationRequest } from "../services/friendZoneApi";
import { friendsZoneTheme as theme } from "../theme";
import SafetyReportButton from "./SafetyReportButton";
import { blockFriend } from "../services/friendZoneApi";
import { useAuthSession } from "../data/authStore";

export default function CommunityRequestProfile({ communityId, request, onClose, member = false, onOpenFriend }: { communityId: string; request: Pick<ParticipationRequest, "userId"> & Partial<ParticipationRequest>; onClose: () => void; member?: boolean; onOpenFriend?: () => void }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const session = useAuthSession();
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [photoFailed, setPhotoFailed] = useState(false);
  useEffect(() => {
    let active = true;
    setProfile(null); setError(false); setPhotoFailed(false);
    (member ? getCommunityMemberProfile(communityId, request.userId) : getCommunityRequestProfile(communityId, request.userId)).then(data => { if (active) setProfile(data); }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [communityId, request.userId, retry, member]);

  return <Modal visible animationType="slide" onRequestClose={onClose}>
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" accessibilityLabel={member ? "Voltar para participantes" : "Voltar para solicitações"} onPress={onClose} style={styles.back}><Ionicons name="arrow-back" size={20} color={theme.colors.text} /><Text style={styles.backText}>{member ? "Participantes" : "Solicitações"}</Text></Pressable>
        <Text style={styles.eyebrow}>PERFIL DA PESSOA</Text>
        {error ? <View accessibilityRole="alert" style={styles.card}><Text style={styles.text}>{member ? "Não foi possível carregar o perfil. Ele pode estar indisponível ou houve uma falha de conexão." : "Não foi possível carregar o perfil. A solicitação pode ter sido respondida ou a conexão estar indisponível."}</Text><Pressable accessibilityRole="button" accessibilityLabel="Tentar carregar perfil novamente" onPress={() => setRetry(value => value + 1)} style={styles.retry}><Text style={styles.backText}>Tentar novamente</Text></Pressable></View> : !profile ? <View accessibilityLiveRegion="polite" style={styles.loading}><ActivityIndicator color={theme.colors.secondary} /><Text style={styles.muted}>Carregando perfil...</Text></View> : <>
          <View style={styles.hero}>
            {profile.profilePhotoId && !photoFailed ? <Image accessibilityLabel={`Foto de perfil de ${profile.name}`} source={{ uri: mediaUrl(profile.profilePhotoId) }} onError={() => setPhotoFailed(true)} style={styles.avatar} /> : <View style={[styles.avatar, styles.avatarFallback]}><Ionicons name="person" size={38} color={theme.colors.secondary} /></View>}
            <Text accessibilityRole="header" style={styles.name}>{profile.name}</Text>
            {!!profile.city && <View style={styles.location}><Ionicons name="location-outline" size={17} color={theme.colors.textMuted} /><Text style={styles.muted}>{profile.city}</Text></View>}
          </View>
          <View style={styles.card}><Text style={styles.section}>Sobre</Text><Text style={styles.text}>{profile.bio?.trim() || "Esta pessoa ainda não adicionou uma apresentação."}</Text></View>
          <View style={styles.card}><Text style={styles.section}>Interesses</Text>{profile.interests?.length ? <View style={styles.interests}>{profile.interests.map(interest => <View key={interest} style={styles.pill}><Text style={styles.pillText}>{interest}</Text></View>)}</View> : <Text style={styles.muted}>Nenhum interesse informado ainda.</Text>}</View>
          {session.user?.id !== profile.userId && <><SafetyReportButton targetType="user" targetId={profile.userId} label="Denunciar perfil" />
          <Pressable accessibilityRole="button" onPress={() => Alert.alert("Bloquear pessoa?", "Ela não poderá conversar com você como Friend.", [{ text: "Cancelar", style: "cancel" }, { text: "Bloquear", style: "destructive", onPress: () => void blockFriend(profile.userId).then(onClose).catch(() => Alert.alert("Não foi possível bloquear", "Tente novamente.")) }])} style={styles.retry}><Text style={styles.backText}>Bloquear pessoa</Text></Pressable></>}
          {onOpenFriend && <Pressable accessibilityRole="button" accessibilityLabel="Ver perfil completo e conversar" onPress={onOpenFriend} style={styles.friendButton}><Text style={styles.backText}>Ver perfil completo e conversar</Text></Pressable>}
        </>}
      </ScrollView>
    </SafeAreaView>
  </Modal>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background }, content: { padding: 22, gap: 16, paddingBottom: 40 },
  back: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start" }, backText: { color: theme.colors.secondary, fontSize: 16, fontWeight: "700" },
  eyebrow: { color: theme.colors.secondary, fontSize: 12, fontWeight: "800", letterSpacing: 1 },
  hero: { alignItems: "center", gap: 9, paddingVertical: 20 }, avatar: { width: 104, height: 104, borderRadius: 52 }, avatarFallback: { backgroundColor: theme.colors.primarySoft, alignItems: "center", justifyContent: "center" },
  name: { color: theme.colors.text, fontSize: 26, fontWeight: "800", textAlign: "center" }, location: { flexDirection: "row", alignItems: "center", gap: 4 },
  card: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 20, padding: 18, gap: 10 }, section: { color: theme.colors.text, fontSize: 18, fontWeight: "800" }, text: { color: theme.colors.text, fontSize: 15, lineHeight: 22 }, muted: { color: theme.colors.textMuted, fontSize: 14, lineHeight: 21 },
  interests: { flexDirection: "row", flexWrap: "wrap", gap: 8 }, pill: { backgroundColor: theme.colors.primarySoft, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20 }, pillText: { color: theme.colors.secondary, fontWeight: "700" },
  loading: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 24 }, retry: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }, friendButton: { minHeight: 48, padding: 14, alignItems: "center", backgroundColor: theme.colors.primarySoft, borderRadius: 16 },
});
