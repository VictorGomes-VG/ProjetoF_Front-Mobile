import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useAuthSession } from "../data/authStore";
import { fetchNotices } from "../services/friendZoneApi";

export function useUnreadNotices() {
  const { accessToken } = useAuthSession();
  const [count, setCount] = useState(0);
  useFocusEffect(useCallback(() => {
    let active = true;
    setCount(0);
    if (!accessToken) return () => { active = false; };
    const refresh = () => { void fetchNotices().then((notices) => { if (active) setCount(notices.filter((notice) => !notice.readAtUtc).length); }).catch(() => {}); };
    refresh();
    const timer = setInterval(refresh, 30000);
    const subscription = AppState.addEventListener("change", (state) => { if (state === "active") refresh(); });
    return () => { active = false; clearInterval(timer); subscription.remove(); };
  }, [accessToken]));
  useEffect(() => { if (!accessToken) setCount(0); }, [accessToken]);
  return count;
}
