import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, Text, View } from "react-native";
import { usePalette } from "../../../styles/theme";
import { useStrings } from "../../../i18n/strings";
import { useSession } from "../../../session/session-provider";
import { usePassOffer } from "../hooks/use-pass-offer";
export function PassOfferCard({ open }: { open: () => void }) {
  const { session } = useSession();
  const p = usePalette();
  const { t } = useStrings();
  const offer = usePassOffer();
  if (
    !session ||
    !["trial", "subscription_required"].includes(session.access.state)
  )
    return null;
  const days = session.access.until
    ? Math.max(
        0,
        Math.ceil(
          (new Date(session.access.until).getTime() - Date.now()) / 86400000,
        ),
      )
    : 0;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={open}
      style={{
        marginHorizontal: 22,
        marginTop: 24,
        padding: 21,
        borderRadius: 24,
        backgroundColor: p.surface,
        gap: 16,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Ionicons name="ticket-outline" size={29} color={p.foreground} />
        <Text
          style={{
            color: p.foreground,
            fontSize: 20,
            fontWeight: "700",
            flex: 1,
            letterSpacing: -0.5,
          }}
        >
          {t("Your Travide pass")}
        </Text>
        <Ionicons name="arrow-forward" size={22} color={p.foreground} />
      </View>
      <Text style={{ color: p.muted, lineHeight: 21 }}>
        {session.access.state === "trial"
          ? t("{days} days left in your free trial.", { days })
          : t("Your trial has ended.")}
      </Text>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <Text style={{ color: p.foreground, fontWeight: "600" }}>
          {offer
            ? t("{price} birr / month", { price: offer.default_minor / 100 })
            : t("Monthly access")}
        </Text>
        <View
          style={{
            paddingHorizontal: 15,
            paddingVertical: 10,
            borderRadius: 13,
            backgroundColor: p.primary,
          }}
        >
          <Text style={{ color: p.onPrimary, fontWeight: "700" }}>
            {t("Get your pass")}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
