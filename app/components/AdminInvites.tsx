import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { inviteUser } from "../services/friendZoneApi";
import { friendsZoneTheme as theme } from "../theme";

export default function AdminInvites() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const styles = createStyles();
  async function submit() {
    const address = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) { setError(true); setMessage("Digite um e-mail válido."); return; }
    setLoading(true); setMessage(""); setError(false);
    try {
      await inviteUser(address);
      setEmail("");
      setMessage("Convite criado para envio. O código é individual e vale por 7 dias.");
    } catch (err) {
      setError(true); setMessage(err instanceof Error ? err.message : "Não foi possível criar o convite. Tente novamente.");
    } finally { setLoading(false); }
  }
  return <View style={styles.card}>
    <View style={styles.heading}><View style={styles.icon}><Ionicons name="mail-open-outline" size={21} color={theme.colors.secondary} /></View><View style={styles.copy}><Text style={styles.title}>Convidar pessoas</Text><Text style={styles.description}>Envie acesso ao beta para um e-mail.</Text></View></View>
    <TextInput accessibilityLabel="E-mail da pessoa convidada" value={email} onChangeText={setEmail} placeholder="nome@exemplo.com" placeholderTextColor={theme.colors.textSoft} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" editable={!loading} style={styles.input} />
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: loading }} disabled={loading} onPress={() => void submit()} style={[styles.button, loading && styles.disabled]}>{loading ? <ActivityIndicator color={theme.colors.onAction} /> : <><Ionicons name="paper-plane-outline" size={18} color={theme.colors.onAction} /><Text style={styles.buttonText}>Criar convite</Text></>}</Pressable>
    {message ? <Text accessibilityRole={error ? "alert" : "text"} accessibilityLiveRegion="polite" style={[styles.message, error && styles.error]}>{message}</Text> : null}
  </View>;
}
function createStyles() { return StyleSheet.create({
  card: { backgroundColor: theme.colors.surface, borderRadius: 18, padding: 18, gap: 12, borderWidth: 1, borderColor: theme.colors.border },
  heading: { flexDirection: "row", alignItems: "center", gap: 12 }, icon: { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.secondarySoft }, copy: { flex: 1, gap: 3 },
  title: { color: theme.colors.text, fontSize: 17, fontWeight: "700" }, description: { color: theme.colors.textMuted, fontSize: 13 },
  input: { minHeight: 48, backgroundColor: theme.colors.surfaceAlt, borderRadius: 14, borderWidth: 1, borderColor: theme.colors.border, color: theme.colors.text, paddingHorizontal: 14 },
  button: { minHeight: 48, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: theme.colors.action }, buttonText: { color: theme.colors.onAction, fontWeight: "700" }, disabled: { opacity: 0.5 }, message: { color: theme.colors.secondary, lineHeight: 19, fontSize: 13 }, error: { color: theme.colors.danger },
}); }
