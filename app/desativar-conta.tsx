import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { logout } from "./data/authStore";
import { deactivateAccount } from "./services/friendZoneApi";
import { friendsZoneTheme as theme } from "./theme";

export default function DesativarConta() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function confirm() {
    if (busy) return;
    Alert.alert("Desativar temporariamente?", "Suas sessões serão encerradas. Seus encontros e comunidades continuarão disponíveis. Entre novamente para reativar sua conta.", [
      { text: "Cancelar", style: "cancel" },
      { text: "Desativar", style: "destructive", onPress: () => void (async () => {
        setBusy(true); setError("");
        try { await deactivateAccount(); logout(); router.replace("/login"); }
        catch { setError("Não foi possível desativar a conta. Tente novamente."); }
        finally { setBusy(false); }
      })() },
    ]);
  }
  return <SafeAreaView style={styles.screen}><ScrollView contentContainerStyle={styles.page}>
    <Pressable accessibilityRole="button" disabled={busy} onPress={() => router.back()}><Text style={styles.link}>‹ Voltar</Text></Pressable>
    <Text accessibilityRole="header" style={styles.title}>Dar um tempo</Text>
    <Text style={styles.text}>Desative sua conta temporariamente e volte quando quiser. Para reativar, basta entrar novamente com sua senha ou conta Google vinculada.</Text>
    <View style={styles.card}>
      <Text style={styles.label}>O que acontece durante a pausa?</Text>
      <Text style={styles.text}>Suas sessões serão encerradas e você não receberá notificações push. Seus dados serão preservados.</Text>
      <Text style={styles.text}>Seu perfil, encontros, comunidades e mensagens já publicados podem continuar visíveis. Encontros e comunidades não serão cancelados nem transferidos, mas você não poderá administrá-los até retornar.</Text>
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <Pressable accessibilityRole="button" disabled={busy} onPress={confirm} style={styles.primary}>{busy ? <ActivityIndicator color={theme.colors.onAction} /> : <Text style={styles.primaryText}>Desativar temporariamente</Text>}</Pressable>
    </View>
    <Pressable accessibilityRole="button" disabled={busy} onPress={() => router.push("/excluir-conta")}><Text style={styles.link}>Quero excluir minha conta definitivamente</Text></Pressable>
  </ScrollView></SafeAreaView>;
}
const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: theme.colors.background }, page: { padding: 22, gap: 18, paddingBottom: 40 }, title: { color: theme.colors.text, fontSize: 27, fontWeight: "800" }, text: { color: theme.colors.textMuted, fontSize: 14, lineHeight: 21 }, link: { color: theme.colors.secondary, fontWeight: "700" }, card: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 18, padding: 18, gap: 15 }, label: { color: theme.colors.text, fontSize: 17, fontWeight: "700" }, primary: { minHeight: 50, justifyContent: "center", alignItems: "center", borderRadius: 12, backgroundColor: theme.colors.action }, primaryText: { color: theme.colors.onAction, fontWeight: "800" }, error: { color: theme.colors.danger } });
