import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { usePalette } from "../../styles/theme";
import { useThemePreference, type ThemeMode } from "../../styles/appearance";
import { useStrings } from "../../i18n/strings";
import { useProfile } from "../profile/hooks/use-profile";

export function AppearanceSettings() {
  const p = usePalette();
  const { mode, setMode } = useThemePreference();
  const am = useStrings().locale === "am";
  const state = useProfile();
  const [locale, setLocale] = useState<"en" | "am">("en");
  useEffect(() => { if (state.profile) setLocale(state.profile.locale); }, [state.profile]);
  const choices: { value: ThemeMode; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { value: "system", label: am ? "የመሣሪያው" : "System", icon: "phone-portrait-outline" },
    { value: "light", label: am ? "ብርሃን" : "Light", icon: "sunny-outline" },
    { value: "dark", label: am ? "ጨለማ" : "Dark", icon: "moon-outline" },
  ];
  return <ScrollView contentContainerStyle={{ padding: 22, gap: 24 }}>
    <Text style={{ color: p.foreground, fontSize: 29, fontWeight: "700", letterSpacing: -.7 }}>{am ? "በእርስዎ ምርጫ።" : "Make yourself at home."}</Text>
    <View style={{ gap: 12 }}><Text style={{ color: p.foreground, fontWeight: "600" }}>{am ? "ገጽታ" : "Appearance"}</Text>
      <View style={{ flexDirection: "row", gap: 10 }}>{choices.map(({ value, label, icon }) => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: mode === value }} onPress={() => setMode(value)}
        style={{ flex: 1, gap: 11, paddingVertical: 22, alignItems: "center", backgroundColor: p.surface, borderRadius: 18, borderWidth: 1.5, borderColor: mode === value ? p.foreground : "transparent" }}>
        <Ionicons name={icon} size={26} color={p.foreground} /><Text style={{ color: p.foreground, fontSize: 13, fontWeight: "600" }}>{label}</Text>
      </Pressable>)}</View>
    </View>
    <View style={{ gap: 12 }}><Text style={{ color: p.foreground, fontWeight: "600" }}>{am ? "ቋንቋ" : "Language"}</Text>
      {(["en", "am"] as const).map((value) => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: locale === value }} disabled={!state.profile || state.busy}
        onPress={() => setLocale(value)} style={{ padding: 18, borderRadius: 18, backgroundColor: p.surface, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ color: p.foreground, fontWeight: "600", fontSize: 16 }}>{value === "en" ? "English" : "አማርኛ"}</Text><Ionicons name={locale === value ? "radio-button-on" : "radio-button-off"} color={p.foreground} size={22} />
      </Pressable>)}
    </View>
    <Pressable accessibilityRole="button" disabled={!state.profile || state.busy} onPress={() => { if (state.profile) void state.save(state.profile.display_name, locale); }}
      style={{ minHeight: 56, borderRadius: 17, backgroundColor: p.primary, alignItems: "center", justifyContent: "center", opacity: state.profile && !state.busy ? 1 : .45 }}>
      {state.busy ? <ActivityIndicator color={p.onPrimary} /> : <Text style={{ color: p.onPrimary, fontWeight: "700", fontSize: 16 }}>{am ? "ቋንቋ አስቀምጥ" : "Save language"}</Text>}
    </Pressable>
    {state.error && <Text accessibilityRole="alert" style={{ color: p.error }}>{state.error}</Text>}
    {state.message && <Text accessibilityLiveRegion="polite" style={{ color: p.muted }}>{state.message}</Text>}
  </ScrollView>;
}
