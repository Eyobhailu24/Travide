import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { usePalette } from "../../styles/theme";
import { useThemePreference, type ThemeMode } from "../../styles/appearance";
import { useStrings } from "../../i18n/strings";
import { useSession } from "../../session/session-provider";
import type { SocialProvider } from "../../api/account";
import { useProfile } from "./hooks/use-profile";

export function Profile() {
  const p = usePalette();
  const { mode, setMode } = useThemePreference();
  const am = useStrings().locale === "am";
  const { session } = useSession();
  const state = useProfile();
  const [section, setSection] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [locale, setLocale] = useState<"en" | "am">("en");
  const [emailCode, setEmailCode] = useState("");
  const [phoneCode, setPhoneCode] = useState("");
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  useEffect(() => { if (state.profile) { setName(state.profile.display_name); setEmail(state.profile.email); setPhone(state.profile.phone ?? ""); setLocale(state.profile.locale); } }, [state.profile]);
  const field = { padding: 15, color: p.foreground, backgroundColor: p.background, borderColor: p.border, borderWidth: 1, borderRadius: 14, minHeight: 51 };
  function action(label: string, run: () => unknown, primary = false) {
    return <Pressable key={label} accessibilityRole="button" disabled={state.busy} onPress={() => void run()} style={{ padding: 13, borderRadius: 13, alignItems: "center", backgroundColor: primary ? p.primary : p.background }}>
      <Text style={{ color: primary ? p.onPrimary : p.foreground, fontWeight: "600" }}>{label}</Text></Pressable>;
  }
  function group(id: string, label: string, icon: keyof typeof Ionicons.glyphMap, content: ReactNode) {
    const open = section === id || (id === "contacts" && state.profile && (!state.profile.email_verified || !state.profile.phone_verified));
    return <View style={{ backgroundColor: p.surface, borderRadius: 20, overflow: "hidden" }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: Boolean(open) }} onPress={() => setSection(section === id ? null : id)}
        style={{ minHeight: 65, flexDirection: "row", alignItems: "center", gap: 13, paddingHorizontal: 17 }}>
        <Ionicons name={icon} color={p.foreground} size={22} /><Text style={{ flex: 1, color: p.foreground, fontSize: 15, fontWeight: "600" }}>{label}</Text><Ionicons name={open ? "chevron-up" : "chevron-forward"} size={17} color={p.muted} />
      </Pressable>
      {open && <View style={{ padding: 15, paddingTop: 0, gap: 10 }}>{content}</View>}
    </View>;
  }
  const providers: SocialProvider[] = Platform.OS === "ios" ? ["google", "facebook", "telegram", "apple"] : ["google", "facebook", "telegram"];
  return <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 22, gap: 12, paddingBottom: 35 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 16, paddingBottom: 16 }}>
      <View style={{ width: 70, height: 70, borderRadius: 26, backgroundColor: p.surface, alignItems: "center", justifyContent: "center" }}><Text style={{ color: p.foreground, fontWeight: "700", fontSize: 29 }}>{(session?.account.display_name || "T").slice(0, 1).toUpperCase()}</Text></View>
      <View style={{ flex: 1 }}><Text style={{ color: p.foreground, fontWeight: "700", fontSize: 25, letterSpacing: -.6 }}>{session?.account.display_name}</Text><Text style={{ color: p.muted, marginTop: 4, fontSize: 13 }}>{session?.account.email}</Text></View>
    </View>
    {!state.profile && !state.error && <ActivityIndicator color={p.foreground} />}
    {group("details", am ? "የግል መረጃ" : "Personal details", "person-outline", <>
      <TextInput style={field} accessibilityLabel="Display name" value={name} onChangeText={setName} />
      {action(am ? "አስቀምጥ" : "Save details", () => state.save(name, locale), true)}
    </>)}
    {group("appearance", am ? "ገጽታ እና ቋንቋ" : "Appearance & language", "contrast-outline", <>
      <View style={{ flexDirection: "row", gap: 8 }}>{(["system", "light", "dark"] as ThemeMode[]).map((value) =>
        <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: value === mode }} onPress={() => setMode(value)}
          style={{ flex: 1, alignItems: "center", padding: 14, borderRadius: 13, borderWidth: 1, borderColor: value === mode ? p.foreground : p.border, backgroundColor: p.background }}>
          <Ionicons name={value === "system" ? "phone-portrait-outline" : value === "light" ? "sunny-outline" : "moon-outline"} color={p.foreground} size={22} />
          <Text style={{ marginTop: 6, fontSize: 12, color: p.foreground }}>{am ? { system: "መሣሪያ", light: "ብርሃን", dark: "ጨለማ" }[value] : value.charAt(0).toUpperCase() + value.slice(1)}</Text>
        </Pressable>)}</View>
      <View style={{ flexDirection: "row", gap: 8 }}>{action("English", () => { setLocale("en"); return state.save(name, "en"); })}{action("አማርኛ", () => { setLocale("am"); return state.save(name, "am"); })}</View>
    </>)}
    {group("contacts", am ? "ኢሜይል እና ስልክ" : "Email & phone verification", "checkmark-circle-outline", <>
      <Text style={{ color: p.muted, fontSize: 12 }}>Email · {state.profile?.email_verified ? "Verified" : "Verification needed"}</Text>
      <TextInput style={field} accessibilityLabel="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      {action("Send email code", () => state.send("email", email))}
      <TextInput style={field} accessibilityLabel="Email code" placeholder="Email code" placeholderTextColor={p.muted} keyboardType="number-pad" maxLength={6} value={emailCode} onChangeText={setEmailCode} />
      {action("Verify email", () => state.verify("email", emailCode), true)}
      <Text style={{ color: p.muted, fontSize: 12 }}>Phone · {state.profile?.phone_verified ? "Verified" : "Verification needed"}</Text>
      <TextInput style={field} accessibilityLabel="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+251…" placeholderTextColor={p.muted} />
      {action("Send SMS code", () => state.send("phone", phone))}
      <TextInput style={field} accessibilityLabel="SMS code" placeholder="SMS code" placeholderTextColor={p.muted} keyboardType="number-pad" maxLength={6} value={phoneCode} onChangeText={setPhoneCode} />
      {action("Verify phone", () => state.verify("phone", phoneCode), true)}
    </>)}
    {group("security", am ? "ደህንነት" : "Password & sign-in", "lock-closed-outline", <>
      <TextInput style={field} accessibilityLabel="Current password" placeholder="Current password" placeholderTextColor={p.muted} secureTextEntry value={current} onChangeText={setCurrent} />
      <TextInput style={field} accessibilityLabel="New password" placeholder="New password" placeholderTextColor={p.muted} secureTextEntry value={password} onChangeText={setPassword} />
      {action("Update password", () => state.password(current, password), true)}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{providers.map((provider) => action("Link " + provider, () => state.link(provider)))}</View>
    </>)}
    {group("manage", am ? "የመለያ ቅንብሮች" : "Manage account", "settings-outline", <>
      {action("Delete account", () => Alert.alert("Delete account?", "Your account and access will be removed. Manage any store subscription separately.", [
        { text: "Cancel" }, { text: "Delete", style: "destructive", onPress: () => void state.remove() },
      ]))}
    </>)}
    {state.error && <Text accessibilityRole="alert" style={{ color: p.error }}>{state.error}</Text>}
    {state.message && <Text accessibilityLiveRegion="polite" style={{ color: p.muted }}>{state.message}</Text>}
    {action(am ? "ውጣ" : "Sign out", state.signOut)}
  </ScrollView>;
}
