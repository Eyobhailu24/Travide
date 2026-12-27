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
  const { t: tr, locale: uiLocale } = useStrings();

  const p = usePalette();
  const am = useStrings().locale === "am";
  const push = useNotifications();
  const form = useNotificationSettings();
  const labels = {
    preview: tr("Push notifications are available in the installed app build."),
    not_configured: tr(
      "Push notifications are not configured for this build yet.",
    ),
    granted: tr("Push notifications are enabled."),
    denied: tr("Allow notifications in your phone’s settings."),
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
        {tr("Stay in the know.")}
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
            tr("Get timely updates on your phone.")}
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
                ? tr("Open settings")
                : tr("Enable notifications")}
            </Text>
          </Pressable>
        )}
      </View>
      <Text style={{ color: p.muted, lineHeight: 21, fontSize: 13 }}>
        {tr(
          "Every approved route update appears in your inbox. Choose push and email alerts below.",
        )}
      </Text>
      {!form.preferences && !form.error && (
        <ActivityIndicator color={p.foreground} />
      )}
      {(["push", "email"] as const).map((channel) => (
        <View key={channel} style={{ gap: 12 }}>
          <Text
            style={{ color: p.foreground, fontSize: 18, fontWeight: "700" }}
          >
            {tr(channel === "push" ? "Push alerts" : "Email alerts")}
          </Text>
          {(
            [
              { key: "routes", label: "Routes & terminals" },
              { key: "announcements", label: "Announcements" },
              { key: "account", label: "Account & subscription" },
            ] as const
          ).map((item) => {
            const key = (
              channel === "email" ? `email_${item.key}` : item.key
            ) as keyof import("../../api/notifications").NotificationPreferences;
            return (
              <View
                key={key}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  padding: 18,
                  borderRadius: 19,
                  backgroundColor: p.surface,
                  gap: 12,
                }}
              >
                <Text
                  style={{ flex: 1, color: p.foreground, fontWeight: "600" }}
                >
                  {tr(item.label)}
                </Text>
                <Switch
                  accessibilityLabel={
                    tr(item.label) +
                    ", " +
                    tr(channel === "push" ? "Push alerts" : "Email alerts")
                  }
                  disabled={!form.preferences || form.busy}
                  value={form.preferences?.[key] ?? true}
                  onValueChange={(value) => void form.change(key, value)}
                  trackColor={{ false: p.border, true: p.location }}
                />
              </View>
            );
          })}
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
