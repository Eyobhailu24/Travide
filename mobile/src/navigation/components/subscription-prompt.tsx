import Ionicons from "@expo/vector-icons/Ionicons";
import { Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePalette } from "../../styles/theme";
import { useStrings } from "../../i18n/strings";
export function SubscriptionPrompt({
  open,
  close,
  subscribe,
  trial,
  price,
  until,
}: {
  open: boolean;
  close: () => void;
  subscribe: () => void;
  trial: boolean;
  price?: number;
  until?: string | null;
}) {
  const p = usePalette();
  const { t } = useStrings();
  const insets = useSafeAreaInsets();
  const days = until
    ? Math.max(
        0,
        Math.ceil((new Date(until).getTime() - Date.now()) / 86400000),
      )
    : 0;
  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      onRequestClose={close}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "#00000065",
          justifyContent: "flex-end",
          paddingBottom: Math.max(insets.bottom, 18),
          paddingHorizontal: 16,
        }}
      >
        <View
          accessibilityViewIsModal
          style={{
            backgroundColor: p.background,
            borderRadius: 30,
            padding: 25,
            gap: 18,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Ionicons name="ticket-outline" size={32} color={p.foreground} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("Close")}
              onPress={close}
              style={{ padding: 8 }}
            >
              <Ionicons name="close" size={22} color={p.muted} />
            </Pressable>
          </View>
          <Text
            style={{
              fontSize: 29,
              fontWeight: "700",
              letterSpacing: -0.8,
              color: p.foreground,
            }}
          >
            {t("Your city, unlocked.")}
          </Text>
          <Text style={{ color: p.muted, lineHeight: 23, fontSize: 15 }}>
            {trial
              ? t("{days} days left in your free trial.", { days })
              : t("Get your pass to keep finding your way around Addis.")}
          </Text>
          {price !== undefined && (
            <Text
              style={{ fontSize: 22, fontWeight: "700", color: p.foreground }}
            >
              {t("{price} birr / month", { price: price / 100 })}
            </Text>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={subscribe}
            style={{
              padding: 18,
              minHeight: 56,
              borderRadius: 18,
              backgroundColor: p.primary,
              alignItems: "center",
            }}
          >
            <Text
              style={{ color: p.onPrimary, fontSize: 16, fontWeight: "700" }}
            >
              {t("Get your pass")}
            </Text>
          </Pressable>
          {trial && (
            <Pressable
              accessibilityRole="button"
              onPress={close}
              style={{ padding: 10, alignItems: "center" }}
            >
              <Text style={{ color: p.muted, fontWeight: "600" }}>
                {t("Later")}
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}
