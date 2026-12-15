import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { loadDiscovery, searchDiscoveryCity, useDiscovery } from "../data/discoveryStore";
import { friendsZoneTheme as theme, useThemeSettings } from "../theme";

export default function DiscoveryControls({ compact = false }: { compact?: boolean }) {
  useThemeSettings();
  const styles = createStyles();
  const discovery = useDiscovery();
  const [city, setCity] = useState(discovery.city);
  useEffect(() => setCity(discovery.city), [discovery.city]);
  const search = () => searchDiscoveryCity(city);

  return <View style={[styles.container, compact && styles.compact]}>
    {!compact && <View style={styles.heading}><View style={styles.icon}><Ionicons name="location-outline" size={18} color={theme.colors.secondary} /></View><View style={styles.headingText}><Text style={styles.title}>Explore por cidade</Text><Text style={styles.subtitle}>Encontre pessoas e experiências perto de você</Text></View></View>}
    <View style={styles.searchRow}>
      <View style={styles.inputWrap}><Ionicons name="search-outline" size={19} color={theme.colors.textMuted} /><TextInput accessibilityLabel="Buscar cidade no Brasil" placeholder="Buscar por cidade" placeholderTextColor={theme.colors.textSoft} value={city} onChangeText={setCity} onSubmitEditing={search} returnKeyType="search" style={styles.input} /></View>
      <Pressable accessibilityRole="button" accessibilityLabel="Buscar cidade" accessibilityState={{ disabled: discovery.loading }} disabled={discovery.loading} onPress={search} style={[styles.button, discovery.loading && styles.disabled]}>{discovery.loading ? <ActivityIndicator color={theme.colors.onAction} /> : <Text style={styles.buttonText}>Buscar</Text>}</Pressable>
    </View>
    {(!compact || discovery.loading) && <Text accessibilityLiveRegion="polite" style={styles.status}>{discovery.loading ? "Buscando encontros..." : `${discovery.items.length} de ${discovery.totalItems} encontros carregados`}</Text>}
    {discovery.error ? <View style={styles.message}><Text accessibilityRole="alert" style={styles.error}>{discovery.error}</Text><Pressable accessibilityRole="button" onPress={() => void loadDiscovery(discovery.failedMore)} style={styles.secondary}><Text style={styles.secondaryText}>Tentar novamente</Text></Pressable></View> : null}
    {discovery.page < discovery.totalPages && discovery.initialized ? <Pressable accessibilityRole="button" accessibilityState={{ disabled: discovery.loading }} disabled={discovery.loading} onPress={() => void loadDiscovery(true)} style={[styles.secondary, discovery.loading && styles.disabled]}><Text style={styles.secondaryText}>Carregar mais encontros</Text><Ionicons name="arrow-down" size={16} color={theme.colors.secondary} /></Pressable> : null}
  </View>;
}

function createStyles() { return StyleSheet.create({
  container: { backgroundColor: theme.colors.surface, borderRadius: 22, padding: 14, gap: 10, borderWidth: 1, borderColor: theme.colors.border },
  compact: { padding: 7, borderRadius: 19 },
  heading: { flexDirection: "row", alignItems: "center", gap: 10 },
  icon: { width: 38, height: 38, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.secondarySoft },
  headingText: { flex: 1 }, title: { color: theme.colors.text, fontSize: 14, fontWeight: "800" },
  subtitle: { color: theme.colors.textMuted, fontSize: 11, marginTop: 2 },
  searchRow: { flexDirection: "row", gap: 8 },
  inputWrap: { flex: 1, minWidth: 0, minHeight: 46, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: theme.colors.surfaceAlt, borderRadius: 14, paddingHorizontal: 12, borderWidth: 1, borderColor: theme.colors.border },
  input: { flex: 1, color: theme.colors.text, fontSize: 14, paddingVertical: 8 },
  button: { minHeight: 46, paddingHorizontal: 17, borderRadius: 14, backgroundColor: theme.colors.action, alignItems: "center", justifyContent: "center" },
  buttonText: { color: theme.colors.onAction, fontSize: 13, fontWeight: "800" }, disabled: { opacity: 0.5 },
  status: { color: theme.colors.textMuted, fontSize: 11 }, message: { gap: 8 }, error: { color: theme.colors.danger, fontSize: 12 },
  secondary: { minHeight: 42, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: theme.colors.surfaceAlt, borderRadius: 14 },
  secondaryText: { color: theme.colors.secondary, fontSize: 12, fontWeight: "700" },
}); }
