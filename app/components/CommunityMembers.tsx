import { useState } from "react";
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { mediaUrl, type CommunityMember } from "../services/friendZoneApi";
import { friendsZoneTheme as theme } from "../theme";
import { getProfileInitials } from "../utils/profile";

export function MemberAvatar({ member, size = 46 }: { member: CommunityMember; size?: number }) {
  const [failed, setFailed] = useState(false);
  return <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>{member.profilePhotoId && !failed
    ? <Image source={{ uri: mediaUrl(member.profilePhotoId) }} onError={() => setFailed(true)} style={{ width: size, height: size, borderRadius: size / 2 }} />
    : <Text style={styles.initials}>{getProfileInitials(member.name)}</Text>}</View>;
}

type Props = { visible: boolean; members: CommunityMember[]; ownerId: string; currentUserId?: string; onClose: () => void; onProfile: (member: CommunityMember) => void; onManage: (member: CommunityMember) => void };
export default function CommunityMembers({ visible, members, ownerId, currentUserId, onClose, onProfile, onManage }: Props) {
  const [search, setSearch] = useState("");
  const normalized = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().trim();
  const ordered = [...members].sort((a, b) => Number(b.userId === ownerId) - Number(a.userId === ownerId) || a.name.localeCompare(b.name, "pt-BR"));
  const filtered = ordered.filter(member => normalized(member.name).includes(normalized(search)));
  return <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
    <SafeAreaView style={styles.screen}><View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Voltar para comunidade" onPress={onClose} style={styles.back}><Ionicons name="arrow-back" size={24} color={theme.colors.text} /></Pressable>
      <View><Text accessibilityRole="header" style={styles.title}>Participantes</Text><Text style={styles.muted}>{members.length} {members.length === 1 ? "pessoa na comunidade" : "pessoas na comunidade"}</Text></View>
    </View><View style={styles.search}><Ionicons name="search" size={20} color={theme.colors.textMuted} /><TextInput accessibilityLabel="Buscar participantes" placeholder="Buscar pelo nome" value={search} onChangeText={setSearch} style={styles.input} /></View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.list}>
      {filtered.length === 0 ? <Text style={styles.empty}>{members.length ? "Nenhuma pessoa encontrada." : "Ainda não há participantes."}</Text> : filtered.map(member => <View style={styles.row} key={member.userId}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Ver perfil de ${member.name}`} onPress={() => onProfile(member)} style={styles.person}>
          <MemberAvatar member={member} /><View style={styles.copy}><Text style={styles.name}>{member.name}{member.userId === currentUserId ? " (você)" : ""}</Text><Text style={styles.muted}>{member.userId === ownerId ? "Dono da comunidade" : member.canCreateEvents ? "Pode criar encontros" : "Participante"}</Text></View><Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
        </Pressable>
        {currentUserId === ownerId && member.userId !== ownerId && <Pressable accessibilityRole="button" accessibilityLabel={`Gerenciar ${member.name}`} onPress={() => onManage(member)} style={styles.more}><Ionicons name="ellipsis-vertical" size={20} color={theme.colors.text} /></Pressable>}
      </View>)}
    </ScrollView></SafeAreaView>
  </Modal>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background }, header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 18, paddingVertical: 18, gap: 12 }, back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" }, title: { fontSize: 24, fontWeight: "800", color: theme.colors.text }, muted: { fontSize: 13, color: theme.colors.textMuted, marginTop: 3 },
  search: { marginHorizontal: 20, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface }, input: { flex: 1, minHeight: 48, color: theme.colors.text }, list: { paddingHorizontal: 20, paddingVertical: 16, paddingBottom: 36 }, row: { flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: theme.colors.border }, person: { flex: 1, minHeight: 76, flexDirection: "row", alignItems: "center", gap: 12 }, copy: { flex: 1 }, name: { color: theme.colors.text, fontWeight: "700", fontSize: 16 }, more: { width: 44, height: 48, justifyContent: "center", alignItems: "center" }, avatar: { backgroundColor: theme.colors.primarySoft, justifyContent: "center", alignItems: "center", overflow: "hidden" }, initials: { color: theme.colors.secondary, fontWeight: "800" }, empty: { color: theme.colors.textMuted, textAlign: "center", padding: 28 },
});
