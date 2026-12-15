import { useRef, useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { refreshCurrentUser, saveProfile } from "../data/authStore";
import { interestsCatalog } from "../data/interestsCatalog";
import { mediaUrl, uploadProfilePhoto, type UserProfile } from "../services/friendZoneApi";
import { friendsZoneTheme, useThemeSettings } from "../theme";
import { useReducedMotion } from "../../src/utils/useReducedMotion";

type Props = { user: UserProfile; onClose: () => void; onSaved: () => void };

export default function ProfileEditor({ user, onClose, onSaved }: Props) {
  useThemeSettings();
  const styles = createStyles();
  const reducedMotion = useReducedMotion();
  const [photo, setPhoto] = useState<{ uri: string; mimeType?: string | null } | null>(null);
  const [fullName, setFullName] = useState(user.fullName);
  const [city, setCity] = useState(user.city);
  const [bio, setBio] = useState(user.bio);
  const [interests, setInterests] = useState([...user.interests]);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saving = useRef(false);
  const options = Array.from(new Set([...interestsCatalog, ...user.interests]));
  const hasChanges = !!photo || fullName.trim() !== user.fullName || city.trim() !== user.city || bio.trim() !== user.bio ||
    interests.length !== user.interests.length || interests.some((interest) => !user.interests.includes(interest));

  async function handleSave() {
    if (saving.current || !hasChanges) return;
    if (!fullName.trim()) {
      setError("Informe seu nome para salvar o perfil.");
      return;
    }
    saving.current = true;
    setIsSaving(true);
    setError(null);
    try {
      if (photo) { await uploadProfilePhoto(photo.uri, photo.mimeType); await refreshCurrentUser(); setPhoto(null); }
      if (fullName.trim() !== user.fullName || city.trim() !== user.city || bio.trim() !== user.bio || interests.length !== user.interests.length || interests.some((interest) => !user.interests.includes(interest))) await saveProfile({ fullName: fullName.trim(), city: city.trim(), bio: bio.trim(), interests });
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível salvar. Tente novamente.");
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  }

  async function pickPhoto() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
      if (!result.canceled && result.assets[0]) {
        setPhoto({ uri: result.assets[0].uri, mimeType: result.assets[0].mimeType });
        setError(null);
      }
    } catch {
      setError("Não foi possível abrir suas fotos. Tente novamente.");
    }
  }

  function close() {
    if (!saving.current) onClose();
  }

  return (
    <Modal visible animationType={reducedMotion === false ? "slide" : "none"} presentationStyle="fullScreen" onRequestClose={close}>
      <SafeAreaView style={styles.screen}>
        <KeyboardAvoidingView style={styles.screen} behavior={Platform.select({ ios: "padding", android: "height" })}>
          <View style={styles.header}>
            <Pressable accessibilityRole="button" onPress={close} disabled={isSaving} style={styles.cancel}>
              <Text style={[styles.cancelText, isSaving && styles.disabled]}>Cancelar</Text>
            </Pressable>
            <Text accessibilityRole="header" style={styles.title}>Editar perfil</Text>
          </View>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
            <View style={styles.photoRow}>
              {photo || user.profilePhotoId ? <Image source={{ uri: photo?.uri || mediaUrl(user.profilePhotoId!) }} style={styles.profilePhoto} /> : <View style={[styles.profilePhoto, styles.photoPlaceholder]}><Ionicons name="person" size={28} color={friendsZoneTheme.colors.secondary} /></View>}
              <Pressable accessibilityRole="button" accessibilityLabel="Escolher foto de perfil" onPress={() => void pickPhoto()} disabled={isSaving} style={styles.photoAction}><Text style={styles.photoLink}>Escolher foto de perfil</Text><Text style={styles.hint}>JPEG ou PNG, até 3 MB</Text></Pressable>
            </View>
            <Text style={styles.intro}>Conte um pouco sobre você e o que gosta de fazer.</Text>
            <View style={styles.field}>
              <Text style={styles.label}>Nome *</Text>
              <TextInput accessibilityLabel="Nome" style={styles.input} value={fullName} onChangeText={setFullName} maxLength={120} editable={!isSaving} autoCapitalize="words" autoComplete="name" placeholder="Como você quer ser chamado?" placeholderTextColor={friendsZoneTheme.colors.textSoft} />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Cidade</Text>
              <TextInput accessibilityLabel="Cidade" style={styles.input} value={city} onChangeText={setCity} maxLength={80} editable={!isSaving} autoCapitalize="words" placeholder="Sua cidade" placeholderTextColor={friendsZoneTheme.colors.textSoft} />
            </View>
            <View style={styles.field}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Sobre você</Text>
                <Text style={styles.hint}>{bio.length}/400</Text>
              </View>
              <TextInput accessibilityLabel="Sobre você" style={[styles.input, styles.bio]} value={bio} onChangeText={setBio} maxLength={400} editable={!isSaving} multiline textAlignVertical="top" placeholder="O que você curte? Que encontros gostaria de encontrar?" placeholderTextColor={friendsZoneTheme.colors.textSoft} />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Seus interesses</Text>
              <Text style={styles.hint}>Toque para selecionar ou remover.</Text>
              <View style={styles.chips}>
                {options.map((interest) => {
                  const selected = interests.includes(interest);
                  return (
                    <Pressable key={interest} accessibilityRole="checkbox" accessibilityState={{ checked: selected, disabled: isSaving }} disabled={isSaving} onPress={() => setInterests((current) => selected ? current.filter((item) => item !== interest) : [...current, interest])} style={[styles.chip, selected && styles.selectedChip]}>
                      {selected && <Ionicons name="checkmark" size={16} color={friendsZoneTheme.colors.text} />}
                      <Text style={[styles.chipText, selected && styles.selectedText]}>{interest}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </ScrollView>
          <View style={styles.footer}>
            {error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
            <Pressable accessibilityRole="button" accessibilityLabel="Salvar alterações" accessibilityState={{ disabled: isSaving || !hasChanges, busy: isSaving }} disabled={isSaving || !hasChanges} onPress={() => void handleSave()} style={[styles.save, (isSaving || !hasChanges) && styles.disabled]}>
              {isSaving && <ActivityIndicator color={friendsZoneTheme.colors.onAction} />}
              <Text style={styles.saveText}>{isSaving ? "Salvando…" : "Salvar alterações"}</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

function createStyles() {
  return StyleSheet.create({
  screen: { flex: 1, backgroundColor: friendsZoneTheme.colors.background },
  header: { flexDirection: "row", alignItems: "center", gap: 16, paddingHorizontal: 20, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: friendsZoneTheme.colors.border },
  cancel: { minHeight: 48, justifyContent: "center" },
  cancelText: { color: friendsZoneTheme.colors.text, fontSize: 15, fontWeight: "600" },
  title: { color: friendsZoneTheme.colors.text, fontSize: 20, fontWeight: "700", flex: 1 },
  content: { width: "100%", maxWidth: 640, alignSelf: "center", padding: 18, paddingBottom: 24, gap: 18 },
  footer: { width: "100%", maxWidth: 640, alignSelf: "center", backgroundColor: friendsZoneTheme.colors.background, borderTopWidth: 1, borderTopColor: friendsZoneTheme.colors.border, paddingHorizontal: 18, paddingVertical: 10, gap: 8 },
  photoRow: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: friendsZoneTheme.colors.surfaceAlt, padding: 14, borderRadius: 20, borderWidth: 1, borderColor: friendsZoneTheme.colors.border },
  photoAction: { flex: 1, minHeight: 48, justifyContent: "center" },
  profilePhoto: { width: 72, height: 72, borderRadius: 36 },
  photoPlaceholder: { backgroundColor: friendsZoneTheme.colors.secondarySoft, alignItems: "center", justifyContent: "center" },
  photoLink: { fontWeight: "700", color: friendsZoneTheme.colors.text, fontSize: 14, marginBottom: 4 },
  intro: { color: friendsZoneTheme.colors.textMuted, lineHeight: 22 },
  field: { gap: 8 },
  label: { color: friendsZoneTheme.colors.text, fontWeight: "700", fontSize: 15 },
  labelRow: { flexDirection: "row", justifyContent: "space-between" },
  hint: { color: friendsZoneTheme.colors.textMuted, fontSize: 13 },
  input: { minHeight: 52, backgroundColor: friendsZoneTheme.colors.surface, borderWidth: 1, borderColor: friendsZoneTheme.colors.borderStrong, borderRadius: 14, padding: 14, color: friendsZoneTheme.colors.text, fontSize: 16 },
  bio: { minHeight: 130, lineHeight: 23 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 24, borderWidth: 1, borderColor: friendsZoneTheme.colors.border, backgroundColor: friendsZoneTheme.colors.surface },
  selectedChip: { backgroundColor: friendsZoneTheme.colors.secondarySoft, borderColor: friendsZoneTheme.colors.borderStrong },
  chipText: { color: friendsZoneTheme.colors.text, fontSize: 14 },
  selectedText: { color: friendsZoneTheme.colors.text, fontWeight: "700" },
  error: { color: friendsZoneTheme.colors.danger, lineHeight: 22 },
  save: { minHeight: 52, borderRadius: 14, backgroundColor: friendsZoneTheme.colors.action, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, padding: 14 },
  saveText: { color: friendsZoneTheme.colors.onAction, fontSize: 16, fontWeight: "700" },
  disabled: { opacity: 0.5 },
});
}
