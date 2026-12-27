import Ionicons from "@expo/vector-icons/Ionicons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Linking, Pressable, ScrollView, Text, View } from "react-native";
import type { RootStack } from "../../navigation/route-types";
import { useFloatingNavigationInset } from "../../navigation/floating-navigation-layout";
import { useStrings } from "../../i18n/strings";
import { useSession } from "../../session/session-provider";
import { usePalette } from "../../styles/theme";
import { useStoreSubscription } from "./hooks/use-store-subscription";

export function Subscription({ navigation }: NativeStackScreenProps<RootStack, "Subscription">) {
  const { session } = useSession();
  const p = usePalette();
  const bottomInset = useFloatingNavigationInset();
  const am = useStrings().locale === "am";
  const store = useStoreSubscription();
  const active = session?.access.state === "active";
  const trial = session?.access.state === "trial";
  const privacy = process.env.EXPO_PUBLIC_WEBSITE_URL;
  return <ScrollView contentContainerStyle={{ padding: 22, gap: 20, paddingBottom: Math.max(40, bottomInset) }} showsVerticalScrollIndicator={false}>
    <Text style={{ color: p.foreground, fontWeight: "700", fontSize: 32, letterSpacing: -.8 }}>{am ? "መንገድዎን ይወቁ።" : "Your city, unlocked."}</Text>
    <Text style={{ color: p.muted, fontSize: 15, lineHeight: 23 }}>{active ? (am ? "ደንበኝነትዎ ገቢር ነው።" : "Your Travide pass is active.") : trial ? (am ? "የ7 ቀን ነፃ ሙከራዎ ገቢር ነው።" : "Your seven-day free trial is active.") : (am ? "ጉዞ መፈለግዎን ይቀጥሉ።" : "Keep finding your way around Addis.")}</Text>
    <View style={{ backgroundColor: p.foreground, borderRadius: 27, padding: 24, minHeight: 180, justifyContent: "space-between" }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><Text style={{ color: p.background, fontWeight: "700", fontSize: 23, letterSpacing: -.7 }}>travide<Text style={{ color: p.location }}>.</Text></Text><Ionicons name="ticket-outline" color={p.background} size={29} /></View>
      <View style={{ gap: 5 }}><Text style={{ color: p.background, fontSize: 11, letterSpacing: 2 }}>CITY PASS</Text>
        <Text style={{ color: p.background, fontSize: 26, fontWeight: "700" }}>{active ? (am ? "ገቢር" : "Ready when you are.") : store.price ? store.price + (am ? " / ወር" : " / month") : (am ? "ወርሃዊ ደንበኝነት" : "Monthly access")}</Text></View>
    </View>
    <View style={{ gap: 19, paddingVertical: 4 }}>
      {(am ? ["የታክሲና አውቶቡስ መስመሮች", "የመሳፈሪያ እና ቅያሬ ዝርዝሮች", "የተመዘገቡ ታሪፎችና ሰዓቶች"] : ["Minibus and bus journey search", "Boarding points and transfer details", "Reported fares and service hours"]).map((label) =>
        <View key={label} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}><Ionicons name="checkmark-circle" color={p.foreground} size={23} /><Text style={{ color: p.foreground, fontSize: 15, flex: 1 }}>{label}</Text></View>)}
    </View>
    {!active && <Pressable accessibilityRole="button" disabled={!store.available || store.busy} onPress={() => void store.buy()}
      style={{ minHeight: 56, borderRadius: 17, backgroundColor: p.primary, alignItems: "center", justifyContent: "center", opacity: store.available ? 1 : .45 }}><Text style={{ color: p.onPrimary, fontWeight: "700", fontSize: 16 }}>{am ? "ደንበኛ ይሁኑ" : "Get your pass"}</Text></Pressable>}
    {!active && !store.price && <Text style={{ color: p.muted, fontSize: 13 }}>{am ? "የሱቅ ዋጋ አልተገኘም።" : "The store offer is currently unavailable."}</Text>}
    <Pressable accessibilityRole="button" disabled={!store.canRestore || store.busy} onPress={() => void store.restore()} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}><Text style={{ color: p.muted, fontWeight: "600" }}>{am ? "ግዢን መልስ" : "Restore purchase"}</Text></Pressable>
    <Pressable accessibilityRole="button" onPress={() => navigation.navigate("Profile")}><Text style={{ textAlign: "center", color: p.muted }}>{am ? "የመለያ ቅንብሮች" : "Account settings"}</Text></Pressable>
    {privacy && <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(privacy.replace(/\/$/, "") + "/privacy")}><Text style={{ textAlign: "center", color: p.muted, fontSize: 12 }}>{am ? "ግላዊነት እና ውሎች" : "Privacy & subscription terms"}</Text></Pressable>}
    {store.message && <Text accessibilityRole="alert" style={{ color: p.muted }}>{store.message}</Text>}
  </ScrollView>;
}
