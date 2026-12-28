import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { friendsZoneTheme as theme } from "./theme";

export default function Seguranca() {
  return <SafeAreaView style={styles.screen}><ScrollView contentContainerStyle={styles.content}>
    <Pressable accessibilityRole="button" onPress={() => router.back()}><Text style={styles.link}>‹ Voltar</Text></Pressable>
    <Text accessibilityRole="header" style={styles.title}>Segurança e convivência</Text>
    <View style={styles.card}><Text style={styles.heading}>Cuide das pessoas</Text><Text style={styles.text}>Não publique ameaças, assédio, conteúdo ilegal ou informações pessoais de terceiros sem autorização. Use as opções de denúncia e bloqueio quando precisar.</Text></View>
    <View style={styles.card}><Text style={styles.heading}>Proteção de crianças e adolescentes</Text><Text style={styles.text}>É proibido criar, solicitar, compartilhar ou facilitar qualquer conteúdo de abuso ou exploração sexual infantil. Denuncie pelo aplicativo ou procure o contato de segurança.</Text></View>
    <View style={styles.card}><Text style={styles.heading}>Fale com a equipe</Text><Text style={styles.text}>Para questões de privacidade ou segurança, entre em contato:</Text><Pressable accessibilityRole="link" onPress={() => void Linking.openURL("mailto:victor.hugo.prado.gomes@gmail.com").catch(() => Alert.alert("Não foi possível abrir o e-mail", "Envie sua mensagem para victor.hugo.prado.gomes@gmail.com."))}><Text style={styles.link}>victor.hugo.prado.gomes@gmail.com</Text></Pressable></View>
  </ScrollView></SafeAreaView>;
}
const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: theme.colors.background }, content: { padding: 22, gap: 16, paddingBottom: 40 }, title: { color: theme.colors.text, fontSize: 26, fontWeight: "800" }, card: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 18, padding: 18, gap: 10 }, heading: { color: theme.colors.text, fontSize: 17, fontWeight: "800" }, text: { color: theme.colors.textMuted, fontSize: 15, lineHeight: 22 }, link: { color: theme.colors.secondary, fontWeight: "700" } });
