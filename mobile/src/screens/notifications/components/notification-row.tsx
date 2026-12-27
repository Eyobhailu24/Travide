import { localize } from "../../../i18n/catalog";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, Text, View } from "react-native";
import { usePalette } from "../../../styles/theme";
import { useStrings } from "../../../i18n/strings";
import type { AppNotification } from "../../../api/notifications";
export function NotificationRow({
  item,
  onOpen,
  onLongPress,
}: {
  item: AppNotification;
  onOpen: () => void;
  onLongPress: () => void;
}) {
  const { t: tr, locale: uiLocale } = useStrings();

  const p = usePalette();
  const am = useStrings().locale === "am";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        localize(item, "title", uiLocale) +
        (item.read_at ? "" : " · " + tr("Unread"))
      }
      onPress={onOpen}
      onLongPress={onLongPress}
      style={({ pressed }) => ({
        padding: 18,
        borderRadius: 22,
        backgroundColor: p.surface,
        opacity: pressed ? 0.7 : 1,
        flexDirection: "row",
        gap: 13,
      })}
    >
      <View
        style={{
          height: 42,
          width: 42,
          borderRadius: 15,
          backgroundColor: p.background,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons
          name={
            item.category === "routes"
              ? "bus-outline"
              : item.category === "account"
                ? "person-outline"
                : "megaphone-outline"
          }
          size={22}
          color={p.foreground}
        />
      </View>
      <View style={{ flex: 1, gap: 7 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text
            numberOfLines={2}
            style={{
              flex: 1,
              color: p.foreground,
              fontWeight: item.read_at ? "500" : "700",
              fontSize: 16,
            }}
          >
            {localize(item, "title", uiLocale)}
          </Text>
          {!item.read_at && (
            <View
              style={{
                height: 7,
                width: 7,
                borderRadius: 4,
                backgroundColor: p.location,
              }}
            />
          )}
        </View>
        <Text
          numberOfLines={2}
          style={{ color: p.muted, lineHeight: 20, fontSize: 13 }}
        >
          {localize(item, "body", uiLocale)}
        </Text>
        <Text style={{ color: p.muted, fontSize: 11 }}>
          {new Date(item.created_at).toLocaleDateString(tr("en-GB"))}
        </Text>
      </View>
    </Pressable>
  );
}
