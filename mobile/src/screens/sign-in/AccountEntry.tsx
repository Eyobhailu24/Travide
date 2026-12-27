import { Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";

import type { SocialProvider } from "../../api/account";
import { usePalette } from "../../styles/theme";
import { useAccountEntry } from "./hooks/use-account-entry";

export function AccountEntry() {
  const palette = usePalette();
  const [locale, setLocale] = useState<"en" | "am">(() => Intl.DateTimeFormat().resolvedOptions().locale.startsWith("am") ? "am" : "en");
  const form = useAccountEntry(locale);
  const am = locale === "am";
  const titles = am ? { login: "ግባ", signup: "መለያ ፍጠር", reset: "የይለፍ ቃል ቀይር", social: "ምዝገባውን ጨርስ" }
    : { login: "Sign in", signup: "Create account", reset: "Reset password", social: "Complete signup" };
  const providers: SocialProvider[] = Platform.OS === "ios" ? ["google", "facebook", "telegram", "apple"] : ["google", "facebook", "telegram"];
  const input = { backgroundColor: palette.surface, color: palette.foreground, borderColor: palette.border,
    borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 10 };
  const newAccount = ["signup", "social"].includes(form.mode);
  return <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 24 }}>
      <View style={{ gap: 13, width: "100%", maxWidth: 440, alignSelf: "center" }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={{ color: palette.primary, fontSize: 18, fontWeight: "700" }}>Travide</Text>
          <Pressable accessibilityRole="button" onPress={() => setLocale(am ? "en" : "am")}><Text style={{ color: palette.primary }}>{am ? "English" : "አማርኛ"}</Text></Pressable>
        </View>
        <Text accessibilityRole="header" style={{ color: palette.foreground, fontSize: 34, fontWeight: "700" }}>{titles[form.mode]}</Text>
        {newAccount && <TextInput accessibilityLabel={am ? "ስም" : "Name"} placeholder={am ? "ስም" : "Name"} placeholderTextColor={palette.muted} value={form.name} onChangeText={form.setName} style={input} />}
        <TextInput accessibilityLabel={am ? "ኢሜይል" : "Email"} placeholder={am ? "ኢሜይል" : "Email"} placeholderTextColor={palette.muted} autoCapitalize="none"
          keyboardType="email-address" autoComplete="email" value={form.email} onChangeText={form.setEmail} style={input} />
        {newAccount && <TextInput accessibilityLabel="Phone" placeholder="+251…" placeholderTextColor={palette.muted} keyboardType="phone-pad" value={form.phone} onChangeText={form.setPhone} style={input} />}
        {form.mode === "reset" && form.resetSent && <TextInput accessibilityLabel={am ? "የማረጋገጫ ኮድ" : "Reset code"} placeholder={am ? "የማረጋገጫ ኮድ" : "Verification code"} placeholderTextColor={palette.muted}
          keyboardType="number-pad" value={form.code} onChangeText={form.setCode} maxLength={6} style={input} />}
        {form.mode !== "social" && (form.mode !== "reset" || form.resetSent) &&
          <TextInput accessibilityLabel={am ? "የይለፍ ቃል" : "Password"} placeholder={am ? "የይለፍ ቃል" : "Password"} placeholderTextColor={palette.muted} secureTextEntry autoComplete={form.mode === "login" ? "current-password" : "new-password"}
            value={form.password} onChangeText={form.setPassword} style={input} />}
        {form.error ? <Text accessibilityRole="alert" style={{ color: palette.error }}>{form.error}</Text> : null}
        {form.message ? <Text style={{ color: palette.muted }}>{form.message}</Text> : null}
        <Pressable accessibilityRole="button" disabled={form.busy} onPress={() => void form.submit()}
          style={{ backgroundColor: palette.primary, opacity: form.busy ? .55 : 1, borderRadius: 10, alignItems: "center", padding: 14 }}>
          <Text style={{ color: palette.onPrimary, fontWeight: "700" }}>{form.busy ? am ? "ትንሽ ይጠብቁ…" : "Please wait…" : form.mode === "reset" && !form.resetSent ? am ? "ኮድ ላክ" : "Send code" : titles[form.mode]}</Text>
        </Pressable>
        {form.mode === "login" ? <>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Pressable onPress={() => form.changeMode("signup")}><Text style={{ color: palette.primary }}>{titles.signup}</Text></Pressable>
            <Pressable onPress={() => form.changeMode("reset")}><Text style={{ color: palette.primary }}>{am ? "የይለፍ ቃል ረሱ?" : "Forgot password?"}</Text></Pressable>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {providers.map((provider) => <Pressable key={provider} accessibilityRole="button" disabled={form.busy} onPress={() => void form.social(provider)} style={input}>
              <Text style={{ color: palette.foreground, textTransform: "capitalize" }}>{provider}</Text>
            </Pressable>)}
          </View>
        </> : <Pressable onPress={() => form.changeMode("login")}><Text style={{ color: palette.primary }}>{am ? "ወደ መግቢያ ተመለስ" : "Back to sign-in"}</Text></Pressable>}
      </View>
    </ScrollView>
  </SafeAreaView>;
}
