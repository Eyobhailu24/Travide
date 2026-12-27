import Ionicons from "@expo/vector-icons/Ionicons";
import { Platform, Pressable, ScrollView, Text } from "react-native";
import { usePalette } from "../../styles/theme";
import { useStrings } from "../../i18n/strings";
import { useProfile } from "../profile/hooks/use-profile";

export function LinkedAccounts() {
  const { t: tr, locale: uiLocale } = useStrings();

  const p = usePalette();
  const am = useStrings().locale === "am";
  const state = useProfile();
  const providers = [
    { name: "google", label: "Google", icon: "logo-google" },
    { name: "facebook", label: "Facebook", icon: "logo-facebook" },
    { name: "telegram", label: "Telegram", icon: "paper-plane-outline" },
    ...(Platform.OS === "ios"
      ? [{ name: "apple", label: "Apple", icon: "logo-apple" } as const]
      : []),
  ] as const;
  return (
    <ScrollView contentContainerStyle={{ padding: 22, gap: 16 }}>
      <Text
        style={{
          color: p.foreground,
          fontSize: 29,
          fontWeight: "700",
          letterSpacing: -0.7,
        }}
      >
        {tr("Sign in your way.")}
      </Text>
      <Text style={{ color: p.muted, lineHeight: 22, marginBottom: 9 }}>
        {tr("Connect another way to sign in to your Travide account.")}
      </Text>
      {providers.map(({ name, label, icon }) => (
        <Pressable
          key={name}
          accessibilityRole="button"
          disabled={state.busy}
          onPress={() => void state.link(name)}
          style={{
            minHeight: 65,
            borderRadius: 19,
            backgroundColor: p.surface,
            flexDirection: "row",
            alignItems: "center",
            gap: 14,
            paddingHorizontal: 18,
            opacity: state.busy ? 0.5 : 1,
          }}
        >
          <Ionicons name={icon} size={24} color={p.foreground} />
          <Text style={{ color: p.foreground, fontWeight: "600", flex: 1 }}>
            {tr("Connect {provider}", { provider: label })}
          </Text>
          <Ionicons name="arrow-forward" size={19} color={p.muted} />
        </Pressable>
      ))}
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
