import { LanguageSelect } from "./components/language-select";
import { useLocale } from "../../i18n/locale-provider";
import { useStrings } from "../../i18n/strings";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  KeyboardAvoidingView,
  ImageBackground,
  Animated,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import type { SocialProvider } from "../../api/account";
import { usePalette } from "../../styles/theme";
import { useAccountEntry } from "./hooks/use-account-entry";
import { useScreenMotion } from "../journey-search/hooks/use-screen-motion";

export function AccountEntry() {
  const { t: tr, locale: uiLocale } = useStrings();

  const p = usePalette();
  const { locale, setGuestLocale: setLocale } = useLocale();
  const [visible, setVisible] = useState(false);
  const form = useAccountEntry(locale);
  const motion = useScreenMotion();
  const am = locale === "am";
  const titles = {
    login: tr("Good to see you."),
    signup: tr("Make Addis yours."),
    reset: tr("A fresh start."),
    social: tr("Almost there."),
  };
  const providers: {
    provider: SocialProvider;
    icon: keyof typeof Ionicons.glyphMap;
    label: string;
  }[] = [
    { provider: "google", icon: "logo-google", label: "Google" },
    { provider: "facebook", icon: "logo-facebook", label: "Facebook" },
    { provider: "telegram", icon: "paper-plane-outline", label: "Telegram" },
    ...(Platform.OS === "ios"
      ? [
          {
            provider: "apple" as const,
            icon: "logo-apple" as const,
            label: "Apple",
          },
        ]
      : []),
  ];
  const fieldStyle = {
    backgroundColor: p.surface,
    color: p.foreground,
    padding: 16,
    borderRadius: 16,
    fontSize: 16,
    minHeight: 56,
  };
  const newAccount = ["signup", "social"].includes(form.mode);
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: p.background }}
      edges={["top", "left", "right"]}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 35 }}
        >
          <View
            style={{
              paddingHorizontal: 24,
              paddingVertical: 15,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Text
              style={{
                color: p.foreground,
                fontWeight: "800",
                fontSize: 27,
                letterSpacing: -1,
              }}
            >
              {tr("travide")}
              <Text style={{ color: p.location }}>.</Text>
            </Text>
            <LanguageSelect value={locale} onChange={setLocale} />
          </View>
          <ImageBackground
            source={require("../../../assets/addis-transit.png")}
            style={{
              height: 165,
              marginHorizontal: 22,
              borderRadius: 24,
              overflow: "hidden",
              justifyContent: "flex-end",
            }}
          >
            <View style={{ backgroundColor: "#00000045", padding: 18 }}>
              <Text style={{ color: "#fff", fontSize: 13, fontWeight: "600" }}>
                {tr("A better way around Addis.")}
              </Text>
            </View>
          </ImageBackground>
          <Animated.View
            style={[{ paddingHorizontal: 24, paddingTop: 24, gap: 13 }, motion]}
          >
            <Text
              accessibilityRole="header"
              style={{
                fontSize: 31,
                fontWeight: "700",
                letterSpacing: -0.8,
                color: p.foreground,
              }}
            >
              {titles[form.mode]}
            </Text>
            <Text
              style={{
                color: p.muted,
                fontSize: 14,
                lineHeight: 21,
                marginBottom: 8,
              }}
            >
              {newAccount
                ? tr("Your seven-day free trial starts at signup.")
                : tr("Sign in and find your next connection.")}
            </Text>
            {newAccount && (
              <TextInput
                accessibilityLabel={tr("Name")}
                placeholder={tr("Full name")}
                placeholderTextColor={p.muted}
                value={form.name}
                onChangeText={form.setName}
                style={fieldStyle}
              />
            )}
            <TextInput
              accessibilityLabel={tr("Email")}
              placeholder={tr("Email address")}
              placeholderTextColor={p.muted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              autoComplete="email"
              value={form.email}
              onChangeText={form.setEmail}
              style={fieldStyle}
            />
            {newAccount && (
              <TextInput
                accessibilityLabel={tr("Phone")}
                placeholder="+251…"
                placeholderTextColor={p.muted}
                keyboardType="phone-pad"
                value={form.phone}
                onChangeText={form.setPhone}
                style={fieldStyle}
              />
            )}
            {form.mode === "reset" && form.resetSent && (
              <TextInput
                accessibilityLabel={tr("Reset code")}
                placeholder={tr("Verification code")}
                placeholderTextColor={p.muted}
                keyboardType="number-pad"
                value={form.code}
                onChangeText={form.setCode}
                maxLength={6}
                style={fieldStyle}
              />
            )}
            {form.mode !== "social" &&
              (form.mode !== "reset" || form.resetSent) && (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    backgroundColor: p.surface,
                    borderRadius: 16,
                  }}
                >
                  <TextInput
                    accessibilityLabel={tr("Password")}
                    placeholder={tr("Password")}
                    placeholderTextColor={p.muted}
                    secureTextEntry={!visible}
                    value={form.password}
                    onChangeText={form.setPassword}
                    style={[fieldStyle, { flex: 1 }]}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      visible ? tr("Hide password") : tr("Show password")
                    }
                    onPress={() => setVisible(!visible)}
                    style={{ padding: 16 }}
                  >
                    <Ionicons
                      name={visible ? "eye-off-outline" : "eye-outline"}
                      size={21}
                      color={p.muted}
                    />
                  </Pressable>
                </View>
              )}
            {form.mode === "login" && (
              <Pressable
                accessibilityRole="button"
                onPress={() => form.changeMode("reset")}
                style={{ alignSelf: "flex-end", paddingVertical: 6 }}
              >
                <Text style={{ color: p.muted, fontSize: 13 }}>
                  {tr("Forgot password?")}
                </Text>
              </Pressable>
            )}
            {form.error && (
              <Text
                accessibilityRole="alert"
                style={{ color: p.error, lineHeight: 21 }}
              >
                {tr(form.error)}
              </Text>
            )}
            {form.message && (
              <Text accessibilityLiveRegion="polite" style={{ color: p.muted }}>
                {tr(form.message)}
              </Text>
            )}
            <Pressable
              accessibilityRole="button"
              disabled={form.busy}
              onPress={() => void form.submit()}
              style={({ pressed }) => ({
                minHeight: 56,
                borderRadius: 17,
                alignItems: "center",
                justifyContent: "center",
                flexDirection: "row",
                gap: 10,
                backgroundColor: p.primary,
                opacity: pressed || form.busy ? 0.7 : 1,
              })}
            >
              {form.busy ? (
                <ActivityIndicator color={p.onPrimary} />
              ) : (
                <>
                  <Text
                    style={{
                      color: p.onPrimary,
                      fontWeight: "700",
                      fontSize: 16,
                    }}
                  >
                    {tr("Continue")}
                  </Text>
                  <Ionicons
                    name="arrow-forward"
                    size={20}
                    color={p.onPrimary}
                  />
                </>
              )}
            </Pressable>
            {form.mode === "login" && (
              <>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    marginVertical: 7,
                  }}
                >
                  <View
                    style={{ flex: 1, height: 1, backgroundColor: p.border }}
                  />
                  <Text style={{ color: p.muted, fontSize: 12 }}>
                    {tr("or continue with")}
                  </Text>
                  <View
                    style={{ flex: 1, height: 1, backgroundColor: p.border }}
                  />
                </View>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  {providers.map(({ provider, icon, label }) => (
                    <Pressable
                      key={provider}
                      accessibilityRole="button"
                      accessibilityLabel={"Continue with " + label}
                      disabled={form.busy}
                      onPress={() => void form.social(provider)}
                      style={{
                        flex: 1,
                        minHeight: 54,
                        borderRadius: 16,
                        borderWidth: 1,
                        borderColor: p.border,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Ionicons name={icon} size={24} color={p.foreground} />
                    </Pressable>
                  ))}
                </View>
              </>
            )}
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                form.changeMode(form.mode === "login" ? "signup" : "login")
              }
              style={{ paddingVertical: 15, alignItems: "center" }}
            >
              <Text style={{ color: p.muted, fontSize: 14 }}>
                {form.mode === "login"
                  ? tr("New here?  Create an account")
                  : tr("Already have an account?  Sign in")}
              </Text>
            </Pressable>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
