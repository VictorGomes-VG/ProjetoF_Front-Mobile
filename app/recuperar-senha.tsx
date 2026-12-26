import { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { requestPasswordReset, resetPassword } from "./services/friendZoneApi";
import { friendsZoneTheme as theme, useThemeSettings } from "./theme";

export default function RecuperarSenha() {
  useThemeSettings();
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    if (busy) return;
    if (!sent && !/^[^\s@]+@[^\s@]+$/.test(email.trim())) { setError("Informe um e-mail válido."); return; }
    if (sent && (!token.trim() || password.length < 10 || password.length > 128)) { setError("Informe o código e uma senha de 10 a 128 caracteres."); return; }
    setBusy(true); setError("");
    try {
      if (sent) { await resetPassword(token.trim(), password); setComplete(true); setPassword(""); setToken(""); }
      else { await requestPasswordReset(email.trim()); setSent(true); }
    } catch (cause) { setError(cause instanceof Error && !/network request failed|failed to fetch/i.test(cause.message) ? cause.message : "Não foi possível conectar. Confira sua internet e tente novamente."); }
    finally { setBusy(false); }
  }
  function changeStep(next: boolean) { setError(""); setSent(next); }

  return <SafeAreaView style={styles.screen}><KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : "height"}>
    <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.page}>
      <Pressable accessibilityRole="button" accessibilityLabel="Voltar para entrar" disabled={busy} onPress={() => router.replace("/login")} style={styles.back}><Ionicons name="arrow-back" size={20} color={theme.colors.text} /><Text style={styles.backText}>Voltar</Text></Pressable>
      <View style={styles.icon}><Ionicons name={complete ? "checkmark-circle-outline" : "key-outline"} size={27} color={theme.colors.secondary} /></View>
      <Text accessibilityRole="header" style={styles.title}>{complete ? "Senha atualizada" : "Recuperar acesso"}</Text>
      <Text style={styles.intro}>{complete ? "Tudo pronto. Entre com sua nova senha para continuar." : sent ? "Se houver uma conta para esse e-mail, enviaremos um código. Confira também o spam." : "Informe seu e-mail e enviaremos um código para você criar uma nova senha."}</Text>
      {!complete && <View style={styles.card}>
        {!sent ? <View style={styles.field}><Text style={styles.label}>E-mail</Text><TextInput accessibilityLabel="E-mail" style={styles.input} placeholder="voce@email.com" placeholderTextColor={theme.colors.textMuted} value={email} onChangeText={value => { setEmail(value); setError(""); }} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" editable={!busy} /></View> : <>
          <View style={styles.field}><Text style={styles.label}>Código de recuperação</Text><TextInput accessibilityLabel="Código de recuperação" style={styles.input} placeholder="Código recebido por e-mail" placeholderTextColor={theme.colors.textMuted} value={token} onChangeText={value => { setToken(value); setError(""); }} autoCapitalize="none" autoCorrect={false} editable={!busy} /></View>
          <View style={styles.field}><Text style={styles.label}>Nova senha</Text><View style={styles.passwordRow}><TextInput accessibilityLabel="Nova senha" style={styles.passwordInput} placeholder="De 10 a 128 caracteres" placeholderTextColor={theme.colors.textMuted} value={password} onChangeText={value => { setPassword(value); setError(""); }} secureTextEntry={!showPassword} autoCapitalize="none" autoComplete="new-password" editable={!busy} /><Pressable accessibilityRole="button" accessibilityLabel={showPassword ? "Ocultar senha" : "Mostrar senha"} onPress={() => setShowPassword(value => !value)} style={styles.eye}><Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={21} color={theme.colors.textMuted} /></Pressable></View></View>
        </>}
        {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
        <Pressable accessibilityRole="button" accessibilityLabel={sent ? "Salvar nova senha" : "Enviar código"} accessibilityState={{ disabled: busy, busy }} disabled={busy} onPress={() => void submit()} style={[styles.primary, busy && styles.disabled]}>{busy ? <ActivityIndicator color={theme.colors.onAction} /> : <Text style={styles.primaryText}>{sent ? "Salvar nova senha" : "Enviar código"}</Text>}</Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={sent ? "Solicitar outro código" : "Já tenho um código"} disabled={busy} onPress={() => changeStep(!sent)} style={styles.secondary}><Text style={styles.secondaryText}>{sent ? "Solicitar outro código" : "Já tenho um código"}</Text></Pressable>
      </View>}
      {complete && <Pressable accessibilityRole="button" onPress={() => router.replace("/login")} style={styles.primary}><Text style={styles.primaryText}>Voltar para entrar</Text></Pressable>}
    </ScrollView>
  </KeyboardAvoidingView></SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background }, page: { flexGrow: 1, width: "100%", maxWidth: 520, alignSelf: "center", padding: 20, gap: 15 },
  back: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start" }, backText: { color: theme.colors.text, fontWeight: "700" }, icon: { width: 54, height: 54, borderRadius: 18, backgroundColor: theme.colors.secondarySoft, alignItems: "center", justifyContent: "center", marginTop: 12 }, title: { fontSize: 28, fontWeight: "800", color: theme.colors.text }, intro: { fontSize: 14, lineHeight: 21, color: theme.colors.textMuted },
  card: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 22, padding: 18, gap: 16 }, field: { gap: 7 }, label: { color: theme.colors.text, fontWeight: "700" }, input: { minHeight: 52, padding: 14, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 13, backgroundColor: theme.colors.background, color: theme.colors.text }, passwordRow: { minHeight: 52, flexDirection: "row", borderWidth: 1, borderColor: theme.colors.border, borderRadius: 13, backgroundColor: theme.colors.background }, passwordInput: { flex: 1, paddingHorizontal: 14, color: theme.colors.text }, eye: { minWidth: 48, alignItems: "center", justifyContent: "center" },
  primary: { minHeight: 52, padding: 12, borderRadius: 14, backgroundColor: theme.colors.action, alignItems: "center", justifyContent: "center" }, primaryText: { color: theme.colors.onAction, fontWeight: "800", fontSize: 15 }, secondary: { minHeight: 44, alignItems: "center", justifyContent: "center" }, secondaryText: { color: theme.colors.secondary, fontWeight: "700" }, error: { color: theme.colors.danger, lineHeight: 20 }, disabled: { opacity: 0.6 },
});
