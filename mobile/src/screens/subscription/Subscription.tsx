import { useState } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import type { RootStack } from "../../navigation/route-types";
import { useFloatingNavigationInset } from "../../navigation/floating-navigation-layout";
import { useStrings } from "../../i18n/strings";
import { localize } from "../../i18n/catalog";
import { useSession } from "../../session/session-provider";
import { usePalette } from "../../styles/theme";
import { useStoreSubscription } from "./hooks/use-store-subscription";
import { useChapaCheckout } from "./hooks/use-chapa-checkout";
import { SeasonalBackground } from "./components/seasonal-background";
export function Subscription({
  navigation,
  route,
}: NativeStackScreenProps<RootStack, "Subscription">) {
  const [closing, setClosing] = useState(false);
  const { session } = useSession();
  const p = usePalette();
  const { t, locale } = useStrings();
  const inset = useFloatingNavigationInset();
  const store = useStoreSubscription();
  const chapa = useChapaCheckout(route.params?.checkoutReference);
  const active = session?.access.state === "active";
  const trial = session?.access.state === "trial";
  const staff = session?.access.state === "staff";
  const privacy = process.env.EXPO_PUBLIC_WEBSITE_URL;
  const price = chapa.pending
    ? chapa.pending.amount_minor / 100
    : chapa.plan
      ? chapa.plan.default_minor / 100
      : undefined;
  const unavailable =
    !chapa.plan?.web_enabled && !store.available && !chapa.pending;
  const button = (
    label: string,
    onPress: () => void,
    disabled = false,
    strong = false,
  ) => (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={{
        minHeight: strong ? 56 : 48,
        borderRadius: 17,
        alignItems: "center",
        justifyContent: "center",
        padding: 15,
        backgroundColor: strong ? p.primary : p.surface,
        opacity: disabled ? 0.45 : 1,
      }}
    >
      <Text
        style={{
          color: strong ? p.onPrimary : p.foreground,
          fontWeight: "700",
          fontSize: 15,
        }}
      >
        {t(label)}
      </Text>
    </Pressable>
  );
  return (
    <View style={{ flex: 1, backgroundColor: p.background }}>
      <SeasonalBackground />
      <ScrollView
        contentContainerStyle={{
          padding: 22,
          gap: 20,
          paddingBottom: Math.max(40, inset),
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
          {t("Your city, unlocked.")}
        </Text>
        <Text style={{ color: p.muted, fontSize: 15, lineHeight: 23 }}>
          {t(
            active
              ? "Your Travide pass is active."
              : staff
                ? "Your account already has access."
                : trial
                  ? "Your seven-day free trial is active."
                  : "Keep finding your way around Addis.",
          )}
        </Text>
        <View
          style={{
            backgroundColor: p.foreground,
            borderRadius: 27,
            padding: 24,
            minHeight: 190,
            justifyContent: "space-between",
            gap: 26,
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
              travide<Text style={{ color: p.location }}>.</Text>
            </Text>
            <Ionicons name="ticket-outline" color={p.background} size={29} />
          </View>
          <View style={{ gap: 6 }}>
            <Text
              style={{ color: p.background, fontSize: 11, letterSpacing: 2 }}
            >
              {t("CITY PASS")}
            </Text>
            <Text
              style={{ color: p.background, fontSize: 26, fontWeight: "700" }}
            >
              {active || staff
                ? t("Ready when you are.")
                : price !== undefined
                  ? t("{price} birr / month", {
                      price: new Intl.NumberFormat(locale).format(price),
                    })
                  : t("Monthly access")}
            </Text>
            {active && session?.access.until && (
              <Text style={{ color: p.background, fontSize: 13 }}>
                {t("Valid until {date}", {
                  date: new Date(session.access.until).toLocaleDateString(
                    locale,
                  ),
                })}
              </Text>
            )}
          </View>
        </View>
        <View style={{ gap: 17, paddingVertical: 4 }}>
          {[
            "Minibus and bus journey search",
            "Boarding points and transfer details",
            "Reported fares and service hours",
          ].map((label) => (
            <View
              key={label}
              style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
            >
              <Ionicons
                name="checkmark-circle"
                color={p.foreground}
                size={23}
              />
              <Text style={{ color: p.foreground, fontSize: 15, flex: 1 }}>
                {t(label)}
              </Text>
            </View>
          ))}
        </View>
        {!active && !staff && (
          <>
            {chapa.loading && <ActivityIndicator color={p.foreground} />}
            {!chapa.pending &&
              chapa.plans.map((plan) => (
                <Pressable
                  key={plan.id}
                  disabled={chapa.busy}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: chapa.selected === plan.id }}
                  onPress={() => chapa.setSelected(plan.id)}
                  style={{
                    padding: 18,
                    borderRadius: 20,
                    backgroundColor: p.surface,
                    borderWidth: 1.5,
                    borderColor:
                      chapa.selected === plan.id ? p.foreground : "transparent",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <View style={{ flex: 1, gap: 5 }}>
                    <Text
                      style={{
                        color: p.foreground,
                        fontSize: 16,
                        fontWeight: "600",
                      }}
                    >
                      {t(localize(plan, "name", locale))}
                    </Text>
                    <Text style={{ color: p.muted, fontSize: 13 }}>
                      {t("{price} birr / month", {
                        price: plan.default_minor / 100,
                      })}
                    </Text>
                  </View>
                  <Ionicons
                    name={
                      chapa.selected === plan.id
                        ? "checkmark-circle"
                        : "ellipse-outline"
                    }
                    size={23}
                    color={p.foreground}
                  />
                </Pressable>
              ))}
            {chapa.hasMore &&
              !chapa.pending &&
              button("More plans", () => void chapa.loadMore(), chapa.busy)}
            {chapa.pending ? (
              <View
                style={{
                  gap: 12,
                  padding: 18,
                  borderRadius: 20,
                  backgroundColor: p.surface,
                }}
              >
                <Text style={{ color: p.foreground, fontWeight: "600" }}>
                  {t("Your checkout is pending.")}
                </Text>
                <Text style={{ color: p.muted, fontSize: 13, lineHeight: 21 }}>
                  {t("Check payment before starting another checkout.")}
                </Text>
                {button(
                  "Check payment",
                  () => void chapa.check(),
                  chapa.busy,
                  true,
                )}
                {chapa.pending.url &&
                  button(
                    "Resume checkout",
                    () => void chapa.resume(),
                    chapa.busy,
                  )}
                {closing ? (
                  <View style={{ gap: 10 }}>
                    <Text
                      style={{ color: p.muted, fontSize: 13, lineHeight: 21 }}
                    >
                      {t(
                        "Closing checkout does not reverse a payment already made.",
                      )}
                    </Text>
                    {button(
                      "Close checkout",
                      () => {
                        setClosing(false);
                        void chapa.cancel();
                      },
                      chapa.busy,
                    )}
                    {button(
                      "Keep checkout",
                      () => setClosing(false),
                      chapa.busy,
                    )}
                  </View>
                ) : (
                  button("Close checkout", () => setClosing(true), chapa.busy)
                )}
              </View>
            ) : chapa.plan?.web_enabled ? (
              button(
                "Pay with Chapa",
                () => void chapa.buy(),
                chapa.busy || store.busy,
                true,
              )
            ) : null}
            {chapa.busy && <ActivityIndicator color={p.foreground} />}
            {store.available &&
              !chapa.pending &&
              button(
                "Pay through app store",
                () => void store.buy(),
                store.busy || chapa.busy,
                !chapa.plan?.web_enabled,
              )}
            {store.available && store.price && !chapa.pending && (
              <Text style={{ color: p.muted, fontSize: 12 }}>
                {t("App store price: {price}", { price: store.price })}
              </Text>
            )}
            {unavailable && !chapa.loading && (
              <View style={{ gap: 12 }}>
                <Text style={{ color: p.muted, lineHeight: 21 }}>
                  {t(
                    "Checkout is currently unavailable. Please try again later.",
                  )}
                </Text>
                {button("Retry", () => void chapa.reload())}
              </View>
            )}
            {chapa.plan?.web_enabled && !chapa.pending && (
              <Text style={{ color: p.muted, fontSize: 12, lineHeight: 20 }}>
                {t(
                  "One month of access per verified payment. Paid access starts immediately.",
                )}
              </Text>
            )}
          </>
        )}
        {store.canRestore &&
          button(
            "Restore purchase",
            () => void store.restore(),
            store.busy || chapa.busy,
          )}
        {button("Account settings", () => navigation.navigate("Profile"))}
        {privacy && (
          <Pressable
            accessibilityRole="link"
            onPress={() =>
              void Linking.openURL(privacy.replace(/\/$/, "") + "/privacy")
            }
          >
            <Text style={{ textAlign: "center", color: p.muted, fontSize: 12 }}>
              {t("Privacy & subscription terms")}
            </Text>
          </Pressable>
        )}
        {(chapa.error ||
          chapa.message ||
          (store.message && store.available)) && (
          <Text
            accessibilityRole="alert"
            style={{ color: chapa.error ? p.error : p.muted, lineHeight: 22 }}
          >
            {t(chapa.error || chapa.message || store.message)}
          </Text>
        )}
      </ScrollView>
    </View>
  );
}
