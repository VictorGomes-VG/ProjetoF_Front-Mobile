import { useEffect, useState } from "react";
import { AccessibilityInfo, Platform } from "react-native";

export function useReducedMotion() {
  const [reduced, setReduced] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    const update = (value: boolean) => { if (active) setReduced(value); };
    if (Platform.OS === "web" && typeof window !== "undefined" && typeof window.matchMedia === "function") {
      const query = window.matchMedia("(prefers-reduced-motion: reduce)");
      const onChange = (event: MediaQueryListEvent) => update(event.matches);
      update(query.matches);
      query.addEventListener?.("change", onChange);
      return () => { active = false; query.removeEventListener?.("change", onChange); };
    }
    let emitted = false;
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (value) => {
      emitted = true;
      update(value);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (!emitted) update(value);
    }).catch(() => { if (!emitted) update(true); });
    return () => { active = false; subscription.remove(); };
  }, []);

  return reduced;
}
