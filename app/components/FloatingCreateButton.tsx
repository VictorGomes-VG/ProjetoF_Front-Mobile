import { Animated, StyleSheet, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { friendsZoneTheme, useThemeSettings } from "../theme";
import { useEntranceAnimation } from "../hooks/useEntranceAnimation";
import ScalePressable from "./ScalePressable";

export default function FloatingCreateButton() {
  useThemeSettings();
  const colors = friendsZoneTheme.colors;
  const motion = useEntranceAnimation({ delay: 130, duration: 350, distance: 8 });
  return (
    <Animated.View style={[styles.wrap, motion]}>
      <ScalePressable accessibilityRole="button" style={[styles.button, friendsZoneTheme.shadows.card, { backgroundColor: colors.action }]} onPress={() => router.push("/criar-encontro")} pressedScale={0.95}>
        <Ionicons name="add" size={20} color={colors.onAction} />
        <Text style={[styles.text, { color: colors.onAction }]}>Criar encontro</Text>
      </ScalePressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", right: 16, bottom: 88 },
  button: { minHeight: 50, borderRadius: 999, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 6 },
  text: { fontWeight: "800", fontSize: 13 },
});
