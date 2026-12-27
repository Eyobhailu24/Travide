import Ionicons from "@expo/vector-icons/Ionicons";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { usePalette } from "../../styles/theme";
import { useStrings } from "../../i18n/strings";
import { useChangePassword } from "./hooks/use-change-password";

export function ChangePassword() {
  const { t: tr, locale: uiLocale } = useStrings();

  const p = usePalette();
  const am = useStrings().locale === "am";
  const form = useChangePassword();
  const fields = [
    {
      label: tr("Current password"),
      value: form.current,
      set: form.setCurrent,
      complete: "current-password",
    },
    {
      label: tr("New password"),
      value: form.password,
      set: form.setPassword,
      complete: "new-password",
    },
    {
      label: tr("Confirm new password"),
      value: form.confirmation,
      set: form.setConfirmation,
      complete: "new-password",
    },
  ] as const;
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 22, gap: 19 }}
      >
        <Text
          style={{
            color: p.foreground,
            fontSize: 29,
            fontWeight: "700",
            letterSpacing: -0.7,
          }}
        >
          {tr("Keep your account yours.")}
        </Text>
        <Text style={{ color: p.muted, lineHeight: 22 }}>
          {tr(
            "Use at least 10 characters. You’ll sign in again after changing your password.",
          )}
        </Text>
        {fields.map((field) => (
          <View key={field.label} style={{ gap: 8 }}>
            <Text
              style={{ color: p.foreground, fontWeight: "600", fontSize: 13 }}
            >
              {tr(field.label)}
            </Text>
            <TextInput
              accessibilityLabel={tr(field.label)}
              value={field.value}
              onChangeText={field.set}
              secureTextEntry={!form.visible}
              autoComplete={field.complete}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!form.busy}
              maxLength={256}
              style={{
                padding: 16,
                minHeight: 56,
                color: p.foreground,
                backgroundColor: p.surface,
                borderRadius: 16,
                fontSize: 16,
              }}
            />
          </View>
        ))}
        <Pressable
          accessibilityRole="button"
          onPress={() => form.setVisible(!form.visible)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            minHeight: 44,
          }}
        >
          <Ionicons
            name={form.visible ? "eye-off-outline" : "eye-outline"}
            size={21}
            color={p.muted}
          />
          <Text style={{ color: p.muted }}>
            {tr(form.visible ? "Hide passwords" : "Show passwords")}
          </Text>
        </Pressable>
        {form.mismatch && (
          <Text accessibilityRole="alert" style={{ color: p.error }}>
            {tr("The new passwords don’t match.")}
          </Text>
        )}
        {form.error && (
          <Text accessibilityRole="alert" style={{ color: p.error }}>
            {tr(form.error)}
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          disabled={!form.ready || form.busy}
          onPress={() => void form.submit()}
          style={{
            minHeight: 56,
            borderRadius: 17,
            backgroundColor: p.primary,
            alignItems: "center",
            justifyContent: "center",
            opacity: form.ready && !form.busy ? 1 : 0.45,
          }}
        >
          {form.busy ? (
            <ActivityIndicator color={p.onPrimary} />
          ) : (
            <Text
              style={{ color: p.onPrimary, fontWeight: "700", fontSize: 16 }}
            >
              {tr("Update password")}
            </Text>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
