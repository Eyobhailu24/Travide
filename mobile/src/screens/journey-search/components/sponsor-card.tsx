import { memo, useEffect, useState } from "react";
import {
  ImageBackground,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { SponsorAd } from "../../../api/content";
import { publicAssetUrl } from "../../../api/client";
import { localize } from "../../../i18n/catalog";
import { useStrings } from "../../../i18n/strings";
import { usePalette } from "../../../styles/theme";

export const SponsorCard = memo(function SponsorCard({
  ad,
  width,
  height,
}: {
  ad: SponsorAd;
  width: number;
  height: number;
}) {
  const p = usePalette();
  const { t, copy, locale } = useStrings();
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [ad]);
  const title = localize(ad, "title", locale);
  const linked = Boolean(ad.url && /^https:\/\//i.test(ad.url));
  return (
    <Pressable
      accessibilityRole={linked ? "link" : undefined}
      accessible
      accessibilityLabel={`${copy.sponsored}. ${title}`}
      accessibilityHint={linked ? t("Open sponsor website") : undefined}
      disabled={!linked}
      onPress={() => {
        if (linked && ad.url)
          void Linking.openURL(ad.url).catch(() => undefined);
      }}
      style={{
        width,
        height,
        borderRadius: 24,
        overflow: "hidden",
        backgroundColor: p.surface,
      }}
    >
      {ad.image && !failed && (
        <ImageBackground
          key={ad.image}
          source={{ uri: publicAssetUrl(ad.image) }}
          resizeMode="cover"
          resizeMethod="resize"
          onError={() => setFailed(true)}
          style={StyleSheet.absoluteFill}
        />
      )}
      <View
        style={[StyleSheet.absoluteFill, { justifyContent: "flex-end" }]}
        pointerEvents="none"
      >
        <View
          style={{
            padding: 20,
            gap: 6,
            backgroundColor: ad.image && !failed ? "#00000090" : "#141414",
          }}
        >
          <Text style={{ color: "#eeeeee", fontSize: 12, fontWeight: "500" }}>
            {copy.sponsored}
          </Text>
          <Text
            numberOfLines={3}
            style={{
              color: "#ffffff",
              fontSize: 22,
              fontWeight: "700",
              letterSpacing: -0.4,
              lineHeight: 28,
            }}
          >
            {title}
          </Text>
        </View>
      </View>
    </Pressable>
  );
});
