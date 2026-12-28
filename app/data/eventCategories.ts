import type { Ionicons } from "@expo/vector-icons";

export type EncontroTipo = "esporte" | "networking" | "games" | "musica" | "cafe" | "role" | "gastronomia" | "natureza" | "cultura" | "cinema" | "danca" | "viagem" | "outros" | "mulheres";
type Category = { label: string; icon: keyof typeof Ionicons.glyphMap; color: string; cover: string };
const images = {
  sport: "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=1200&q=80",
  group: "https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1200&q=80",
  games: "https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1200&q=80",
  music: "https://images.unsplash.com/photo-1511379938547-c1f69419868d?auto=format&fit=crop&w=1200&q=80",
  coffee: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=80",
};
export const eventCategories: Record<EncontroTipo, Category> = {
  role: { label: "Rolê", icon: "sparkles-outline", color: "#668C39", cover: images.group },
  cafe: { label: "Café", icon: "cafe-outline", color: "#A56C43", cover: images.coffee },
  esporte: { label: "Esporte", icon: "football-outline", color: "#21A365", cover: images.sport },
  games: { label: "Games", icon: "game-controller-outline", color: "#B85FCF", cover: images.games },
  musica: { label: "Música", icon: "musical-notes-outline", color: "#F97316", cover: images.music },
  networking: { label: "Networking", icon: "people-outline", color: "#F26B5E", cover: images.group },
  gastronomia: { label: "Gastronomia", icon: "restaurant-outline", color: "#D27A3B", cover: images.coffee },
  natureza: { label: "Natureza", icon: "leaf-outline", color: "#42875B", cover: images.sport },
  cultura: { label: "Cultura", icon: "color-palette-outline", color: "#9857A8", cover: images.group },
  cinema: { label: "Cinema", icon: "film-outline", color: "#9E5E69", cover: images.games },
  danca: { label: "Dança", icon: "body-outline", color: "#D15C87", cover: images.music },
  viagem: { label: "Viagem", icon: "airplane-outline", color: "#387D96", cover: images.group },
  mulheres: { label: "Mulheres", icon: "people-outline", color: "#748B4A", cover: images.group },
  outros: { label: "Outros", icon: "ellipsis-horizontal-circle-outline", color: "#718073", cover: images.group },
};
export const categoryOrder = Object.keys(eventCategories) as EncontroTipo[];
export const legacyCategories: EncontroTipo[] = ["esporte", "networking", "games", "musica", "cafe"];
export function isEventCategory(value: string): value is EncontroTipo { return Object.prototype.hasOwnProperty.call(eventCategories, value); }
