import { localize } from "../../i18n/catalog";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStack } from "../../navigation/route-types";
import { usePalette } from "../../styles/theme";
import { useStrings } from "../../i18n/strings";
import { useSession } from "../../session/session-provider";
import { useNotificationDetail } from "./hooks/use-notification-detail";
export function NotificationDetail({
  route,
  navigation,
}: NativeStackScreenProps<RootStack, "NotificationDetail">) {
  const { t: tr, locale: uiLocale } = useStrings();

  const p = usePalette();
  const am = useStrings().locale === "am";
  const { session } = useSession();
  const { item, error, loading, retry } = useNotificationDetail(
    route.params.id,
  );
  function openTarget() {
    if (!item) return;
    if (item.target_kind === "account") navigation.navigate("Profile");
    else if (session?.access.state === "verification_required")
      navigation.navigate("ContactVerification");
    else if (
      !session?.access.search_allowed ||
      item.target_kind === "subscription"
    )
      navigation.navigate("Subscription");
    else if (item.target_kind === "route" && item.target_id)
      navigation.navigate("RouteDetails", { id: item.target_id });
    else if (item.target_kind === "terminal" && item.target_id)
      navigation.navigate("TerminalDetails", { id: item.target_id });
  }
  return (
    <ScrollView
      contentContainerStyle={{ padding: 24, gap: 22, paddingBottom: 45 }}
    >
      {loading && !item && <ActivityIndicator color={p.foreground} />}
      {error && (
        <View style={{ gap: 12 }}>
          <Text
            accessibilityRole="alert"
            style={{ color: p.error, lineHeight: 22 }}
          >
            {error}
          </Text>
          <Pressable accessibilityRole="button" onPress={() => void retry()}>
            <Text style={{ color: p.foreground, fontWeight: "600" }}>
              {tr("Try again")}
            </Text>
          </Pressable>
        </View>
      )}
      {item && (
        <>
          <View
            style={{
              height: 62,
              width: 62,
              borderRadius: 21,
              backgroundColor: p.surface,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons
              name="notifications-outline"
              size={29}
              color={p.foreground}
            />
          </View>
          <Text
            style={{
              color: p.foreground,
              fontSize: 29,
              fontWeight: "700",
              letterSpacing: -0.7,
            }}
          >
            {localize(item, "title", uiLocale)}
          </Text>
          <Text style={{ color: p.muted, fontSize: 12 }}>
            {new Date(item.created_at).toLocaleString(tr("en-GB"))}
          </Text>
          <Text style={{ color: p.foreground, fontSize: 16, lineHeight: 27 }}>
            {localize(item, "body", uiLocale)}
          </Text>
          {["route", "terminal", "subscription", "account"].includes(
            item.target_kind,
          ) && (
            <Pressable
              accessibilityRole="button"
              onPress={openTarget}
              style={{
                backgroundColor: p.primary,
                padding: 18,
                borderRadius: 18,
                alignItems: "center",
              }}
            >
              <Text style={{ color: p.onPrimary, fontWeight: "700" }}>
                {tr("View details")}
              </Text>
            </Pressable>
          )}
          {item.destination_url &&
            /^https?:\/\//i.test(item.destination_url) && (
              <Pressable
                accessibilityRole="link"
                onPress={() =>
                  void Linking.openURL(item.destination_url!).catch(
                    () => undefined,
                  )
                }
                style={{
                  padding: 18,
                  borderRadius: 18,
                  backgroundColor: p.surface,
                  alignItems: "center",
                }}
              >
                <Text style={{ color: p.foreground, fontWeight: "600" }}>
                  {tr("Open link")}
                </Text>
              </Pressable>
            )}
        </>
      )}
    </ScrollView>
  );
}
