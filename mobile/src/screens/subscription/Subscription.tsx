import Ionicons from "@expo/vector-icons/Ionicons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Linking, Pressable, ScrollView, Text, View } from "react-native";
import type { RootStack } from "../../navigation/route-types";
import { useFloatingNavigationInset } from "../../navigation/floating-navigation-layout";
import { useStrings } from "../../i18n/strings";
import { useSession } from "../../session/session-provider";
import { usePalette } from "../../styles/theme";
import { useStoreSubscription } from "./hooks/use-store-subscription";

export function Subscription({
  navigation,
}: NativeStackScreenProps<RootStack, "Subscription">) {
  const { t: tr, locale: uiLocale } = useStrings();

  const { session } = useSession();
  const p = usePalette();
  const bottomInset = useFloatingNavigationInset();
  const am = useStrings().locale === "am";
  const store = useStoreSubscription();
  const active = session?.access.state === "active";
  const trial = session?.access.state === "trial";
  const privacy = process.env.EXPO_PUBLIC_WEBSITE_URL;
  return (
    <ScrollView
      contentContainerStyle={{
        padding: 22,
        gap: 20,
        paddingBottom: Math.max(40, bottomInset),
      }}
      showsVerticalScrollIndicator={false}
    >
      <Text
        style={{
          color: p.foreground,
          fontWeight: "700",
          fontSize: 32,
          letterSpacing: -0.8,
        }}
      >
        {tr("Your city, unlocked.")}
      </Text>
      <Text style={{ color: p.muted, fontSize: 15, lineHeight: 23 }}>
        {active
          ? tr("Your Travide pass is active.")
          : trial
            ? tr("Your seven-day free trial is active.")
            : tr("Keep finding your way around Addis.")}
      </Text>
      <View
        style={{
          backgroundColor: p.foreground,
          borderRadius: 27,
          padding: 24,
          minHeight: 180,
          justifyContent: "space-between",
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text
            style={{
              color: p.background,
              fontWeight: "700",
              fontSize: 23,
              letterSpacing: -0.7,
            }}
          >
            {tr("travide")}
            <Text style={{ color: p.location }}>.</Text>
          </Text>
          <Ionicons name="ticket-outline" color={p.background} size={29} />
        </View>
        <View style={{ gap: 5 }}>
          <Text style={{ color: p.background, fontSize: 11, letterSpacing: 2 }}>
            {tr("CITY PASS")}
          </Text>
          <Text
            style={{ color: p.background, fontSize: 26, fontWeight: "700" }}
          >
            {active
              ? tr("Ready when you are.")
              : store.price
                ? store.price + tr(" / month")
                : tr("Monthly access")}
          </Text>
        </View>
      </View>
      <View style={{ gap: 19, paddingVertical: 4 }}>
        {[
          tr("Minibus and bus journey search"),
          tr("Boarding points and transfer details"),
          tr("Reported fares and service hours"),
        ].map((label) => (
          <View
            key={label}
            style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
          >
            <Ionicons name="checkmark-circle" color={p.foreground} size={23} />
            <Text style={{ color: p.foreground, fontSize: 15, flex: 1 }}>
              {tr(label)}
            </Text>
          </View>
        ))}
      </View>
      {!active && (
        <Pressable
          accessibilityRole="button"
          disabled={!store.available || store.busy}
          onPress={() => void store.buy()}
          style={{
            minHeight: 56,
            borderRadius: 17,
            backgroundColor: p.primary,
            alignItems: "center",
            justifyContent: "center",
            opacity: store.available ? 1 : 0.45,
          }}
        >
          <Text style={{ color: p.onPrimary, fontWeight: "700", fontSize: 16 }}>
            {tr("Get your pass")}
          </Text>
        </Pressable>
      )}
      {!active && !store.price && (
        <Text style={{ color: p.muted, fontSize: 13 }}>
          {tr("The store offer is currently unavailable.")}
        </Text>
      )}
      <Pressable
        accessibilityRole="button"
        disabled={!store.canRestore || store.busy}
        onPress={() => void store.restore()}
        style={{
          minHeight: 44,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text style={{ color: p.muted, fontWeight: "600" }}>
          {tr("Restore purchase")}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => navigation.navigate("Profile")}
      >
        <Text style={{ textAlign: "center", color: p.muted }}>
          {tr("Account settings")}
        </Text>
      </Pressable>
      {privacy && (
        <Pressable
          accessibilityRole="link"
          onPress={() =>
            void Linking.openURL(privacy.replace(/\/$/, "") + "/privacy")
          }
        >
          <Text style={{ textAlign: "center", color: p.muted, fontSize: 12 }}>
            {tr("Privacy & subscription terms")}
          </Text>
        </Pressable>
      )}
      {store.message && (
        <Text accessibilityRole="alert" style={{ color: p.muted }}>
          {tr(store.message)}
        </Text>
      )}
    </ScrollView>
  );
}
