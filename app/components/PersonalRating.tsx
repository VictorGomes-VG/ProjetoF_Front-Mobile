import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import { getStarFills, type PersonalRating as Rating } from "../../src/utils/personalRating";
import { friendsZoneTheme, useThemeSettings } from "../theme";

const STAR_SIZE = 18;

export default function PersonalRating({ rating }: { rating?: Rating | null }) {
  const { currentThemeName } = useThemeSettings();
  const { textMuted } = friendsZoneTheme.colors;
  const amber = currentThemeName === "midnight" ? "#FFCD70" : "#9B5C00";
  const count = rating ? `${rating.count.toLocaleString("pt-BR")} ${rating.count === 1 ? "avaliação" : "avaliações"}` : "Ainda sem avaliações";
  const accessibleLabel = rating
    ? `Reputação: ${rating.average.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} de 5 estrelas, ${count}`
    : "Reputação: ainda sem avaliações";

  return (
    <View accessible accessibilityLabel={accessibleLabel} style={styles.row}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.stars}
      >
        {getStarFills(rating).map((fill, index) => (
          <View key={index} style={styles.star} testID="reputation-star">
            {fill < 1 && <Ionicons name="star-outline" size={STAR_SIZE} color={rating ? amber : textMuted} />}
            {fill > 0 && <View testID="reputation-fill" style={[styles.fill, { width: STAR_SIZE * fill }]}>
              <Ionicons name="star" size={STAR_SIZE} color={amber} style={styles.star} />
            </View>}
          </View>
        ))}
      </View>
      <Text accessible={false} style={[styles.caption, { color: textMuted }]}>{count}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 9, rowGap: 4 },
  stars: { flexDirection: "row", gap: 3, direction: "ltr" },
  star: { width: STAR_SIZE, height: STAR_SIZE, lineHeight: STAR_SIZE },
  fill: { position: "absolute", top: 0, left: 0, overflow: "hidden", height: STAR_SIZE },
  caption: { fontSize: 13, lineHeight: 18, flexShrink: 1 },
});
