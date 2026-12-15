import { useEffect, useRef } from "react";
import { Animated, Easing, Platform } from "react-native";
import { useReducedMotion } from "../../src/utils/useReducedMotion";

type EntranceAnimationOptions = {
  delay?: number;
  duration?: number;
  distance?: number;
  scaleFrom?: number;
};

export function useEntranceAnimation(options?: EntranceAnimationOptions) {
  const {
    delay = 0,
    duration = 520,
    distance = 18,
    scaleFrom = 0.98,
  } = options ?? {};

  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(distance)).current;
  const scale = useRef(new Animated.Value(scaleFrom)).current;

  useEffect(() => {
    if (reduced === null) return;
    if (reduced) {
      opacity.setValue(1);
      translateY.setValue(0);
      scale.setValue(1);
      return;
    }
    const animation = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== "web",
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== "web",
      }),
      Animated.spring(scale, {
        toValue: 1,
        delay,
        friction: 8,
        tension: 55,
        useNativeDriver: Platform.OS !== "web",
      }),
    ]);

    animation.start();

    return () => {
      animation.stop();
    };
  }, [delay, duration, opacity, reduced, scale, translateY]);

  if (reduced) return {};

  return {
    opacity,
    transform: [{ translateY }, { scale }],
  };
}
