import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { eventImageSource, fetchProfileExtras, mediaUrl, openFriendChat, type FriendEntry, type ProfileExtras } from "../services/friendZoneApi";
import { router } from "expo-router";
import { friendsZoneTheme as theme } from "../theme";
import SafetyReportButton from "./SafetyReportButton";

export default function FriendProfile({ friend, onClose }: { friend: FriendEntry; onClose: () => void }) {
  const [data, setData] = useState<ProfileExtras | null>(null); const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => { let active = true; setData(null); setError(""); fetchProfileExtras(friend.userId).then(value => { if (active) setData(value); }).catch(() => { if (active) setError("Não foi possível carregar o perfil. Confira sua conexão."); }); return () => { active = false; }; }, [friend.userId, retry]);
  return <Modal visible animationType="slide" onRequestClose={onClose}><ScrollView contentContainerStyle={styles.content}>
    <Pressable accessibilityRole="button" accessibilityLabel="Voltar para Friends" style={styles.touch} onPress={onClose}><Text style={styles.link}>‹ Voltar</Text></Pressable><Text accessibilityRole="header" style={styles.title}>{friend.name}</Text><Text style={styles.muted}>Seu Friend</Text>
    <Pressable accessibilityRole="button" style={styles.touch} onPress={() => void openFriendChat(friend.userId).then(chat => { onClose(); router.push({ pathname: "/conversa", params: { id: chat.id, title: friend.name } }); }).catch(() => Alert.alert("Não foi possível abrir a conversa", "Confira sua conexão e tente novamente."))}><Text style={styles.link}>Conversar com {friend.name} ›</Text></Pressable>
    {!!error && <><Text accessibilityRole="alert" style={styles.muted}>{error}</Text><Pressable accessibilityRole="button" style={styles.touch} onPress={() => setRetry(value => value + 1)}><Text style={styles.link}>Tentar novamente</Text></Pressable></>}
    {!data && !error && <View accessibilityLiveRegion="polite" style={styles.loading}><ActivityIndicator color={theme.colors.secondary} /><Text style={styles.muted}>Carregando perfil...</Text></View>}
    {data && <><Text style={styles.subtitle}>Fotos</Text><View style={styles.gallery}>{data.photos.length ? data.photos.map(id => <Image key={id} accessibilityLabel={`Foto de ${friend.name}`} source={eventImageSource(mediaUrl(id))} style={styles.photo} />) : <Text style={styles.muted}>Ainda não há fotos adicionais.</Text>}</View><Text style={styles.subtitle}>Instagram</Text>{data.instagram ? <Pressable accessibilityRole="link" style={styles.touch} onPress={() => void Linking.openURL(`https://www.instagram.com/${encodeURIComponent(data.instagram)}/`).catch(() => Alert.alert("Não foi possível abrir", "Tente novamente mais tarde."))}><Text style={styles.link}>@{data.instagram}</Text></Pressable> : <Text style={styles.muted}>Não compartilhado.</Text>}</>}
    <SafetyReportButton targetType="user" targetId={friend.userId} label="Denunciar perfil" />
  </ScrollView></Modal>;
}
const styles = StyleSheet.create({ content: { flexGrow: 1, backgroundColor: theme.colors.background, padding: 24, paddingTop: 56, gap: 14 }, title: { fontSize: 28, fontWeight: "800", color: theme.colors.text }, subtitle: { fontSize: 18, fontWeight: "800", color: theme.colors.text, marginTop: 14 }, muted: { color: theme.colors.textMuted }, link: { color: theme.colors.secondary, fontWeight: "700", fontSize: 16 }, loading: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 }, touch: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }, gallery: { flexDirection: "row", flexWrap: "wrap", gap: 10 }, photo: { width: 100, height: 120, borderRadius: 16 } });
