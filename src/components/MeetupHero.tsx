import { Ionicons } from "@expo/vector-icons";
import { Animated, StyleSheet, Text, View } from "react-native";
import { useEntranceAnimation } from "../../app/hooks/useEntranceAnimation";

const ink = "#153728";
const lime = "#D3F26D";

export function MeetupHero({ variant }: { variant: "welcome" | "discover" }) {
  const welcome = variant === "welcome";
  const artMotion = useEntranceAnimation({ delay: 100, duration: 480, distance: 10, scaleFrom: 0.92 });
  return (
    <View style={[styles.hero, !welcome && styles.compact]}>
      <Animated.View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.art, !welcome && styles.artCompact, artMotion]}>
        <View style={styles.orbit} />
        <View style={[styles.orbit, styles.innerOrbit]} />
        <View style={[styles.tile, styles.tileCoffee]}><Ionicons name="cafe-outline" color={ink} size={23} /></View>
        <View style={[styles.tile, styles.tilePeople]}><Ionicons name="people" color={ink} size={23} /></View>
        <View style={[styles.tile, styles.tileSun]}><Ionicons name="sunny-outline" color={ink} size={19} /></View>
        <View style={[styles.tile, styles.tilePin]}><Ionicons name="location-outline" color={ink} size={17} /></View>
      </Animated.View>
      <View style={styles.copy}>
        <View style={styles.kicker}><View style={styles.dot} /><Text style={styles.kickerText}>{welcome ? "FORA DA TELA" : "BORA SAIR?"}</Text></View>
        <Text accessibilityRole="header" style={[styles.title, !welcome && styles.compactTitle]}>{welcome ? "Bons rolês.\nNovas amizades." : "Encontre\nsua turma."}</Text>
        <Text style={styles.subtitle}>{welcome ? "Encontre pessoas que curtem os mesmos rolês que você." : "Descubra o que tá rolando perto de você."}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: ink, borderRadius: 28, minHeight: 208, padding: 20, justifyContent: "center", overflow: "hidden", position: "relative" },
  compact: { minHeight: 170, paddingVertical: 16 },
  copy: { gap: 9, maxWidth: "71%", zIndex: 1 },
  kicker: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", backgroundColor: "#284D39", paddingHorizontal: 9, paddingVertical: 6, borderRadius: 20 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: lime },
  kickerText: { color: lime, fontSize: 10, letterSpacing: 1.1, fontWeight: "800" },
  title: { color: "#FCFFF8", fontSize: 33, lineHeight: 36, letterSpacing: -1.3, fontWeight: "900" },
  compactTitle: { fontSize: 30, lineHeight: 32 },
  subtitle: { color: "#D7E8DA", fontSize: 13, lineHeight: 18, maxWidth: 208 },
  art: { width: 146, height: 160, position: "absolute", right: -12, bottom: 23 },
  artCompact: { bottom: 8 },
  orbit: { position: "absolute", width: 152, height: 152, borderRadius: 76, borderWidth: 1, borderColor: "#477657", left: 10, top: 4 },
  innerOrbit: { width: 112, height: 112, borderRadius: 56, left: 29, top: 24 },
  tile: { position: "absolute", alignItems: "center", justifyContent: "center" },
  tilePeople: { backgroundColor: lime, width: 54, height: 54, borderRadius: 20, left: 55, top: 56, transform: [{ rotate: "12deg" }] },
  tileCoffee: { backgroundColor: "#F4DABD", width: 44, height: 44, borderRadius: 15, left: 31, top: 11, transform: [{ rotate: "-13deg" }] },
  tileSun: { backgroundColor: "#BCDBBA", width: 36, height: 36, borderRadius: 13, left: 33, top: 110, transform: [{ rotate: "-12deg" }] },
  tilePin: { backgroundColor: "#BDD9F1", width: 30, height: 30, borderRadius: 11, left: 107, top: 27, transform: [{ rotate: "14deg" }] },
});
