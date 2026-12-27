import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Keyboard,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import { usePalette } from "../styles/theme";
import { useThemePreference } from "../styles/appearance";
import { useStrings } from "../i18n/strings";
import { useFloatingNavigationLayout } from "./floating-navigation-layout";
import type { RootStack } from "./route-types";

const items = [
  {
    route: "JourneySearch",
    icon: "home-outline",
    selected: "home",
    label: "Home",
    am: "መነሻ",
  },
  {
    route: "Routes",
    icon: "compass-outline",
    selected: "compass",
    label: "Routes",
    am: "መስመሮች",
  },
  {
    route: "Subscription",
    icon: "ticket-outline",
    selected: "ticket",
    label: "My pass",
    am: "ደንበኝነት",
  },
  {
    route: "Profile",
    icon: "person-outline",
    selected: "person",
    label: "Account",
    am: "መለያ",
  },
] as const;

export function BottomNavigation({
  active,
  navigate,
  reducedMotion,
}: {
  active: string;
  navigate: (screen: keyof RootStack) => void;
  reducedMotion: boolean;
}) {
  const { t: tr, locale: uiLocale } = useStrings();

  const colors = usePalette();
  const night = useThemePreference().dark;
  const layout = useFloatingNavigationLayout();
  const am = useStrings().locale === "am";
  const [keyboardVisible, setKeyboardVisible] = useState(() =>
    Keyboard.isVisible(),
  );
  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.route === active),
  );
  const tabWidth = Math.max(0, (layout.width - 14) / items.length);
  const indicator = useRef(new Animated.Value(activeIndex * tabWidth)).current;
  const previousWidth = useRef(tabWidth);

  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      () => setKeyboardVisible(true),
    );
    const hide = Keyboard.addListener("keyboardDidHide", () =>
      setKeyboardVisible(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(() => {
    const target = activeIndex * tabWidth;
    indicator.stopAnimation();
    if (reducedMotion || previousWidth.current !== tabWidth) {
      indicator.setValue(target);
      previousWidth.current = tabWidth;
      return;
    }
    const animation = Animated.spring(indicator, {
      toValue: target,
      stiffness: 230,
      damping: 24,
      mass: 0.8,
      overshootClamping: true,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [activeIndex, tabWidth, reducedMotion, indicator]);

  if (keyboardVisible) return null;

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: layout.left,
        right: layout.right,
        bottom: layout.bottom,
        alignItems: "center",
        zIndex: 20,
      }}
    >
      <View
        accessibilityRole="tablist"
        accessibilityLabel={tr("Main navigation")}
        style={{
          width: layout.width,
          height: layout.height,
          padding: 6,
          flexDirection: "row",
          borderRadius: 999,
          borderWidth: 1,
          borderColor: night ? "#ffffff1c" : "#00000012",
          backgroundColor: colors.background,
          shadowColor: "#000000",
          shadowOffset: { width: 0, height: 5 },
          shadowOpacity: night ? 0.28 : 0.1,
          shadowRadius: 16,
          elevation: 8,
        }}
      >
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 7,
            bottom: 7,
            left: 7,
            width: tabWidth,
            borderRadius: 999,
            backgroundColor: colors.surface,
            transform: [{ translateX: indicator }],
          }}
        />
        {items.map((item) => {
          const selected = active === item.route;
          const label = tr(item.label);
          const color = selected ? colors.foreground : colors.muted;
          return (
            <Pressable
              key={item.route}
              accessibilityRole="tab"
              accessibilityLabel={tr(label)}
              accessibilityState={{ selected }}
              onPress={() => {
                if (!selected) navigate(item.route);
              }}
              style={({ pressed }) => ({
                flex: 1,
                minHeight: 48,
                alignItems: "center",
                justifyContent: "center",
                paddingHorizontal: 2,
                gap: 3,
                borderRadius: 999,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Ionicons
                name={selected ? item.selected : item.icon}
                size={24}
                color={color}
              />
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={1.4}
                style={{
                  color,
                  fontWeight: selected ? "700" : "500",
                  fontSize: am ? 11 : 12,
                }}
              >
                {tr(label)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
