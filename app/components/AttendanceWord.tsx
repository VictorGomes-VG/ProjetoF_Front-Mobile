import { useCallback, useState } from "react";
import { Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { getAttendance } from "../services/friendZoneApi";
import { friendsZoneTheme as theme } from "../theme";

export default function AttendanceWord({ eventId }: { eventId: string }) {
  const [word, setWord] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  useFocusEffect(useCallback(() => { let active = true; setWord(null); setPending(false); void getAttendance(eventId).then((result) => { if (active && result.confirmed) { setWord(result.word); setPending(result.wordPending); } }).catch(() => {}); return () => { active = false; }; }, [eventId]));
  return word ? <Text accessibilityLabel={`Palavra do encontro: ${word}`} style={{ color: theme.colors.text, fontWeight: "700", marginHorizontal: 24, marginVertical: 8 }}>Palavra do encontro: {word}</Text> : pending ? <Text style={{ color: theme.colors.textMuted, marginHorizontal: 24, marginVertical: 8 }}>O anfitrião ainda não definiu a palavra do encontro.</Text> : null;
}
