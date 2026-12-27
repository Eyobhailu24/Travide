import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStack } from "../../navigation/route-types";
import { usePalette } from "../../styles/theme";
import { useStrings } from "../../i18n/strings";
import { useRouteDetails } from "./hooks/use-route-details";
export function RouteDetails({
  route,
  navigation,
}: NativeStackScreenProps<RootStack, "RouteDetails">) {
  const p = usePalette();
  const am = useStrings().locale === "am";
  const { item, error, retry } = useRouteDetails(route.params.id);
  return (
    <ScrollView
      contentContainerStyle={{ padding: 22, gap: 20, paddingBottom: 45 }}
    >
      {!item && !error && <ActivityIndicator color={p.foreground} />}
      {error && (
        <View style={{ gap: 15 }}>
          <Text accessibilityRole="alert" style={{ color: p.error }}>
            {error}
          </Text>
          <Pressable accessibilityRole="button" onPress={() => void retry()}>
            <Text style={{ color: p.foreground }}>
              {am ? "እንደገና ሞክር" : "Retry"}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate("Routes")}
          >
            <Text style={{ color: p.foreground, fontWeight: "600" }}>
              {am ? "ሌሎች መስመሮችን አሳይ" : "Explore other routes"}
            </Text>
          </Pressable>
        </View>
      )}
      {item && (
        <>
          <Ionicons name="bus-outline" size={36} color={p.foreground} />
          <Text
            style={{
              color: p.foreground,
              fontSize: 28,
              fontWeight: "700",
              letterSpacing: -0.7,
            }}
          >
            {item.terminal_name} → {item.destination_name}
          </Text>
          <View
            style={{
              padding: 20,
              borderRadius: 22,
              backgroundColor: p.surface,
              gap: 12,
            }}
          >
            <Text
              style={{ color: p.foreground, fontSize: 20, fontWeight: "700" }}
            >
              {item.fare_min_minor === null
                ? am
                  ? "ዋጋ አልታወቀም"
                  : "Fare unknown"
                : `${item.fare_min_minor / 100}${item.fare_max_minor === null || item.fare_max_minor === item.fare_min_minor ? "" : `–${item.fare_max_minor / 100}`} ETB`}
            </Text>
            {item.service_windows.length ? (
              item.service_windows.map((window, index) => (
                <Text key={index} style={{ color: p.muted, lineHeight: 21 }}>
                  {window.days.join(", ")} · {window.opens.slice(0, 5)}–
                  {window.closes.slice(0, 5)}
                </Text>
              ))
            ) : (
              <Text style={{ color: p.muted }}>
                {am ? "የአገልግሎት ሰዓት አልታወቀም" : "Operating hours unknown"}
              </Text>
            )}
          </View>
          <Text
            style={{ color: p.foreground, fontWeight: "700", fontSize: 19 }}
          >
            {am ? "መሳፈሪያዎች" : "Places to board"}
          </Text>
          {item.points
            .filter((point) => point.kind !== "waypoint")
            .map((point, index) => (
              <Pressable
                key={index}
                accessibilityRole="link"
                onPress={() =>
                  void Linking.openURL(
                    `https://www.google.com/maps/search/?api=1&query=${point.latitude},${point.longitude}`,
                  )
                }
                style={{
                  flexDirection: "row",
                  gap: 12,
                  padding: 17,
                  backgroundColor: p.surface,
                  borderRadius: 18,
                }}
              >
                <Ionicons
                  name="location-outline"
                  size={21}
                  color={p.foreground}
                />
                <View style={{ flex: 1, gap: 5 }}>
                  <Text style={{ color: p.foreground, fontWeight: "600" }}>
                    {point.name}
                  </Text>
                  {Boolean(point.landmark) && (
                    <Text style={{ color: p.muted, fontSize: 12 }}>
                      {point.landmark}
                    </Text>
                  )}
                </View>
              </Pressable>
            ))}
          {Boolean(item.notes) && (
            <Text style={{ color: p.muted, lineHeight: 23 }}>{item.notes}</Text>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              navigation.navigate("Reviews", {
                target: "route",
                id: item.route_id,
                title: `${item.terminal_name} ? ${item.destination_name}`,
              })
            }
            style={{
              padding: 18,
              borderRadius: 18,
              backgroundColor: p.primary,
              alignItems: "center",
            }}
          >
            <Text style={{ color: p.onPrimary, fontWeight: "700" }}>
              {am ? "ግምገማዎችን አሳይ" : "View reviews"}
            </Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}
