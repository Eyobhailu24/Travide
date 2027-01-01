import Ionicons from "@expo/vector-icons/Ionicons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Image,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { RootStack } from "../../navigation/route-types";
import { usePalette } from "../../styles/theme";
import { useStrings } from "../../i18n/strings";
import { JourneyMap, mapAvailable } from "./components/journey-map";
import { mapIssue, mapIssueMessage } from "../../config/maps";
import { fareLabel, JourneyItinerary } from "./components/journey-itinerary";

export function JourneyResults({
  navigation,
  route,
}: NativeStackScreenProps<RootStack, "JourneyResults">) {
  const { t: tr, locale: uiLocale } = useStrings();

  const p = usePalette();
  const am = useStrings().locale === "am";
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;
  const journey = route.params.result.items[selected];
  const collapsed = Math.max(310, height * 0.48);
  const expandedHeight = height - insets.top - 100;
  async function toggle() {
    const next = !expanded;
    setExpanded(next);
    const reduced = await AccessibilityInfo.isReduceMotionEnabled();
    Animated.timing(progress, {
      toValue: next ? 1 : 0,
      duration: reduced ? 0 : 250,
      useNativeDriver: false,
    }).start();
  }
  if (!journey) return null;
  return (
    <View style={{ flex: 1, backgroundColor: p.surface }}>
      <View style={{ position: "absolute", inset: 0 }}>
        {mapAvailable ? (
          <JourneyMap journey={journey} fullScreen bottomPadding={collapsed} />
        ) : (
          <View
            style={{
              height: height - collapsed,
              alignItems: "center",
              justifyContent: "center",
              gap: 12,
              paddingTop: 70,
            }}
          >
            <Ionicons name="map-outline" size={42} color={p.muted} />
            <Text style={{ color: p.muted }}>{tr("Map unavailable")}</Text>
            {mapIssue && (
              <Text
                style={{
                  color: p.muted,
                  textAlign: "center",
                  paddingHorizontal: 26,
                  lineHeight: 21,
                }}
              >
                {tr(mapIssueMessage(mapIssue))}
              </Text>
            )}
          </View>
        )}
      </View>
      <View
        style={{
          position: "absolute",
          top: insets.top + 12,
          left: 18,
          right: 18,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr("Back")}
          onPress={() => navigation.goBack()}
          style={{
            height: 48,
            width: 48,
            borderRadius: 24,
            backgroundColor: p.background,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name="arrow-back" color={p.foreground} size={25} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.goBack()}
          style={{
            flex: 1,
            paddingHorizontal: 17,
            paddingVertical: 12,
            borderRadius: 21,
            backgroundColor: p.background,
            gap: 4,
          }}
        >
          <Text numberOfLines={1} style={{ color: p.muted, fontSize: 11 }}>
            {route.params.origin.label}
          </Text>
          <Text
            numberOfLines={1}
            style={{ color: p.foreground, fontWeight: "700", fontSize: 15 }}
          >
            {route.params.destination.label}
          </Text>
        </Pressable>
      </View>
      <Animated.View
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: progress.interpolate({
            inputRange: [0, 1],
            outputRange: [collapsed, expandedHeight],
          }),
          borderTopLeftRadius: 30,
          borderTopRightRadius: 30,
          backgroundColor: p.background,
          paddingBottom: Math.max(insets.bottom, 12),
          shadowColor: "#000",
          shadowOpacity: 0.12,
          shadowRadius: 20,
          elevation: 6,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr("Expand or collapse journey details")}
          onPress={() => void toggle()}
          style={{
            alignItems: "center",
            paddingTop: 12,
            paddingBottom: 18,
            gap: 17,
          }}
        >
          <View
            style={{
              height: 4,
              width: 42,
              borderRadius: 3,
              backgroundColor: p.border,
            }}
          />
          <Text
            style={{
              color: p.foreground,
              fontSize: 23,
              fontWeight: "700",
              letterSpacing: -0.6,
            }}
          >
            {tr("Ways to get there")}
          </Text>
        </Pressable>
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: 20,
            gap: 6,
            paddingBottom: 20,
          }}
          showsVerticalScrollIndicator={false}
        >
          {route.params.result.items.map((option, index) => {
            const bus = option.legs.some(
              (leg) => leg.kind === "ride" && leg.transport_mode === "bus",
            );
            const walk = option.legs.reduce(
              (total, leg) =>
                total + (leg.kind === "walk" ? (leg.distance_m ?? 0) : 0),
              0,
            );
            return (
              <Pressable
                key={index}
                accessibilityRole="button"
                accessibilityState={{ selected: index === selected }}
                onPress={() => setSelected(index)}
                style={{
                  minHeight: 94,
                  padding: 14,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 13,
                  borderRadius: 19,
                  borderWidth: index === selected ? 2 : 1,
                  borderColor:
                    index === selected ? p.foreground : "transparent",
                }}
              >
                <Image
                  source={
                    bus
                      ? require("../../../assets/city-bus.png")
                      : require("../../../assets/minibus.png")
                  }
                  resizeMode="contain"
                  style={{ width: 65, height: 55 }}
                />
                <View style={{ flex: 1, gap: 5 }}>
                  <Text
                    style={{
                      color: p.foreground,
                      fontSize: 17,
                      fontWeight: "700",
                    }}
                  >
                    {bus ? tr("Bus connection") : tr("Minibus taxi")}
                  </Text>
                  <Text style={{ color: p.muted, fontSize: 12 }}>
                    {option.transfers
                      ? option.transfers + tr(" transfers")
                      : tr("Direct")}
                    {walk ? " · " + walk + tr(" m walk") : ""}
                  </Text>
                </View>
                <Text
                  style={{
                    color: p.foreground,
                    fontWeight: "700",
                    fontSize: 15,
                    maxWidth: 110,
                    textAlign: "right",
                  }}
                >
                  {fareLabel(option.total_fare, tr("Fare unknown"))}
                </Text>
              </Pressable>
            );
          })}
          <View style={{ marginTop: 12 }}>
            <JourneyItinerary
              journey={journey}
              onReview={(target, id, title) =>
                navigation.navigate("Reviews", { target, id, title })
              }
            />
          </View>
        </ScrollView>
        <Pressable
          accessibilityRole="button"
          onPress={() => void toggle()}
          style={{
            marginHorizontal: 20,
            marginTop: 8,
            padding: 16,
            borderRadius: 19,
            backgroundColor: p.primary,
            alignItems: "center",
          }}
        >
          <Text style={{ color: p.onPrimary, fontSize: 16, fontWeight: "700" }}>
            {expanded ? tr("Show more of the map") : tr("See boarding details")}
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}
