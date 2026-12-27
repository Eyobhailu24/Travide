import { localize } from "../../../i18n/catalog";
import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  Linking,
  Pressable,
  Text,
  View,
} from "react-native";

import { publicAssetUrl } from "../../../api/client";
import { useStrings } from "../../../i18n/strings";
import { useHomeContent } from "../../../styles/appearance";
import { usePalette } from "../../../styles/theme";

export function SponsorAds() {
  const { t: tr, locale: uiLocale } = useStrings();

  const { ads } = useHomeContent();
  const { copy, locale } = useStrings();
  const palette = usePalette();
  if (!ads.length) return null;
  return (
    <View style={{ gap: 8 }}>
      {ads.map((ad) => (
        <Pressable
          key={ad.id}
          accessibilityRole={ad.url ? "link" : undefined}
          disabled={!ad.url}
          onPress={() => {
            if (ad.url) void Linking.openURL(ad.url).catch(() => undefined);
          }}
          style={{
            padding: 13,
            borderColor: palette.border,
            backgroundColor: palette.surface,
            borderWidth: 1,
            borderRadius: 16,
            gap: 6,
          }}
        >
          {ad.image && (
            <Image
              source={{ uri: publicAssetUrl(ad.image) }}
              style={{ width: "100%", height: 125, borderRadius: 10 }}
            />
          )}
          <Text style={{ color: palette.muted, fontSize: 12 }}>
            {copy.sponsored}
          </Text>
          <Text style={{ color: palette.foreground, fontWeight: "600" }}>
            {localize(ad, "title", uiLocale)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function SeasonalEffect() {
  const effect = useHomeContent().appearance?.effect;
  const [reduced, setReduced] = useState(true);
  const motion = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduced,
    );
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (reduced || !effect || effect === "none") return;
    const loop = Animated.loop(
      Animated.timing(motion, {
        toValue: 1,
        duration: 3600,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => {
      loop.stop();
      motion.setValue(0);
    };
  }, [effect, reduced, motion]);
  if (reduced || !effect || effect === "none") return null;
  return (
    <View
      pointerEvents="none"
      accessible={false}
      style={{ height: 26, overflow: "hidden" }}
    >
      <Animated.Text
        style={{
          position: "absolute",
          right: 10,
          color: effect === "snow" ? "#5595ba" : "#a76e24",
          opacity: motion.interpolate({
            inputRange: [0, 0.45, 1],
            outputRange: [0, 0.7, 0],
          }),
          transform: [
            {
              translateY: motion.interpolate({
                inputRange: [0, 1],
                outputRange: [-8, 18],
              }),
            },
          ],
          letterSpacing: 14,
        }}
      >
        {effect === "snow" ? "❄ · ❄" : "◆ · ◆"}
      </Animated.Text>
    </View>
  );
}
