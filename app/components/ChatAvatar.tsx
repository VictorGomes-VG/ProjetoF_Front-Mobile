import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { mediaUrl } from "../services/friendZoneApi";

export default function ChatAvatar({ isEvent, photoId, size = 49 }: { isEvent: boolean; photoId?: string | null; size?: number }) {
  const [failedId, setFailedId] = useState<string | null>(null);
  const showPhoto = !isEvent && !!photoId && failedId !== photoId;
  return <View style={[styles.avatar, { width: size, height: size, borderRadius: Math.round(size * 0.34), backgroundColor: isEvent ? "#214B32" : "#E6F5D5" }]}>
    {showPhoto ? <Image accessibilityIgnoresInvertColors source={{ uri: mediaUrl(photoId) }} onError={() => setFailedId(photoId)} style={styles.image} /> : <Ionicons name={isEvent ? "people" : "person"} size={Math.round(size * 0.45)} color={isEvent ? "#C7FA3D" : "#315E31"} />}
  </View>;
}
const styles = StyleSheet.create({ avatar: { alignItems: "center", justifyContent: "center", overflow: "hidden" }, image: { width: "100%", height: "100%" } });
