import Ionicons from "@expo/vector-icons/Ionicons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Pressable, ScrollView, Text, View } from "react-native";
import type { RootStack } from "../../navigation/route-types";
import { useFloatingNavigationInset } from "../../navigation/floating-navigation-layout";
import { usePalette } from "../../styles/theme";
import { useStrings } from "../../i18n/strings";
import { useSession } from "../../session/session-provider";

export function Profile({
  navigation,
}: NativeStackScreenProps<RootStack, "Profile">) {
  const p = usePalette();
  const bottomInset = useFloatingNavigationInset();
  const am = useStrings().locale === "am";
  const { session, signOut } = useSession();
  const items = [
    {
      route: "Notifications",
      icon: "notifications-outline",
      label: am ? "ማሳወቂያዎች" : "Notifications",
    },
    {
      route: "PersonalDetails",
      icon: "person-outline",
      label: am ? "የግል መረጃ" : "Personal details",
    },
    {
      route: "ContactVerification",
      icon: "checkmark-circle-outline",
      label: am ? "ኢሜይል እና ስልክ" : "Email & phone verification",
    },
    {
      route: "AppearanceSettings",
      icon: "contrast-outline",
      label: am ? "ገጽታ እና ቋንቋ" : "Appearance & language",
    },
    {
      route: "ChangePassword",
      icon: "lock-closed-outline",
      label: am ? "የይለፍ ቃል ቀይር" : "Change password",
    },
    {
      route: "LinkedAccounts",
      icon: "link-outline",
      label: am ? "የተገናኙ መለያዎች" : "Linked sign-in methods",
    },
    {
      route: "AccountSettings",
      icon: "settings-outline",
      label: am ? "የመለያ ቅንብሮች" : "Manage account",
    },
  ] as const;
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        padding: 22,
        gap: 12,
        paddingBottom: Math.max(35, bottomInset),
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 16,
          paddingBottom: 20,
        }}
      >
        <View
          style={{
            width: 70,
            height: 70,
            borderRadius: 26,
            backgroundColor: p.surface,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text
            style={{ color: p.foreground, fontWeight: "700", fontSize: 29 }}
          >
            {(session?.account.display_name || "T").slice(0, 1).toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text
            style={{
              color: p.foreground,
              fontWeight: "700",
              fontSize: 25,
              letterSpacing: -0.6,
            }}
          >
            {session?.account.display_name}
          </Text>
          <Text style={{ color: p.muted, marginTop: 4, fontSize: 13 }}>
            {session?.account.email}
          </Text>
        </View>
      </View>
      {session?.access.state === "verification_required" && (
        <Text style={{ color: p.muted, lineHeight: 22, paddingBottom: 8 }}>
          {am
            ? "ጉዞ ለመፈለግ ኢሜይልና ስልክዎን ያረጋግጡ።"
            : "Verify your email and phone to start searching for journeys."}
        </Text>
      )}
      {items.map(({ route, icon, label }) => (
        <Pressable
          key={route}
          accessibilityRole="button"
          onPress={() => navigation.navigate(route)}
          style={({ pressed }) => ({
            backgroundColor: p.surface,
            opacity: pressed ? 0.7 : 1,
            borderRadius: 20,
            minHeight: 67,
            flexDirection: "row",
            alignItems: "center",
            gap: 13,
            paddingHorizontal: 18,
          })}
        >
          <Ionicons name={icon} color={p.foreground} size={22} />
          <Text
            style={{
              flex: 1,
              color: p.foreground,
              fontSize: 15,
              fontWeight: "600",
            }}
          >
            {label}
          </Text>
          <Ionicons name="chevron-forward" size={17} color={p.muted} />
        </Pressable>
      ))}
      <Pressable
        accessibilityRole="button"
        onPress={() => void signOut()}
        style={{
          minHeight: 52,
          alignItems: "center",
          justifyContent: "center",
          marginTop: 10,
        }}
      >
        <Text style={{ color: p.foreground, fontWeight: "600" }}>
          {am ? "ውጣ" : "Sign out"}
        </Text>
      </Pressable>
    </ScrollView>
  );
}
