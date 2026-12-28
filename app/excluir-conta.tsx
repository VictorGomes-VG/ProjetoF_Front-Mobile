import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { logout, useAuthSession } from "./data/authStore";
import { confirmAccountDeletion, requestAccountDeletion } from "./services/friendZoneApi";
import { friendsZoneTheme as theme } from "./theme";

export default function ExcluirConta() {
  const session = useAuthSession(); const [sent, setSent] = useState(false); const [code, setCode] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  async function request() { if (!session.user?.email || busy) return; setBusy(true); setError(""); try { await requestAccountDeletion(session.user.email); setSent(true); } catch { setError("Não foi possível solicitar o código. Tente novamente."); } finally { setBusy(false); } }
  function confirm() {
    if (busy) return;
    if (!/^[a-f\d]{64}$/i.test(code.trim())) { setError("Confira o código de 64 caracteres recebido por e-mail."); return; }
    Alert.alert("Excluir conta definitivamente?", "Seus encontros e dados serão apagados. Suas comunidades serão transferidas ao membro mais antigo ou encerradas se estiverem vazias.", [{ text: "Cancelar", style: "cancel" }, { text: "Excluir minha conta", style: "destructive", onPress: () => void (async () => { setBusy(true); setError(""); try { await confirmAccountDeletion(code.trim()); setCode(""); logout(); router.replace("/login"); } catch { setError("Não foi possível concluir. Confira o código ou solicite outro."); } finally { setBusy(false); } })() }]);
  }
  return <SafeAreaView style={styles.screen}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
    <Pressable accessibilityRole="button" disabled={busy} onPress={() => router.back()}><Text style={styles.link}>‹ Voltar</Text></Pressable>
    <Text accessibilityRole="header" style={styles.title}>Excluir conta</Text><Text style={styles.text}>Esta ação é definitiva. Seus encontros, perfil, fotos e mensagens serão removidos. As pessoas dos seus próximos encontros receberão um aviso.</Text>
    <Text style={styles.text}>Suas comunidades serão transferidas automaticamente ao membro mais antigo. Comunidades sem outros membros serão encerradas.</Text>
    <View style={styles.card}><Text style={styles.label}>Confirme que a conta é sua</Text><Text style={styles.text}>Enviaremos um código para {session.user?.email ?? "seu e-mail"}.</Text>
      {sent && <><TextInput accessibilityLabel="Código de exclusão" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} placeholder="Código recebido por e-mail" multiline maxLength={64} style={styles.input} /><Text style={styles.text}>O código expira em 30 minutos.</Text></>}
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <Pressable accessibilityRole="button" disabled={busy} onPress={sent ? confirm : () => void request()} style={styles.primary}>{busy ? <ActivityIndicator color={theme.colors.onAction} /> : <Text style={styles.primaryText}>{sent ? "Excluir minha conta" : "Enviar código"}</Text>}</Pressable>
      {sent && <Pressable accessibilityRole="button" disabled={busy} onPress={() => void request()}><Text style={styles.link}>Enviar outro código</Text></Pressable>}
    </View>
  </ScrollView></SafeAreaView>;
}
const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: theme.colors.background }, page: { padding: 22, gap: 16, paddingBottom: 40 }, title: { color: theme.colors.text, fontSize: 27, fontWeight: "800" }, text: { color: theme.colors.textMuted, fontSize: 14, lineHeight: 21 }, link: { color: theme.colors.secondary, fontWeight: "700" }, card: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 18, padding: 18, gap: 12 }, label: { color: theme.colors.text, fontSize: 17, fontWeight: "700" }, input: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, padding: 12, color: theme.colors.text, minHeight: 60 }, primary: { minHeight: 50, justifyContent: "center", alignItems: "center", borderRadius: 12, backgroundColor: theme.colors.action }, primaryText: { color: theme.colors.onAction, fontWeight: "800" }, error: { color: theme.colors.danger } });
