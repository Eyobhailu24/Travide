import type { NativeStackScreenProps } from "@react-navigation/native-stack";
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
import type { RootStack } from "../../navigation/route-types";
import { usePalette } from "../../styles/theme";
import { useStrings } from "../../i18n/strings";
import { usePersonalDetails } from "./hooks/use-personal-details";

export function PersonalDetails({
  navigation,
}: NativeStackScreenProps<RootStack, "PersonalDetails">) {
  const { t: tr, locale: uiLocale } = useStrings();

  const p = usePalette();
  const am = useStrings().locale === "am";
  const form = usePersonalDetails();
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 22, gap: 22 }}
      >
        <View style={{ gap: 8 }}>
          <Text
            style={{
              fontSize: 29,
              fontWeight: "700",
              letterSpacing: -0.7,
              color: p.foreground,
            }}
          >
            {tr("A little about you.")}
          </Text>
          <Text style={{ color: p.muted, lineHeight: 22 }}>
            {tr("The name that appears on your account.")}
          </Text>
        </View>
        {!form.profile && !form.error && (
          <ActivityIndicator color={p.foreground} />
        )}
        <View style={{ gap: 9 }}>
          <Text style={{ color: p.foreground, fontWeight: "600" }}>
            {tr("Display name")}
          </Text>
          <TextInput
            accessibilityLabel={tr("Display name")}
            value={form.name}
            onChangeText={form.setName}
            editable={Boolean(form.profile) && !form.busy}
            autoComplete="name"
            maxLength={120}
            style={{
              minHeight: 56,
              padding: 16,
              borderRadius: 16,
              color: p.foreground,
              backgroundColor: p.surface,
              fontSize: 16,
            }}
          />
        </View>
        {form.error && (
          <Text accessibilityRole="alert" style={{ color: p.error }}>
            {tr(form.error)}
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          disabled={!form.profile || form.busy || form.name.trim().length < 2}
          onPress={() =>
            void form.saveDetails().then((saved) => {
              if (saved) navigation.goBack();
            })
          }
          style={{
            minHeight: 56,
            borderRadius: 17,
            backgroundColor: p.primary,
            alignItems: "center",
            justifyContent: "center",
            opacity:
              form.profile && !form.busy && form.name.trim().length >= 2
                ? 1
                : 0.45,
          }}
        >
          {form.busy ? (
            <ActivityIndicator color={p.onPrimary} />
          ) : (
            <Text
              style={{ color: p.onPrimary, fontWeight: "700", fontSize: 16 }}
            >
              {tr("Save details")}
            </Text>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
