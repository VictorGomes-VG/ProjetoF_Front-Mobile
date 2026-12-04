import { Pressable, Text, TextInput, View } from "react-native";
import { friendsZoneTheme } from "../theme";
import { isSingleEventEmoji } from "../utils/eventEmoji";

export const eventPinEmojis = ["📍", "☕", "⚽", "🏐", "🏀", "🎾", "🏃", "🚴", "🥾", "🎲", "🎮", "🎵", "🎤", "🎸", "🎬", "📚", "🎨", "🍕", "🍻", "💬", "💻", "🐶", "🌳", "🧘"];

export default function EventEmojiPicker({ value, onChange }: { value: string; onChange: (emoji: string) => void }) {
  return <View style={{ gap: 10 }}>
    <Text style={{ color: friendsZoneTheme.colors.text }}>Toque no campo e use o botão de emojis do teclado do celular.</Text>
    <TextInput accessibilityLabel="Emoji do pin" value={value} onChangeText={onChange} placeholder="📍" maxLength={64} autoCorrect={false} autoCapitalize="none" selectTextOnFocus style={{ fontSize: 32, textAlign: "center", minHeight: 60, borderWidth: 1, borderRadius: 14, borderColor: friendsZoneTheme.colors.border, backgroundColor: friendsZoneTheme.colors.surface, color: friendsZoneTheme.colors.text }} />
    {!isSingleEventEmoji(value) ? <Text accessibilityRole="alert">Escolha apenas um emoji, sem texto ou outros emojis.</Text> : null}
    <Text style={{ color: friendsZoneTheme.colors.text }}>Sugestões rápidas</Text>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {eventPinEmojis.map((emoji) => <Pressable key={emoji} accessibilityRole="button" accessibilityLabel={`Usar emoji ${emoji}`} accessibilityState={{ selected: emoji === value }} onPress={() => onChange(emoji)} style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center", borderRadius: 14, borderWidth: emoji === value ? 2 : 1, borderColor: emoji === value ? friendsZoneTheme.colors.primary : friendsZoneTheme.colors.border, backgroundColor: friendsZoneTheme.colors.surface }}>
        <Text style={{ fontSize: 26 }}>{emoji}</Text>
      </Pressable>)}
    </View>
    <Text accessibilityLabel={`Prévia do pin ${isSingleEventEmoji(value) ? value : "📍"}`} style={{ fontSize: 30, alignSelf: "center" }}>{isSingleEventEmoji(value) ? value : "📍"}</Text>
  </View>;
}
