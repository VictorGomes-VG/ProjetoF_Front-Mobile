import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { setLegacyAttendanceWord } from "../services/friendZoneApi";
import { friendsZoneTheme as theme } from "../theme";

export default function LegacyAttendanceWord({ eventId, onSaved }: { eventId: string; onSaved: () => void }) {
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!/^[\p{L}\p{M}\p{N}_-]{2,40}$/u.test(word.trim())) { Alert.alert("Palavra inválida", "Use de 2 a 40 letras, números, hífen ou sublinhado, sem espaços."); return; }
    setBusy(true);
    try { await setLegacyAttendanceWord(eventId, word.trim()); onSaved(); }
    catch (e) { Alert.alert("Não foi possível salvar", e instanceof Error ? e.message : "Tente novamente."); }
    finally { setBusy(false); }
  }
  return <View style={styles.card}><Text style={styles.title}>Defina a palavra do encontro</Text><Text style={styles.hint}>Os convidados confirmados poderão vê-la no dia do encontro. Depois de salva, ela não pode ser alterada.</Text><TextInput accessibilityLabel="Palavra do encontro" value={word} onChangeText={setWord} placeholder="Ex: amizade" placeholderTextColor={theme.colors.textSoft} autoCapitalize="none" maxLength={40} style={styles.input} /><Pressable accessibilityRole="button" disabled={busy} onPress={() => void save()} style={styles.button}>{busy ? <ActivityIndicator color={theme.colors.onAction} /> : <Text style={styles.buttonText}>Salvar palavra</Text>}</Pressable></View>;
}
const styles = StyleSheet.create({ card: { marginHorizontal: 20, marginVertical: 10, padding: 15, gap: 8, backgroundColor: theme.colors.surfaceAlt, borderRadius: 16 }, title: { color: theme.colors.text, fontWeight: "800" }, hint: { color: theme.colors.textMuted, fontSize: 12, lineHeight: 18 }, input: { minHeight: 44, backgroundColor: theme.colors.surface, borderRadius: 12, paddingHorizontal: 12, color: theme.colors.text, borderWidth: 1, borderColor: theme.colors.border }, button: { backgroundColor: theme.colors.action, borderRadius: 12, minHeight: 44, alignItems: "center", justifyContent: "center" }, buttonText: { color: theme.colors.onAction, fontWeight: "800" } });
