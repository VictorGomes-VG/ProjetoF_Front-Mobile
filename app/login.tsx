import { useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, router } from "expo-router";
import { login, register, useAuthSession } from "./data/authStore";
import { hydrateEncontros, resetEncontrosState } from "./data/encontrosStore";
import { interestsCatalog } from "./data/interestsCatalog";
import { friendsZoneTheme, useThemeSettings } from "./theme";

export default function Login() {
  useThemeSettings();
  const styles = createStyles();
  const colors = friendsZoneTheme.colors;
  const session = useAuthSession();
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [fullName, setFullName] = useState("");
  const [city, setCity] = useState("");
  const [bio, setBio] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteToken, setInviteToken] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [validationError, setValidationError] = useState("");

  if (!session.isInitialized) return <View style={styles.loading}><ActivityIndicator size="large" color={colors.secondary} /></View>;
  if (session.user) return <Redirect href="/tabs" />;

  function selectMode(registerMode: boolean) {
    setIsRegisterMode(registerMode);
    setValidationError("");
  }

  async function handleSubmit() {
    if (session.isLoading) return;
    const missing: string[] = [];
    if (isRegisterMode && !fullName.trim()) missing.push("nome");
    if (isRegisterMode && !city.trim()) missing.push("cidade");
    if (isRegisterMode && !bio.trim()) missing.push("sobre você");
    if (isRegisterMode && interests.length === 0) missing.push("interesse");
    if (!email.trim()) missing.push("e-mail");
    if (!password) missing.push("senha");
    if (isRegisterMode && !inviteToken.trim()) missing.push("convite");
    if (missing.length) { setValidationError(`Preencha: ${missing.join(", ")}.`); return; }
    if (isRegisterMode && (password.length < 10 || password.length > 128)) { setValidationError("A senha deve ter entre 10 e 128 caracteres."); return; }
    setValidationError("");
    try {
      if (isRegisterMode) await register({ fullName: fullName.trim(), email: email.trim(), password, inviteToken: inviteToken.trim(), city: city.trim(), bio: bio.trim(), interests });
      else await login(email.trim(), password);
      resetEncontrosState();
      await hydrateEncontros(true);
      router.replace("/tabs");
    } catch (error) {
      Alert.alert("Não foi possível continuar", error instanceof Error ? error.message : "Tente novamente.");
    }
  }

  return <SafeAreaView style={styles.safe}>
    <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.page}>
        <View style={styles.brandRow}>
          <View style={styles.brandIcon}><Ionicons name="people" size={21} color="#FFFFFF" /></View>
          <View><Text style={styles.brandName}>friendszone<Text style={styles.brandDot}>.</Text></Text><Text style={styles.brandCaption}>BONS ENCONTROS COMEÇAM AQUI</Text></View>
        </View>
        <View style={styles.hero}>
          <View style={styles.eyebrow}><View style={styles.eyebrowDot} /><Text style={styles.eyebrowText}>CONEXÕES NA VIDA REAL</Text></View>
          <Text style={styles.title}>Sua próxima boa história começa <Text style={styles.titleAccent}>com um encontro.</Text></Text>
          <Text style={styles.subtitle}>Encontre pessoas, atividades e novos motivos para sair de casa.</Text>
        </View>
        <View style={styles.card}>
          <View style={styles.toggleRow} accessibilityRole="tablist">
            <Pressable accessibilityRole="tab" accessibilityState={{ selected: !isRegisterMode }} onPress={() => selectMode(false)} style={[styles.toggleButton, !isRegisterMode && styles.toggleButtonActive]}><Text style={[styles.toggleText, !isRegisterMode && styles.toggleTextActive]}>Entrar</Text></Pressable>
            <Pressable accessibilityRole="tab" accessibilityState={{ selected: isRegisterMode }} onPress={() => selectMode(true)} style={[styles.toggleButton, isRegisterMode && styles.toggleButtonActive]}><Text style={[styles.toggleText, isRegisterMode && styles.toggleTextActive]}>Criar conta</Text></Pressable>
          </View>
          <View style={styles.sectionIntro}>
            <Text style={styles.cardTitle}>{isRegisterMode ? "Vamos começar?" : "Que bom ter você aqui"}</Text>
            <Text style={styles.cardSubtitle}>{isRegisterMode ? "Conte um pouco sobre você para encontrar sua turma." : "Entre na sua conta para descobrir o que acontece perto de você."}</Text>
          </View>
          {isRegisterMode ? <View style={styles.fields}>
            <View style={styles.field}><Text style={styles.label}>Nome completo</Text><TextInput accessibilityLabel="Nome completo" value={fullName} onChangeText={setFullName} style={styles.input} placeholder="Como podemos chamar você?" placeholderTextColor={colors.textSoft} autoCapitalize="words" autoComplete="name" /></View>
            <View style={styles.field}><Text style={styles.label}>Cidade</Text><TextInput accessibilityLabel="Cidade" value={city} onChangeText={setCity} style={styles.input} placeholder="Onde você mora?" placeholderTextColor={colors.textSoft} autoCapitalize="words" /></View>
            <View style={styles.field}><Text style={styles.label}>Sobre você</Text><TextInput accessibilityLabel="Sobre você" value={bio} onChangeText={setBio} style={[styles.input, styles.multiline]} placeholder="O que você gosta de fazer?" placeholderTextColor={colors.textSoft} multiline maxLength={240} /></View>
            <View style={styles.field}><Text style={styles.label}>Seus interesses</Text><Text style={styles.fieldHint}>Escolha pelo menos um. Você pode alterar depois.</Text><View style={styles.interestsWrap}>{interestsCatalog.map((interest) => { const selected = interests.includes(interest); return <Pressable key={interest} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setInterests((current) => current.includes(interest) ? current.filter((item) => item !== interest) : [...current, interest])} style={[styles.chip, selected && styles.chipActive]}><Text style={[styles.chipText, selected && styles.chipTextActive]}>{interest}</Text></Pressable>; })}</View></View>
          </View> : null}
          <View style={styles.fields}>
            <View style={styles.field}><Text style={styles.label}>E-mail</Text><TextInput accessibilityLabel="E-mail" value={email} onChangeText={setEmail} style={styles.input} placeholder="voce@email.com" placeholderTextColor={colors.textSoft} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" /></View>
            <View style={styles.field}><Text style={styles.label}>Senha</Text><View style={styles.passwordWrap}><TextInput accessibilityLabel="Senha" value={password} onChangeText={setPassword} style={styles.passwordInput} placeholder={isRegisterMode ? "Crie uma senha segura" : "Sua senha"} placeholderTextColor={colors.textSoft} secureTextEntry={!showPassword} autoCapitalize="none" /><Pressable accessibilityRole="button" accessibilityLabel={showPassword ? "Ocultar senha" : "Mostrar senha"} onPress={() => setShowPassword(!showPassword)} style={styles.eyeButton}><Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={21} color={colors.textMuted} /></Pressable></View>{isRegisterMode ? <Text style={styles.fieldHint}>Use de 10 a 128 caracteres.</Text> : null}</View>
            {isRegisterMode ? <View style={styles.field}><Text style={styles.label}>Código de convite</Text><TextInput accessibilityLabel="Código de convite" value={inviteToken} onChangeText={setInviteToken} style={styles.input} autoCapitalize="none" autoCorrect={false} placeholder="Código recebido por e-mail" placeholderTextColor={colors.textSoft} /><Text style={styles.fieldHint}>Durante os testes, o cadastro é feito por convite.</Text></View> : null}
          </View>
          {validationError ? <Text accessibilityRole="alert" style={styles.error}>{validationError}</Text> : null}
          {session.error ? <Text accessibilityRole="alert" style={styles.error}>{session.error}</Text> : null}
          <Pressable accessibilityRole="button" disabled={session.isLoading} onPress={() => void handleSubmit()} style={[styles.primaryButton, session.isLoading && styles.disabled]}>{session.isLoading ? <ActivityIndicator color={colors.onAction} /> : <><Text style={styles.primaryText}>{isRegisterMode ? "Criar minha conta" : "Entrar na minha conta"}</Text><Ionicons name="arrow-forward" size={19} color={colors.onAction} /></>}</Pressable>
          {!isRegisterMode ? <Pressable accessibilityRole="button" onPress={() => router.push("./recuperar-senha")} style={styles.forgotButton}><Text style={styles.forgotText}>Esqueci minha senha</Text></Pressable> : null}
        </View>
        <Text style={styles.footer}>Mais encontros. Novas histórias. Do seu jeito.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

