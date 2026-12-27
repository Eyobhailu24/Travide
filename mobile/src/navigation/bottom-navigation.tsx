import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePalette } from "../styles/theme";
import { useStrings } from "../i18n/strings";
import type { RootStack } from "./route-types";

const items = [
  { route: "JourneySearch", icon: "home-outline", selected: "home", label: "Home", am: "መነሻ" },
  { route: "Routes", icon: "compass-outline", selected: "compass", label: "Routes", am: "መስመሮች" },
  { route: "Subscription", icon: "ticket-outline", selected: "ticket", label: "My pass", am: "ደንበኝነት" },
  { route: "Profile", icon: "person-outline", selected: "person", label: "Account", am: "መለያ" },
] as const;

export function BottomNavigation({ active, navigate }: { active: string; navigate: (screen: keyof RootStack) => void }) {
  const colors = usePalette();
  const insets = useSafeAreaInsets();
  const am = useStrings().locale === "am";
  return <View style={{ paddingBottom: Math.max(insets.bottom, 10), paddingTop: 9, paddingHorizontal: 12, backgroundColor: colors.background,
    borderTopWidth: .5, borderColor: colors.border }}>
    <View style={{ flexDirection: "row", alignSelf: "center", width: "100%", maxWidth: 600, gap: 4 }}>
      {items.map((item) => <Pressable key={item.route} accessibilityRole="tab" accessibilityState={{ selected: active === item.route }}
        onPress={() => navigate(item.route)} style={{ flex: 1, minHeight: 58, alignItems: "center", justifyContent: "center", gap: 5,
          borderRadius: 18, backgroundColor: active === item.route ? colors.surface : "transparent" }}>
        <Ionicons name={active === item.route ? item.selected : item.icon} size={23} color={active === item.route ? colors.foreground : colors.muted} />
        <Text style={{ color: active === item.route ? colors.foreground : colors.muted, fontWeight: active === item.route ? "700" : "500", fontSize: 11 }}>{am ? item.am : item.label}</Text>
      </Pressable>)}
    </View>
  </View>;
}
