import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  Switch,
  Text,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { usePalette } from "../../styles/theme";
import { useStrings } from "../../i18n/strings";
import { useNotifications } from "../../notifications/notification-provider";
import { useNotificationSettings } from "./hooks/use-notification-settings";
export function NotificationSettings() {
  const p = usePalette();
  const am = useStrings().locale === "am";
  const push = useNotifications();
  const form = useNotificationSettings();
  const labels = {
    preview: am
      ? "የስልክ ማሳወቂያዎች በተጫነው የመተግበሪያ ስሪት ይገኛሉ።"
      : "Push notifications are available in the installed app build.",
    not_configured: am
      ? "የስልክ ማሳወቂያዎች ገና ዝግጁ አይደሉም።"
      : "Push notifications are not configured for this build yet.",
    granted: am ? "የስልክ ማሳወቂያዎች በርተዋል።" : "Push notifications are enabled.",
    denied: am
      ? "በስልክዎ ቅንብሮች ማሳወቂያዎችን ይፍቀዱ።"
      : "Allow notifications in your phone’s settings.",
  };
  return (
    <ScrollView
      contentContainerStyle={{ padding: 22, gap: 22, paddingBottom: 40 }}
    >
      <Text
        style={{
          fontSize: 29,
          fontWeight: "700",
          color: p.foreground,
          letterSpacing: -0.7,
        }}
      >
        {am ? "የእርስዎ ማሳወቂያዎች።" : "Stay in the know."}
      </Text>
      <View
        style={{
          padding: 20,
          borderRadius: 22,
          backgroundColor: p.surface,
          gap: 14,
        }}
      >
        <Ionicons name="notifications-outline" size={27} color={p.foreground} />
        <Text style={{ color: p.muted, lineHeight: 22 }}>
          {labels[push.pushStatus as keyof typeof labels] ??
            (am
              ? "ወቅታዊ ዝማኔዎችን በስልክዎ ያግኙ።"
              : "Get timely updates on your phone.")}
        </Text>
        {!["preview", "not_configured", "granted"].includes(
          push.pushStatus,
        ) && (
          <Pressable
            accessibilityRole="button"
            disabled={push.pushStatus === "registering"}
            onPress={() =>
              push.pushStatus === "denied"
                ? void Linking.openSettings()
                : void push.enablePush()
            }
            style={{
              alignItems: "center",
              padding: 15,
              borderRadius: 15,
              backgroundColor: p.primary,
            }}
          >
            <Text style={{ color: p.onPrimary, fontWeight: "700" }}>
              {push.pushStatus === "denied"
                ? am
                  ? "ቅንብሮችን ክፈት"
                  : "Open settings"
                : am
                  ? "ማሳወቂያዎችን አብራ"
                  : "Enable notifications"}
            </Text>
          </Pressable>
        )}
      </View>
      <Text style={{ color: p.muted, lineHeight: 21, fontSize: 13 }}>
        {am
          ? "የተረጋገጡ የመስመር ዝማኔዎች ለሁሉም ተሳፋሪዎች ይላካሉ። እነዚህ ቅንብሮች የስልክ ማሳወቂያዎችን ብቻ ይቆጣጠራሉ።"
          : "Every approved route update is added to your inbox. These preferences control push alerts."}
      </Text>
      {!form.preferences && !form.error && (
        <ActivityIndicator color={p.foreground} />
      )}
      {(
        [
          { key: "routes", en: "Routes & terminals", am: "መስመሮችና ተርሚናሎች" },
          { key: "announcements", en: "Announcements", am: "ማስታወቂያዎች" },
          { key: "account", en: "Account & subscription", am: "መለያና ደንበኝነት" },
        ] as const
      ).map((item) => (
        <View
          key={item.key}
          style={{
            flexDirection: "row",
            alignItems: "center",
            padding: 18,
            borderRadius: 19,
            backgroundColor: p.surface,
            gap: 12,
          }}
        >
          <Text style={{ flex: 1, color: p.foreground, fontWeight: "600" }}>
            {am ? item.am : item.en}
          </Text>
          <Switch
            accessibilityLabel={am ? item.am : item.en}
            disabled={!form.preferences || form.busy}
            value={form.preferences?.[item.key] ?? true}
            onValueChange={(value) => void form.change(item.key, value)}
            trackColor={{ false: p.border, true: p.location }}
          />
        </View>
      ))}
      {(form.error || push.error) && (
        <Text accessibilityRole="alert" style={{ color: p.error }}>
          {form.error || push.error}
        </Text>
      )}
    </ScrollView>
  );
}
