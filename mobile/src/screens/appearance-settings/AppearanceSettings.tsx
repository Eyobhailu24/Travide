import { LanguageSelect } from "./components/language-select";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { usePalette } from "../../styles/theme";
import { useThemePreference, type ThemeMode } from "../../styles/appearance";
import { useStrings } from "../../i18n/strings";
import { useProfile } from "../profile/hooks/use-profile";

export function AppearanceSettings() {
  const { t: tr, locale: uiLocale } = useStrings();

  const p = usePalette();
  const { mode, setMode } = useThemePreference();
  const am = useStrings().locale === "am";
  const state = useProfile();
  const [locale, setLocale] = useState<"en" | "am" | "om">("en");
  useEffect(() => {
    if (state.profile) setLocale(state.profile.locale);
  }, [state.profile]);
  const choices: {
    value: ThemeMode;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
  }[] = [
    { value: "system", label: tr("System"), icon: "phone-portrait-outline" },
    { value: "light", label: tr("Light"), icon: "sunny-outline" },
    { value: "dark", label: tr("Dark"), icon: "moon-outline" },
  ];
  return (
    <ScrollView contentContainerStyle={{ padding: 22, gap: 24 }}>
      <Text
        style={{
          color: p.foreground,
          fontSize: 29,
          fontWeight: "700",
          letterSpacing: -0.7,
        }}
      >
        {tr("Make yourself at home.")}
      </Text>
      <View style={{ gap: 12 }}>
        <Text style={{ color: p.foreground, fontWeight: "600" }}>
          {tr("Appearance")}
        </Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          {choices.map(({ value, label, icon }) => (
            <Pressable
              key={value}
              accessibilityRole="button"
              accessibilityState={{ selected: mode === value }}
              onPress={() => setMode(value)}
              style={{
                flex: 1,
                gap: 11,
                paddingVertical: 22,
                alignItems: "center",
                backgroundColor: p.surface,
                borderRadius: 18,
                borderWidth: 1.5,
                borderColor: mode === value ? p.foreground : "transparent",
              }}
            >
              <Ionicons name={icon} size={26} color={p.foreground} />
              <Text
                style={{ color: p.foreground, fontSize: 13, fontWeight: "600" }}
              >
                {tr(label)}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={{ gap: 12 }}>
        <Text style={{ color: p.foreground, fontWeight: "600" }}>
          {tr("Language")}
        </Text>
        <LanguageSelect
          value={locale}
          onChange={setLocale}
          disabled={!state.profile || state.busy}
        />
      </View>
      <Pressable
        accessibilityRole="button"
        disabled={!state.profile || state.busy}
        onPress={() => {
          if (state.profile)
            void state.save(state.profile.display_name, locale);
        }}
        style={{
          minHeight: 56,
          borderRadius: 17,
          backgroundColor: p.primary,
          alignItems: "center",
          justifyContent: "center",
          opacity: state.profile && !state.busy ? 1 : 0.45,
        }}
      >
        {state.busy ? (
          <ActivityIndicator color={p.onPrimary} />
        ) : (
          <Text style={{ color: p.onPrimary, fontWeight: "700", fontSize: 16 }}>
            {tr("Save language")}
          </Text>
        )}
      </Pressable>
      {state.error && (
        <Text accessibilityRole="alert" style={{ color: p.error }}>
          {tr(state.error)}
        </Text>
      )}
      {state.message && (
        <Text accessibilityLiveRegion="polite" style={{ color: p.muted }}>
          {tr(state.message)}
        </Text>
      )}
    </ScrollView>
  );
}
