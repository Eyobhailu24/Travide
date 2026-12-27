import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";

import type { SocialProvider } from "../../api/account";
import { usePalette } from "../../styles/theme";
import { useThemePreference, type ThemeMode } from "../../styles/appearance";
import { useStrings } from "../../i18n/strings";
import { useProfile } from "./hooks/use-profile";

export function Profile() {
  const palette = usePalette();
  const { mode, setMode } = useThemePreference();
  const am = useStrings().locale === "am";
  const themes: [ThemeMode, string][] = [
    ["system", am ? "የመሣሪያው" : "System"], ["light", am ? "ብርሃን" : "Light"], ["dark", am ? "ጨለማ" : "Dark"],
  ];
  const state = useProfile();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [locale, setLocale] = useState<"en" | "am">("en");
  const [emailCode, setEmailCode] = useState("");
  const [phoneCode, setPhoneCode] = useState("");
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  useEffect(() => {
    if (state.profile) { setName(state.profile.display_name); setEmail(state.profile.email); setPhone(state.profile.phone ?? ""); setLocale(state.profile.locale); }
  }, [state.profile]);

  const field = { padding: 12, color: palette.foreground, backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1, borderRadius: 9 };
  const action = (label: string, run: () => unknown) => <Pressable key={label} accessibilityRole="button" disabled={state.busy} onPress={() => void run()}
    style={{ paddingVertical: 7 }}><Text style={{ color: palette.primary, fontWeight: "700" }}>{label}</Text></Pressable>;
  const providers: SocialProvider[] = Platform.OS === "ios" ? ["google", "facebook", "telegram", "apple"] : ["google", "facebook", "telegram"];
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18, gap: 10 }}>
    <View style={{ gap: 9, padding: 14, borderRadius: 16, backgroundColor: palette.surface }}>
      <Text accessibilityRole="header" style={{ fontWeight: "700", color: palette.foreground }}>{am ? "ገጽታ" : "Appearance"}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {themes.map(([value, label]) => <Pressable key={value} accessibilityRole="button"
          accessibilityState={{ selected: mode === value }} onPress={() => setMode(value)}
          style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 13, borderRadius: 9, borderWidth: 1,
            borderColor: mode === value ? palette.primary : palette.border, backgroundColor: mode === value ? palette.accentSurface : palette.background }}>
          <Text style={{ fontWeight: "600", color: mode === value ? palette.primary : palette.foreground }}>{label}</Text>
        </Pressable>)}
      </View>
    </View>
    {!state.profile && !state.error && <ActivityIndicator color={palette.primary} />}
    {state.profile && <>
      <Text style={{ color: palette.foreground, fontSize: 24, fontWeight: "700" }}>Profile</Text>
      <TextInput style={field} accessibilityLabel="Display name" value={name} onChangeText={setName} />
      <View style={{ flexDirection: "row", gap: 14 }}>{action(locale === "en" ? "✓ English" : "English", () => setLocale("en"))}
        {action(locale === "am" ? "✓ አማርኛ" : "አማርኛ", () => setLocale("am"))}</View>
      {action("Save profile", () => state.save(name, locale))}
      <Text style={{ color: palette.foreground, fontWeight: "700" }}>Email · {state.profile.email_verified ? "Verified" : "Unverified"}</Text>
      <TextInput style={field} accessibilityLabel="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
      {action("Send email code", () => state.send("email", email))}
      <TextInput style={field} accessibilityLabel="Email code" placeholder="Email code" placeholderTextColor={palette.muted} keyboardType="number-pad" maxLength={6} value={emailCode} onChangeText={setEmailCode} />
      {action("Verify email", () => state.verify("email", emailCode))}
      <Text style={{ color: palette.foreground, fontWeight: "700" }}>Phone · {state.profile.phone_verified ? "Verified" : "Unverified"}</Text>
      <TextInput style={field} accessibilityLabel="Phone" placeholder="+251…" placeholderTextColor={palette.muted} keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
      {action("Send SMS code", () => state.send("phone", phone))}
      <TextInput style={field} accessibilityLabel="SMS code" placeholder="SMS code" placeholderTextColor={palette.muted} keyboardType="number-pad" maxLength={6} value={phoneCode} onChangeText={setPhoneCode} />
      {action("Verify phone", () => state.verify("phone", phoneCode))}
      <Text style={{ color: palette.foreground, fontWeight: "700" }}>Change password</Text>
      <TextInput style={field} accessibilityLabel="Current password" placeholder="Current password" placeholderTextColor={palette.muted} secureTextEntry value={current} onChangeText={setCurrent} />
      <TextInput style={field} accessibilityLabel="New password" placeholder="New password" placeholderTextColor={palette.muted} secureTextEntry value={password} onChangeText={setPassword} />
      {action("Change password", () => state.password(current, password))}
      <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>{providers.map((provider) => action(`Link ${provider}`, () => state.link(provider)))}</View>
      {action("Delete account", () => Alert.alert("Delete account?", "Your account and access will be removed. Manage any store subscription separately.",
        [{ text: "Cancel" }, { text: "Delete", style: "destructive", onPress: () => void state.remove() }]))}
    </>}
    {state.error && <Text accessibilityRole="alert" style={{ color: palette.error }}>{state.error}</Text>}
    {state.message && <Text style={{ color: palette.primary }}>{state.message}</Text>}
    {action("Sign out", state.signOut)}
  </ScrollView>;
}
