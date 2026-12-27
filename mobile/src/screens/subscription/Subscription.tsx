import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Linking, Pressable, Text, View } from "react-native";

import type { RootStack } from "../../navigation/route-types";
import { useStrings } from "../../i18n/strings";
import { useSession } from "../../session/session-provider";
import { usePalette } from "../../styles/theme";
import { useStoreSubscription } from "./hooks/use-store-subscription";

export function Subscription({ navigation }: NativeStackScreenProps<RootStack, "Subscription">) {
  const { session, signOut } = useSession();
  const palette = usePalette();
  const { locale } = useStrings();
  const am = locale === "am";
  const store = useStoreSubscription();
  const manage = session?.access.state === "active";
  const title = manage ? (am ? "ደንበኝነትዎ ገቢር ነው" : "Subscription active") : (am ? "የትራቫይድ ደንበኝነት" : "Travide subscription");
  const action = (label: string, press: () => void, enabled = true, primary = false) => <Pressable accessibilityRole="button"
    disabled={!enabled || store.busy} onPress={press} style={{ borderColor: palette.border, borderWidth: 1, borderRadius: 10,
      padding: 13, alignItems: "center", backgroundColor: primary ? palette.primary : palette.surface, opacity: enabled ? 1 : .55 }}>
    <Text style={{ color: primary ? palette.onPrimary : palette.primary, fontWeight: "700" }}>{label}</Text></Pressable>;
  const privacy = process.env.EXPO_PUBLIC_WEBSITE_URL;
  return <View style={{ padding: 20, gap: 13 }}>
    <Text accessibilityRole="header" style={{ color: palette.foreground, fontSize: 29, fontWeight: "700" }}>{title}</Text>
    <Text style={{ color: palette.muted }}>{manage ? (am ? "ጉዞ መፈለግ ይችላሉ።" : "Your route search is available.") :
      session?.access.state === "trial" ? (am ? "የሰባት ቀን ሙከራዎ ገቢር ነው።" : "Your seven-day trial is active.") :
        (am ? "ጉዞ ለመፈለግ ደንበኛ ይሁኑ።" : "Subscribe to use journey search.")}</Text>
    {!manage && <>
      <Text style={{ color: palette.foreground, fontSize: 22, fontWeight: "700" }}>{store.price ? `${store.price} / ${am ? "ወር" : "month"}` : am ? "የሱቅ ዋጋ አልተገኘም" : "Store offer unavailable"}</Text>
      {action(am ? "ደንበኛ ይሁኑ" : "Subscribe", () => void store.buy(), store.available, true)}
    </>}
    {action(am ? "ግዢን መልስ" : "Restore purchase", () => void store.restore(), store.canRestore)}
    {action(am ? "የመለያ ቅንብሮች" : "Account settings", () => navigation.navigate("Profile"))}
    {privacy && action(am ? "ግላዊነትና የደንበኝነት ውሎች" : "Privacy and subscription terms", () => void Linking.openURL(`${privacy.replace(/\/$/, "")}/privacy`).catch(() => undefined))}
    {action(am ? "ውጣ" : "Sign out", () => void signOut())}
    {store.message ? <Text accessibilityRole="alert" style={{ color: palette.muted }}>{store.message}</Text> : null}
  </View>;
}
