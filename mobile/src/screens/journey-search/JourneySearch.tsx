import Ionicons from "@expo/vector-icons/Ionicons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  Animated,
  Image,
  ImageBackground,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { RootStack } from "../../navigation/route-types";
import { useFloatingNavigationInset } from "../../navigation/floating-navigation-layout";
import { useStrings } from "../../i18n/strings";
import { useNotifications } from "../../notifications/notification-provider";
import { useSession } from "../../session/session-provider";
import { usePalette } from "../../styles/theme";
import { SponsorAds, SeasonalEffect } from "./components/home-extras";
import { useRecentLocations } from "./hooks/use-recent-locations";
import { useScreenMotion } from "./hooks/use-screen-motion";

export function JourneySearch({
  navigation,
}: NativeStackScreenProps<RootStack, "JourneySearch">) {
  const p = usePalette();
  const bottomInset = useFloatingNavigationInset();
  const am = useStrings().locale === "am";
  const { session } = useSession();
  const { unreadCount } = useNotifications();
  const { locations } = useRecentLocations();
  const motion = useScreenMotion();
  const open = () => navigation.navigate("DestinationSearch");
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ flex: 1, backgroundColor: p.background }}
    >
      <ScrollView
        contentContainerStyle={{ paddingBottom: Math.max(24, bottomInset) }}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={motion}>
          <View style={{ paddingHorizontal: 22, paddingTop: 14, gap: 24 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Pressable
                accessibilityRole="button"
                onPress={open}
                style={{
                  flexDirection: "row",
                  gap: 9,
                  alignItems: "center",
                  minHeight: 44,
                  flex: 1,
                }}
              >
                <View
                  style={{
                    width: 17,
                    height: 17,
                    borderRadius: 9,
                    backgroundColor: p.location + "30",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <View
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: 5,
                      backgroundColor: p.location,
                    }}
                  />
                </View>
                <Text
                  style={{
                    fontSize: 16,
                    color: p.foreground,
                    fontWeight: "500",
                  }}
                >
                  {am ? "አሁን ያሉበት" : "Your starting point"}
                </Text>
                <Ionicons name="chevron-down" size={15} color={p.muted} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  am
                    ? `ማሳወቂያዎች ${unreadCount}`
                    : `Notifications, ${unreadCount} unread`
                }
                onPress={() => navigation.navigate("Notifications")}
                style={{
                  height: 42,
                  width: 42,
                  marginRight: 8,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons
                  name="notifications-outline"
                  size={23}
                  color={p.foreground}
                />
                {unreadCount > 0 && (
                  <View
                    style={{
                      position: "absolute",
                      top: 1,
                      right: 0,
                      minWidth: 17,
                      height: 17,
                      paddingHorizontal: 3,
                      borderRadius: 9,
                      backgroundColor: p.location,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text
                      style={{ fontSize: 9, color: "#fff", fontWeight: "700" }}
                    >
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </Text>
                  </View>
                )}
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={am ? "መለያ" : "Your account"}
                onPress={() => navigation.navigate("Profile")}
                style={{
                  height: 38,
                  width: 38,
                  borderRadius: 19,
                  backgroundColor: p.surface,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text
                  style={{
                    color: p.foreground,
                    fontWeight: "700",
                    fontSize: 14,
                  }}
                >
                  {session?.account.display_name?.slice(0, 1).toUpperCase() ||
                    "T"}
                </Text>
              </Pressable>
            </View>
            <View>
              <Text
                style={{
                  fontSize: 12,
                  letterSpacing: 1.7,
                  color: p.muted,
                  fontWeight: "700",
                }}
              >
                {am ? "አዲስ አበባ" : "MOVE AROUND ADDIS"}
              </Text>
              <Text
                accessibilityRole="header"
                style={{
                  fontSize: 32,
                  letterSpacing: -1.1,
                  fontWeight: "700",
                  color: p.foreground,
                  marginTop: 5,
                }}
              >
                {am ? "ጉዞዎ ከዚህ ይጀምራል።" : "Your city. Your way."}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={open}
              style={({ pressed }) => ({
                backgroundColor: p.surface,
                minHeight: 68,
                borderRadius: 22,
                flexDirection: "row",
                alignItems: "center",
                gap: 13,
                paddingHorizontal: 20,
                opacity: pressed ? 0.75 : 1,
              })}
            >
              <Ionicons name="search" size={26} color={p.foreground} />
              <Text
                style={{
                  fontSize: 24,
                  fontWeight: "600",
                  letterSpacing: -0.6,
                  color: p.foreground,
                  flex: 1,
                }}
              >
                {am ? "ወዴት?" : "Where to?"}
              </Text>
              <Ionicons name="arrow-forward" size={23} color={p.foreground} />
            </Pressable>
          </View>
          {!!locations.length && (
            <View
              style={{
                marginHorizontal: 22,
                marginTop: 20,
                borderBottomWidth: 1,
                borderColor: p.border,
              }}
            >
              {locations.slice(0, 2).map((item) => (
                <Pressable
                  key={item.label}
                  accessibilityRole="button"
                  onPress={() =>
                    navigation.navigate("DestinationSearch", {
                      destination: item,
                    })
                  }
                  style={{
                    minHeight: 74,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 13,
                    borderTopWidth: 1,
                    borderColor: p.border,
                  }}
                >
                  <View
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 14,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: p.surface,
                    }}
                  >
                    <Ionicons
                      name="time-outline"
                      size={21}
                      color={p.foreground}
                    />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 16,
                        color: p.foreground,
                        fontWeight: "600",
                      }}
                    >
                      {item.label}
                    </Text>
                    <Text style={{ fontSize: 12, color: p.muted }}>
                      {am ? "የቅርብ ጊዜ መድረሻ" : "Recent destination"}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" color={p.muted} size={17} />
                </Pressable>
              ))}
            </View>
          )}
          <View style={{ marginTop: 26, paddingHorizontal: 22 }}>
            <Text
              accessibilityRole="header"
              style={{
                fontSize: 21,
                fontWeight: "700",
                letterSpacing: -0.4,
                color: p.foreground,
              }}
            >
              {am ? "መንገድዎን ያግኙ" : "Find your way"}
            </Text>
            <View style={{ flexDirection: "row", gap: 12, marginTop: 15 }}>
              {(
                [
                  {
                    icon: "bus-outline",
                    title: am ? "ሚኒባስ ታክሲ" : "Minibus taxi",
                  },
                  { icon: "bus", title: am ? "አውቶቡስ" : "City bus" },
                  {
                    icon: "navigate-outline",
                    title: am ? "መስመሮች" : "All routes",
                  },
                ] as const
              ).map((item) => (
                <Pressable
                  key={item.title}
                  accessibilityRole="button"
                  onPress={() =>
                    item.icon === "navigate-outline"
                      ? navigation.navigate("Routes")
                      : open()
                  }
                  style={({ pressed }) => ({
                    flex: 1,
                    gap: 9,
                    alignItems: "center",
                    opacity: pressed ? 0.65 : 1,
                  })}
                >
                  <View
                    style={{
                      height: 82,
                      width: "100%",
                      borderRadius: 25,
                      backgroundColor: p.surface,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {item.icon === "navigate-outline" ? (
                      <Ionicons
                        name={item.icon}
                        size={35}
                        color={p.foreground}
                      />
                    ) : (
                      <Image
                        source={
                          item.icon === "bus"
                            ? require("../../../assets/city-bus.png")
                            : require("../../../assets/minibus.png")
                        }
                        resizeMode="contain"
                        style={{ width: "95%", height: 76 }}
                      />
                    )}
                  </View>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "600",
                      color: p.foreground,
                    }}
                  >
                    {item.title}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={open}
            style={{
              marginHorizontal: 22,
              marginTop: 28,
              borderRadius: 24,
              overflow: "hidden",
            }}
          >
            <ImageBackground
              source={require("../../../assets/addis-transit.png")}
              style={{ height: 210, justifyContent: "flex-end" }}
            >
              <View
                style={{ backgroundColor: "#00000090", padding: 20, gap: 5 }}
              >
                <Text
                  style={{ color: "#fff", fontWeight: "700", fontSize: 22 }}
                >
                  {am ? "አዲስን ይወቁ።" : "A little local knowledge."}
                </Text>
                <Text style={{ color: "#eee", fontSize: 13 }}>
                  {am
                    ? "መሳፈሪያዎን ከመሄድዎ በፊት ይወቁ።"
                    : "Know where to board before you head out."}
                </Text>
              </View>
            </ImageBackground>
          </Pressable>
          {session?.account.permissions.includes("routes.submit") && (
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate("Submissions")}
              style={{
                margin: 22,
                padding: 16,
                borderRadius: 18,
                backgroundColor: p.surface,
                flexDirection: "row",
                gap: 12,
                alignItems: "center",
              }}
            >
              <Ionicons name="map-outline" size={24} color={p.foreground} />
              <Text style={{ color: p.foreground, flex: 1, fontWeight: "600" }}>
                {am ? "የመሪ ስራ ቦታ" : "Open guider workspace"}
              </Text>
              <Ionicons name="arrow-forward" size={18} color={p.foreground} />
            </Pressable>
          )}
          <View style={{ marginHorizontal: 22, marginTop: 22 }}>
            <SeasonalEffect />
            <SponsorAds />
          </View>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}
