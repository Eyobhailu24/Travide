import Ionicons from "@expo/vector-icons/Ionicons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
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
import { useContactVerification } from "./hooks/use-contact-verification";
import type { RootStack } from "../../navigation/route-types";
import { useSession } from "../../session/session-provider";

export function ContactVerification() {
  const { t: tr, locale: uiLocale } = useStrings();

  const p = usePalette();
  const am = useStrings().locale === "am";
  const form = useContactVerification();
  const navigation = useNavigation<NativeStackNavigationProp<RootStack>>();
  const verificationRequired =
    useSession().session?.access.state === "verification_required";
  const field = {
    minHeight: 54,
    borderRadius: 15,
    padding: 15,
    backgroundColor: p.background,
    color: p.foreground,
    fontSize: 16,
  };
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
          {tr("Let’s make it official.")}
        </Text>
        <Text style={{ color: p.muted, lineHeight: 22 }}>
          {tr("Verify your email and phone to use your account.")}
        </Text>
        {!form.profile && !form.error && (
          <ActivityIndicator color={p.foreground} />
        )}
        {(["email", "phone"] as const).map((channel) => {
          const verified = Boolean(
            form.profile?.[
              channel === "email" ? "email_verified" : "phone_verified"
            ],
          );
          const label =
            channel === "email" ? tr("Email address") : tr("Phone number");
          return (
            <View
              key={channel}
              style={{
                borderRadius: 22,
                backgroundColor: p.surface,
                padding: 18,
                gap: 13,
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 9 }}
              >
                <Ionicons
                  name={channel === "email" ? "mail-outline" : "call-outline"}
                  size={21}
                  color={p.foreground}
                />
                <Text
                  style={{ flex: 1, color: p.foreground, fontWeight: "700" }}
                >
                  {tr(label)}
                </Text>
                {verified && (
                  <Ionicons
                    name="checkmark-circle"
                    size={21}
                    color={p.location}
                  />
                )}
              </View>
              <Text style={{ color: p.muted, fontSize: 12 }}>
                {verified ? tr("Verified") : tr("Verification needed")}
              </Text>
              <TextInput
                style={field}
                accessibilityLabel={tr(label)}
                value={channel === "email" ? form.email : form.phone}
                editable={Boolean(form.profile) && !form.busy}
                onChangeText={(value) => form.change(channel, value)}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType={
                  channel === "email" ? "email-address" : "phone-pad"
                }
                placeholder={
                  channel === "email" ? tr("you@example.com") : "+251…"
                }
                placeholderTextColor={p.muted}
              />
              <Pressable
                accessibilityRole="button"
                disabled={
                  !form.profile ||
                  form.busy ||
                  !(channel === "email" ? form.email.trim() : form.phone.trim())
                }
                onPress={() => void form.send(channel)}
                style={{
                  minHeight: 46,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: p.background,
                  borderRadius: 13,
                  opacity: form.busy ? 0.5 : 1,
                }}
              >
                <Text style={{ color: p.foreground, fontWeight: "600" }}>
                  {tr(
                    form.sent[channel]
                      ? "Resend code"
                      : "Send verification code",
                  )}
                </Text>
              </Pressable>
              {form.sent[channel] && (
                <>
                  <TextInput
                    style={field}
                    accessibilityLabel={label + tr(" verification code")}
                    value={form.codes[channel]}
                    onChangeText={(value) =>
                      form.setCode(channel, value.replace(/\D/g, ""))
                    }
                    editable={!form.busy}
                    maxLength={6}
                    keyboardType="number-pad"
                    autoComplete={
                      channel === "phone" ? "sms-otp" : "one-time-code"
                    }
                    placeholder="000000"
                    placeholderTextColor={p.muted}
                  />
                  <Pressable
                    accessibilityRole="button"
                    disabled={form.busy || form.codes[channel].length !== 6}
                    onPress={() => void form.verify(channel)}
                    style={{
                      minHeight: 49,
                      borderRadius: 13,
                      backgroundColor: p.primary,
                      alignItems: "center",
                      justifyContent: "center",
                      opacity: form.codes[channel].length === 6 ? 1 : 0.45,
                    }}
                  >
                    <Text style={{ color: p.onPrimary, fontWeight: "700" }}>
                      {tr("Verify")}
                    </Text>
                  </Pressable>
                </>
              )}
            </View>
          );
        })}
        {form.error && (
          <Text accessibilityRole="alert" style={{ color: p.error }}>
            {tr(form.error)}
          </Text>
        )}
        {form.message && (
          <Text accessibilityLiveRegion="polite" style={{ color: p.muted }}>
            {tr(form.message)}
          </Text>
        )}
        {verificationRequired && (
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate("Profile")}
            style={{
              minHeight: 48,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ color: p.foreground, fontWeight: "600" }}>
              {tr("Account settings")}
            </Text>
          </Pressable>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
