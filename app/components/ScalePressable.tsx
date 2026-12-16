import { useRef } from "react";
import {
  Animated,
  Pressable,
  Platform,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { useReducedMotion } from "../../src/utils/useReducedMotion";

type ScalePressableProps = Omit<PressableProps, "style"> & {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  pressedScale?: number;
};

export default function ScalePressable({
  children,
  style,
  pressedScale = 0.97,
  onPressIn,
  onPressOut,
  ...props
}: ScalePressableProps) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;

  function animateTo(nextValue: number) {
    if (reduced !== false) { scale.setValue(1); return; }
    Animated.spring(scale, {
      toValue: nextValue,
      friction: 7,
      tension: 140,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }

  function handlePressIn(event: GestureResponderEvent) {
    animateTo(pressedScale);
    onPressIn?.(event);
  }

  function handlePressOut(event: GestureResponderEvent) {
    animateTo(1);
    onPressOut?.(event);
  }

  return (
    <Animated.View style={{ transform: [{ scale: reduced ? 1 : scale }] }}>
      <Pressable {...props} style={style} onPressIn={handlePressIn} onPressOut={handlePressOut}>
        {children}
      </Pressable>
    </Animated.View>
  );
}
