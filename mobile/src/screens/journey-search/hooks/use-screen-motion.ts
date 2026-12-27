import { useEffect, useRef } from "react";
import { AccessibilityInfo, Animated, Easing } from "react-native";

export function useScreenMotion() {
  const progress = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let active = true;
    let motion: Animated.CompositeAnimation | undefined;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (!active || reduced) return;
      progress.setValue(0);
      motion = Animated.timing(progress, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true });
      motion.start();
    });
    return () => { active = false; motion?.stop(); };
  }, [progress]);
  return { opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] };
}