function createStyles() {
  const colors = friendsZoneTheme.colors;
  return StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  page: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 36, gap: 24, maxWidth: 520, width: "100%", alignSelf: "center" },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 11 },
  brandIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  brandName: { color: colors.text, fontSize: 20, fontWeight: "900", letterSpacing: -0.6 },
  brandDot: { color: colors.secondary },
  brandCaption: { color: colors.textSoft, fontSize: 9, fontWeight: "700", letterSpacing: 0.8, marginTop: 1 },
  hero: { gap: 10, paddingTop: 8 },
  eyebrow: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: colors.secondarySoft, borderRadius: 30, paddingHorizontal: 10, paddingVertical: 7 },
  eyebrowDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.secondary },
  eyebrowText: { color: colors.secondary, fontSize: 10, fontWeight: "800", letterSpacing: 0.7 },
  title: { color: colors.text, fontSize: 29, lineHeight: 35, letterSpacing: -0.8, fontWeight: "800" },
  titleAccent: { color: colors.secondary },
  subtitle: { color: colors.textMuted, fontSize: 14, lineHeight: 21 },
  card: { backgroundColor: colors.surface, borderRadius: 24, borderWidth: 1, borderColor: colors.border, padding: 20, gap: 20, ...friendsZoneTheme.shadows.card },
  toggleRow: { flexDirection: "row", backgroundColor: colors.surfaceMuted, borderRadius: 14, padding: 4, gap: 4 },
  toggleButton: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 11 },
  toggleButtonActive: { backgroundColor: colors.surface, elevation: 2 },
  toggleText: { color: colors.textMuted, fontWeight: "700", fontSize: 14 },
  toggleTextActive: { color: colors.text },
  sectionIntro: { gap: 5 },
  cardTitle: { color: colors.text, fontWeight: "800", fontSize: 20, letterSpacing: -0.3 },
  cardSubtitle: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  fields: { gap: 16 },
  field: { gap: 7 },
  label: { color: colors.text, fontSize: 13, fontWeight: "700" },
  fieldHint: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  input: { minHeight: 50, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, paddingHorizontal: 14, color: colors.text, fontSize: 14 },
  multiline: { minHeight: 80, textAlignVertical: "top", paddingTop: 13 },
  passwordWrap: { flexDirection: "row", alignItems: "center", borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt },
  passwordInput: { flex: 1, minHeight: 50, paddingHorizontal: 14, color: colors.text, fontSize: 14 },
  eyeButton: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  interestsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 3 },
  chip: { minHeight: 38, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, paddingHorizontal: 13, justifyContent: "center" },
  chipActive: { backgroundColor: colors.action, borderColor: colors.action },
  chipText: { color: colors.text, fontSize: 12, fontWeight: "600" },
  chipTextActive: { color: colors.onAction },
  error: { color: colors.danger, fontSize: 13, lineHeight: 19, fontWeight: "600" },
  primaryButton: { minHeight: 54, borderRadius: 14, backgroundColor: colors.action, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  primaryText: { color: colors.onAction, fontSize: 15, fontWeight: "800" },
  disabled: { opacity: 0.65 },
  forgotButton: { alignItems: "center", justifyContent: "center", minHeight: 40, marginTop: -8 },
  forgotText: { color: colors.secondary, fontSize: 13, fontWeight: "700" },
  footer: { textAlign: "center", color: colors.textSoft, fontSize: 12, lineHeight: 18 },
});
}
