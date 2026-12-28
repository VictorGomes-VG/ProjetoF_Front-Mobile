import { useRef, useState } from "react";
import { ActivityIndicator, Animated, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, router } from "expo-router";
import { login, loginWithGoogleToken, register, useAuthSession } from "./data/authStore";
import { obtainGoogleIdToken } from "./services/googleSignIn";
import { hydrateEncontros, resetEncontrosState } from "./data/encontrosStore";
import DateTimePicker from "@react-native-community/datetimepicker";
import { parseBirthDate } from "./utils/birthDate";
import { friendsZoneTheme, useThemeSettings } from "./theme";
import { MeetupHero } from "../src/components/MeetupHero";
import { useEntranceAnimation } from "./hooks/useEntranceAnimation";
import ScalePressable from "./components/ScalePressable";

export default function Login() {
  useThemeSettings();
  const styles = createStyles();
  const colors = friendsZoneTheme.colors;
  const session = useAuthSession();
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [fullName, setFullName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [validationError, setValidationError] = useState("");
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [googleBusy, setGoogleBusy] = useState(false);
  const passwordField = useRef<TextInput>(null);
  const formMotion = useEntranceAnimation({ delay: 60, duration: 340, distance: 12, scaleFrom: 1 });

  function clearError() {
    if (validationError) setValidationError("");
  }

  if (!session.isInitialized) return <View style={styles.loading}><ActivityIndicator size="large" color={colors.secondary} /></View>;
  if (session.user) return <Redirect href="/tabs/buscar" />;

  function selectMode(registerMode: boolean) {
    setIsRegisterMode(registerMode);
    setShowPassword(false);
    setShowDatePicker(false);
    setValidationError("");
  }

  async function handleSubmit() {
    if (session.isLoading) return;
    const missing: string[] = [];
    if (isRegisterMode && !fullName.trim()) missing.push("nome");
    if (isRegisterMode && !birthDate.trim()) missing.push("data de nascimento");
    if (!email.trim()) missing.push("e-mail");
    if (!password) missing.push("senha");
    if (missing.length) { setValidationError(`Preencha: ${missing.join(", ")}.`); return; }
    if (!/^[^\s@]+@[^\s@]+$/.test(email.trim())) { setValidationError("Informe um e-mail válido."); return; }
    if (isRegisterMode && (password.length < 10 || password.length > 128)) { setValidationError("A senha deve ter entre 10 e 128 caracteres."); return; }
    const parsedBirthDate = isRegisterMode ? parseBirthDate(birthDate) : null;
    if (isRegisterMode && !parsedBirthDate) { setValidationError("Informe uma data válida. Você precisa ter pelo menos 18 anos."); return; }
    setValidationError("");
    try {
      if (isRegisterMode && parsedBirthDate) await register({ fullName: fullName.trim(), email: email.trim(), password, birthDate: parsedBirthDate });
      else await login(email.trim(), password);
      resetEncontrosState();
      await hydrateEncontros(true);
      router.replace("/tabs/buscar");
    } catch (error) {
      setValidationError(error instanceof Error ? error.message : "Não foi possível continuar. Tente novamente.");
    }
  }

  async function handleGoogle() {
    if (googleBusy) return;
    setGoogleBusy(true); setValidationError("");
    try {
      const token = googleToken ?? await obtainGoogleIdToken();
      if (!token) return;
      const date = googleToken ? parseBirthDate(birthDate) : undefined;
      if (googleToken && !date) { setValidationError("Informe uma data válida. Você precisa ter pelo menos 18 anos."); return; }
      const signedIn = await loginWithGoogleToken(token, date ?? undefined);
      if (!signedIn) { setGoogleToken(token); return; }
      setGoogleToken(null); resetEncontrosState(); await hydrateEncontros(true); router.replace("/tabs/buscar");
    } catch (error) { setValidationError(error instanceof Error ? error.message : "Não foi possível continuar com o Google."); }
    finally { setGoogleBusy(false); }
  }

  return <SafeAreaView style={styles.safe}>
    <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.page}>
        <View style={styles.brandRow}>
          <Image source={require("../assets/images/brand.png")} style={styles.brandIcon} accessible={false} />
          <View><Text style={styles.brandName}>friendszone<Text style={styles.brandDot}>.</Text></Text><Text style={styles.brandCaption}>BONS ENCONTROS COMEÇAM AQUI</Text></View>
        </View>
        {!isRegisterMode && <MeetupHero variant="welcome" />}
        <Animated.View style={[styles.card, formMotion]}>
          <View style={styles.toggleRow} accessibilityRole="tablist">
            <Pressable accessibilityRole="tab" accessibilityState={{ selected: !isRegisterMode }} onPress={() => selectMode(false)} style={[styles.toggleButton, !isRegisterMode && styles.toggleButtonActive]}><Text style={[styles.toggleText, !isRegisterMode && styles.toggleTextActive]}>Entrar</Text></Pressable>
            <Pressable accessibilityRole="tab" accessibilityState={{ selected: isRegisterMode }} onPress={() => selectMode(true)} style={[styles.toggleButton, isRegisterMode && styles.toggleButtonActive]}><Text style={[styles.toggleText, isRegisterMode && styles.toggleTextActive]}>Criar conta</Text></Pressable>
          </View>
          <View style={styles.sectionIntro}>
            <Text style={styles.cardTitle}>{isRegisterMode ? "Vamos começar?" : "Que bom ter você aqui"}</Text>
            <Text style={styles.cardSubtitle}>{isRegisterMode ? "Conte um pouco sobre você para encontrar sua turma." : "Entre na sua conta para descobrir o que acontece perto de você."}</Text>
          </View>
          {googleToken ? <View style={styles.field}><Text style={styles.label}>Para concluir, informe sua data de nascimento</Text><TextInput accessibilityLabel="Data de nascimento para Google" value={birthDate} onChangeText={text => { const digits = text.replace(/\D/g, "").slice(0, 8); setBirthDate(digits.replace(/^(\d{2})(\d)/, "$1/$2").replace(/^(\d{2}\/\d{2})(\d)/, "$1/$2")); clearError(); }} keyboardType="number-pad" placeholder="DD/MM/AAAA" style={styles.input} /><Text style={styles.fieldHint}>Você precisa ter pelo menos 18 anos.</Text><Pressable accessibilityRole="button" onPress={() => { setGoogleToken(null); setValidationError(""); }}><Text style={styles.forgotText}>Cancelar cadastro com Google</Text></Pressable></View> : null}
          <Pressable accessibilityRole="button" accessibilityLabel={googleToken ? "Concluir cadastro com Google" : "Continuar com Google"} disabled={googleBusy || session.isLoading} onPress={() => void handleGoogle()} style={styles.googleButton}>{googleBusy ? <ActivityIndicator color={colors.secondary} /> : <><Ionicons name="logo-google" size={20} color={colors.text} /><Text style={styles.googleText}>{googleToken ? "Concluir cadastro com Google" : "Continuar com Google"}</Text></>}</Pressable>
          {isRegisterMode ? <View style={styles.fields}>
            <View style={styles.field}><Text style={styles.label}>Nome completo</Text><TextInput accessibilityLabel="Nome completo" value={fullName} onChangeText={(text) => { setFullName(text); clearError(); }} style={styles.input} placeholder="Como podemos chamar você?" placeholderTextColor={colors.textMuted} autoCapitalize="words" autoComplete="name" /></View>
            <View style={styles.field}><Text style={styles.label}>Data de nascimento</Text><View style={styles.passwordWrap}><TextInput accessibilityLabel="Data de nascimento" value={birthDate} onChangeText={(text) => { const digits = text.replace(/\D/g, "").slice(0, 8); clearError(); setBirthDate(digits.replace(/^(\d{2})(\d)/, "$1/$2").replace(/^(\d{2}\/\d{2})(\d)/, "$1/$2")); }} keyboardType="number-pad" placeholder="DD/MM/AAAA" placeholderTextColor={colors.textMuted} style={styles.passwordInput} />{Platform.OS !== "web" && <Pressable accessibilityRole="button" accessibilityLabel="Selecionar data de nascimento" onPress={() => setShowDatePicker(true)} style={styles.eyeButton}><Ionicons name="calendar-outline" size={21} color={colors.textMuted} /></Pressable>}</View><Text style={styles.fieldHint}>Você precisa ter pelo menos 18 anos.</Text></View>
            {showDatePicker && Platform.OS !== "web" && <><DateTimePicker value={parseBirthDate(birthDate) ? new Date(`${parseBirthDate(birthDate)}T12:00:00`) : new Date(1995, 0, 1)} mode="date" maximumDate={new Date()} onChange={(_, date) => { setShowDatePicker(Platform.OS === "ios"); if (date) setBirthDate(`${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`); }} />{Platform.OS === "ios" && <Pressable accessibilityRole="button" onPress={() => setShowDatePicker(false)}><Text style={styles.fieldHint}>Concluído</Text></Pressable>}</>}
          </View> : null}
          <View style={styles.fields}>
            <View style={styles.field}><Text style={styles.label}>E-mail</Text><TextInput accessibilityLabel="E-mail" value={email} onChangeText={(text) => { setEmail(text); clearError(); }} onSubmitEditing={() => passwordField.current?.focus()} returnKeyType="next" style={styles.input} placeholder="voce@email.com" placeholderTextColor={colors.textMuted} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" /></View>
            <View style={styles.field}><Text style={styles.label}>Senha</Text><View style={styles.passwordWrap}><TextInput ref={passwordField} accessibilityLabel="Senha" value={password} onChangeText={(text) => { setPassword(text); clearError(); }} onSubmitEditing={() => void handleSubmit()} returnKeyType="go" autoComplete={isRegisterMode ? "new-password" : "current-password"} style={styles.passwordInput} placeholder={isRegisterMode ? "Crie uma senha segura" : "Sua senha"} placeholderTextColor={colors.textMuted} secureTextEntry={!showPassword} autoCapitalize="none" /><Pressable accessibilityRole="button" accessibilityLabel={showPassword ? "Ocultar senha" : "Mostrar senha"} onPress={() => setShowPassword(!showPassword)} style={styles.eyeButton}><Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={21} color={colors.textMuted} /></Pressable></View>{isRegisterMode ? <Text style={styles.fieldHint}>Use de 10 a 128 caracteres.</Text> : null}</View>
          </View>
          {validationError ? <Text accessibilityRole="alert" style={styles.error}>{validationError}</Text> : null}
          <ScalePressable accessibilityRole="button" accessibilityState={{ busy: session.isLoading, disabled: session.isLoading }} disabled={session.isLoading} onPress={() => void handleSubmit()} style={[styles.primaryButton, session.isLoading && styles.disabled]}>{session.isLoading ? <ActivityIndicator color={colors.onAction} /> : <><Text style={styles.primaryText}>{isRegisterMode ? "Criar minha conta" : "Entrar na minha conta"}</Text><Ionicons name="arrow-forward" size={19} color={colors.onAction} /></>}</ScalePressable>
          {!isRegisterMode ? <Pressable accessibilityRole="button" onPress={() => router.push("./recuperar-senha")} style={styles.forgotButton}><Text style={styles.forgotText}>Esqueci minha senha</Text></Pressable> : null}
        </Animated.View>
        <Text style={styles.footer}>Seu próximo rolê começa aqui.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

function createStyles() {
  const colors = friendsZoneTheme.colors;
  return StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  page: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 26, gap: 16, maxWidth: 520, width: "100%", alignSelf: "center" },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 11 },
  brandIcon: { width: 42, height: 42, borderRadius: 14 },
  brandName: { color: colors.text, fontSize: 20, fontWeight: "900", letterSpacing: -0.6 },
  brandDot: { color: colors.secondary },
  brandCaption: { color: colors.textSoft, fontSize: 9, fontWeight: "700", letterSpacing: 0.8, marginTop: 1 },
  card: { backgroundColor: colors.surface, borderRadius: 24, borderWidth: 1, borderColor: colors.border, padding: 18, gap: 15, ...friendsZoneTheme.shadows.card },
  toggleRow: { flexDirection: "row", backgroundColor: colors.surfaceMuted, borderRadius: 14, padding: 4, gap: 4 },
  toggleButton: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 11 },
  toggleButtonActive: { backgroundColor: colors.surface, elevation: 2 },
  toggleText: { color: colors.textMuted, fontWeight: "700", fontSize: 14 },
  toggleTextActive: { color: colors.text },
  sectionIntro: { gap: 5 },
  cardTitle: { color: colors.text, fontWeight: "800", fontSize: 20, letterSpacing: -0.3 },
  cardSubtitle: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  fields: { gap: 12 },
  field: { gap: 7 },
  label: { color: colors.text, fontSize: 13, fontWeight: "700" },
  fieldHint: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  input: { minHeight: 50, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, paddingHorizontal: 14, color: colors.text, fontSize: 14 },
  passwordWrap: { flexDirection: "row", alignItems: "center", borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt },
  passwordInput: { flex: 1, minHeight: 50, paddingHorizontal: 14, color: colors.text, fontSize: 14 },
  eyeButton: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  error: { color: colors.danger, fontSize: 13, lineHeight: 19, fontWeight: "600" },
  primaryButton: { minHeight: 54, borderRadius: 14, backgroundColor: colors.action, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  primaryText: { color: colors.onAction, fontSize: 15, fontWeight: "800" },
  googleButton: { minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  googleText: { color: colors.text, fontSize: 15, fontWeight: "700" },
  disabled: { opacity: 0.65 },
  forgotButton: { alignItems: "center", justifyContent: "center", minHeight: 40, marginTop: -8 },
  forgotText: { color: colors.secondary, fontSize: 13, fontWeight: "700" },
  footer: { textAlign: "center", color: colors.textSoft, fontSize: 12, lineHeight: 18 },
});
}
