import { localize } from "../../../i18n/catalog";
import { Image, Linking, Pressable, Text, View } from "react-native";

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
