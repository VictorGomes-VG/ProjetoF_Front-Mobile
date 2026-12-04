import { useState } from "react";
import { Alert, Button, ScrollView, StyleSheet, Text, TextInput } from "react-native";
import { router } from "expo-router";
import { requestPasswordReset, resetPassword } from "./services/friendZoneApi";
import { friendsZoneTheme } from "./theme";

export default function RecuperarSenha() {
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit() {
    if (busy) return;
    if (sent ? !token.trim() || password.length < 10 || password.length > 128 : !email.trim()) {
      Alert.alert("Confira os campos", sent ? "Informe o código e uma senha de 10 a 128 caracteres." : "Informe seu e-mail.");
      return;
    }
    setBusy(true);
    try {
      if (sent) {
        await resetPassword(token.trim(), password);
        Alert.alert("Senha atualizada", "Entre novamente com sua nova senha.");
        router.replace("/login");
      } else {
        await requestPasswordReset(email.trim());
        setSent(true);
      }
    } catch (error) {
      Alert.alert("Recuperar acesso", error instanceof Error ? error.message : "Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
    <Text style={styles.title}>Recuperar acesso</Text>
    {sent ? <>
      <Text>Se houver uma conta para esse e-mail, enviaremos um código. Confira também o spam.</Text>
      <TextInput style={styles.input} accessibilityLabel="Código de recuperação" placeholder="Código recebido por e-mail" value={token} onChangeText={setToken} autoCapitalize="none" autoCorrect={false} />
      <TextInput style={styles.input} accessibilityLabel="Nova senha" placeholder="Nova senha, de 10 a 128 caracteres" value={password} onChangeText={setPassword} secureTextEntry />
    </> : <TextInput style={styles.input} accessibilityLabel="E-mail" placeholder="Seu e-mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />}
    <Button title={busy ? "Aguarde..." : sent ? "Salvar nova senha" : "Enviar código"} disabled={busy} onPress={() => void submit()} />
    {sent ? <Button title="Solicitar outro código" disabled={busy} onPress={() => setSent(false)} /> : <Button title="Já tenho um código" onPress={() => setSent(true)} />}
    <Button title="Voltar para entrar" disabled={busy} onPress={() => router.replace("/login")} />
  </ScrollView>;
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: "center", padding: 24, gap: 18, backgroundColor: friendsZoneTheme.colors.background },
  title: { fontSize: 26, fontWeight: "700", color: friendsZoneTheme.colors.text },
  input: { padding: 14, borderWidth: 1, borderColor: friendsZoneTheme.colors.border, borderRadius: 12, backgroundColor: friendsZoneTheme.colors.surface, color: friendsZoneTheme.colors.text },
});
