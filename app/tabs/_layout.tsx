import { useEffect, useRef } from "react";
import { Animated, Platform, Text, View } from "react-native";
import { Redirect, Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuthSession } from "../data/authStore";
import { friendsZoneTheme, useThemeSettings } from "../theme";
import { useReducedMotion } from "../../src/utils/useReducedMotion";
import { useUnreadNotices } from "../hooks/useUnreadNotices";
import { usePushNotifications } from "../hooks/usePushNotifications";

export const unstable_settings = {
  initialRouteName: "buscar",
};

function TabIcon({
  focused,
  color,
  size,
  activeName,
  inactiveName,
}: {
  focused: boolean;
  color: string;
  size: number;
  activeName: keyof typeof Ionicons.glyphMap;
  inactiveName: keyof typeof Ionicons.glyphMap;
}) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(focused ? 1 : 0.92)).current;
  const translateY = useRef(new Animated.Value(focused ? -1 : 0)).current;

  useEffect(() => {
    if (reduced !== false) { scale.setValue(1); translateY.setValue(0); return; }
    const animation = Animated.parallel([
      Animated.spring(scale, {
        toValue: focused ? 1.06 : 0.92,
        friction: 7,
        tension: 150,
        useNativeDriver: Platform.OS !== "web",
      }),
      Animated.spring(translateY, {
        toValue: focused ? -1 : 0,
        friction: 8,
        tension: 140,
        useNativeDriver: Platform.OS !== "web",
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [focused, reduced, scale, translateY]);

  return (
    <Animated.View style={{ transform: [{ scale }, { translateY }] }}>
      <View style={{ minWidth: 39, height: 24, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: focused ? friendsZoneTheme.colors.secondarySoft : "transparent" }}><Ionicons name={focused ? activeName : inactiveName} size={Math.min(19, size)} color={color} /></View>
    </Animated.View>
  );
}

export default function Layout() {
  useThemeSettings();
  const session = useAuthSession();
  const unread = useUnreadNotices();
  usePushNotifications(session.accessToken);

  if (!session.isInitialized) {
    return null;
  }

  if (!session.user) {
    return <Redirect href="/login" />;
  }

  return (
    <Tabs
      initialRouteName="buscar"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: friendsZoneTheme.colors.secondary,
        tabBarInactiveTintColor: friendsZoneTheme.colors.textMuted,
        tabBarLabel: ({ color, focused, children }) => (
          <Text numberOfLines={1} style={{ color, fontSize: 10, lineHeight: 14, fontWeight: focused ? "800" : "600", textAlign: "center" }}>{children}</Text>
        ),
        tabBarItemStyle: { borderRadius: 12 },
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          position: "absolute",
          left: 12,
          right: 12,
          bottom: 12,
          height: 66,
          borderWidth: 1,
          borderColor: friendsZoneTheme.colors.border,
          borderRadius: 22,
          paddingBottom: 6,
          paddingTop: 5,
          backgroundColor: friendsZoneTheme.colors.surface,
          elevation: 10,
          shadowColor: friendsZoneTheme.shadows.card.shadowColor,
          shadowOpacity: 0.14,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 4 },
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Explorar",
          tabBarIcon: ({ color, size, focused }) => (
            <TabIcon focused={focused} color={color} size={size} activeName="compass" inactiveName="compass-outline" />
          ),
        }}
      />
      <Tabs.Screen
        name="locais"
        options={{
          title: "Encontros",
          tabBarBadge: unread > 0 ? (unread > 99 ? "99+" : unread) : undefined,
          tabBarIcon: ({ color, size, focused }) => (
            <TabIcon focused={focused} color={color} size={size} activeName="calendar" inactiveName="calendar-outline" />
          ),
        }}
      />
      <Tabs.Screen
        name="buscar"
        options={{
          title: "Mapa",
          tabBarIcon: ({ color, size, focused }) => (
            <TabIcon focused={focused} color={color} size={size} activeName="map" inactiveName="map-outline" />
          ),
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          title: "Perfil",
          tabBarIcon: ({ color, size, focused }) => (
            <TabIcon
              focused={focused}
              color={color}
              size={size}
              activeName="person-circle"
              inactiveName="person-circle-outline"
            />
          ),
        }}
      />
      <Tabs.Screen
        name="friends"
        options={{
          title: "Friends",
          tabBarIcon: ({ color, size, focused }) => (
            <TabIcon focused={focused} color={color} size={size} activeName="people" inactiveName="people-outline" />
          ),
        }}
      />
      <Tabs.Screen
        name="menu"
        options={{
          href: null,
          title: "Menu",
          tabBarIcon: ({ color, size, focused }) => (
            <TabIcon focused={focused} color={color} size={size} activeName="menu" inactiveName="menu-outline" />
          ),
        }}
      />
    </Tabs>
  );
}
