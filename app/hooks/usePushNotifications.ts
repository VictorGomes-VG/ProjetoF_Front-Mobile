import { useEffect } from "react";
import { AppState, Platform } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { router } from "expo-router";
import { markNoticeRead, registerPushDevice } from "../services/friendZoneApi";

const guid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function usePushNotifications(sessionToken: string | null) {
  useEffect(() => {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!sessionToken || !projectId || Constants.executionEnvironment === ExecutionEnvironment.StoreClient || Platform.OS === "web") return;
    let active = true;
    let responseSubscription: { remove: () => void } | undefined;
    let tokenSubscription: { remove: () => void } | undefined;
    let appSubscription: { remove: () => void } | undefined;
    let retryTimer: ReturnType<typeof setInterval> | undefined;
    void (async () => {
      try {
        const notifications = await import("expo-notifications");
        if (!active) return;
        notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });
        if (Platform.OS === "android") await notifications.setNotificationChannelAsync("default", { name: "Encontros", importance: notifications.AndroidImportance.DEFAULT });
        const permissions = await notifications.getPermissionsAsync();
        const permission = permissions.granted ? permissions : await notifications.requestPermissionsAsync();
        if (!permission.granted || !active) return;
        let registering = false;
        const register = async () => {
          if (registering || !active) return;
          registering = true;
          try { const value = (await notifications.getExpoPushTokenAsync({ projectId })).data; if (active) await registerPushDevice(value, sessionToken); } catch { /* retry later */ } finally { registering = false; }
        };
        await register();
        if (!active) return;
        tokenSubscription = notifications.addPushTokenListener(() => void register());
        appSubscription = AppState.addEventListener("change", (state) => { if (state === "active") void register(); });
        retryTimer = setInterval(() => { if (AppState.currentState === "active") void register(); }, 300000);
        const open = (response: import("expo-notifications").NotificationResponse) => {
          const data = response.notification.request.content.data;
          const eventId = data?.eventId, noticeId = data?.noticeId;
          if (typeof eventId !== "string" || !guid.test(eventId)) return;
          if (typeof noticeId === "string" && guid.test(noticeId)) void markNoticeRead(noticeId).catch(() => {});
          router.push({ pathname: "/detalhes", params: { id: eventId } });
        };
        responseSubscription = notifications.addNotificationResponseReceivedListener(open);
        const last = await notifications.getLastNotificationResponseAsync();
        if (active && last) { open(last); await notifications.clearLastNotificationResponseAsync(); }
      } catch { /* Expo Go or an unconfigured build: in-app notices remain available */ }
    })();
    return () => { active = false; responseSubscription?.remove(); tokenSubscription?.remove(); appSubscription?.remove(); if (retryTimer) clearInterval(retryTimer); };
  }, [sessionToken]);
}
