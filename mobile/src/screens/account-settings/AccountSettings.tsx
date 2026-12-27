import Ionicons from "@expo/vector-icons/Ionicons";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { usePalette } from "../../styles/theme";
import { useStrings } from "../../i18n/strings";
import { useProfile } from "../profile/hooks/use-profile";

export function AccountSettings() {
  const { t: tr, locale: uiLocale } = useStrings();

  const p = usePalette();
  const am = useStrings().locale === "am";
  const state = useProfile();
  function confirmDeletion() {
    Alert.alert(
      tr("Delete your account?"),
      tr(
        "Your account and access will be removed. Manage any app store subscription separately.",
      ),
      [
        { text: tr("Cancel"), style: "cancel" },
        {
          text: tr("Delete account"),
          style: "destructive",
          onPress: () => void state.remove(),
        },
      ],
    );
  }
  return (
    <ScrollView contentContainerStyle={{ padding: 22, gap: 20 }}>
      <Text
        style={{
          color: p.foreground,
          fontSize: 29,
          fontWeight: "700",
          letterSpacing: -0.7,
        }}
      >
        {tr("You’re in control.")}
      </Text>
      <View
        style={{
          padding: 20,
          borderRadius: 22,
          backgroundColor: p.surface,
          gap: 13,
        }}
      >
        <Ionicons name="person-remove-outline" size={28} color={p.error} />
        <Text style={{ color: p.foreground, fontSize: 18, fontWeight: "700" }}>
          {tr("Delete account")}
        </Text>
        <Text style={{ color: p.muted, lineHeight: 23 }}>
          {tr(
            "Remove your account and access. Account deletion does not cancel your app store subscription.",
          )}
        </Text>
        <Pressable
          accessibilityRole="button"
          disabled={state.busy}
          onPress={confirmDeletion}
          style={{
            minHeight: 51,
            borderRadius: 14,
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 1,
            borderColor: p.error,
            opacity: state.busy ? 0.5 : 1,
          }}
        >
          <Text style={{ color: p.error, fontWeight: "700" }}>
            {tr("Delete account")}
          </Text>
        </Pressable>
      </View>
      {state.error && (
        <Text accessibilityRole="alert" style={{ color: p.error }}>
          {tr(state.error)}
        </Text>
      )}
    </ScrollView>
  );
}
