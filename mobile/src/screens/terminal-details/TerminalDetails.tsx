import { useTerminalDetails } from "./hooks/use-terminal-details";
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  ScrollView,
  Text,
} from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStack } from "../../navigation/route-types";
import type { BoardingLocation } from "../../api/journeys";
import { publicAssetUrl, request } from "../../api/client";
import { useSession } from "../../session/session-provider";
import { usePalette } from "../../styles/theme";
import { useStrings } from "../../i18n/strings";
export function TerminalDetails({
  route,
  navigation,
}: NativeStackScreenProps<RootStack, "TerminalDetails">) {
  const p = usePalette();
  const am = useStrings().locale === "am";
  const { item, error, photo, setPhoto, token } = useTerminalDetails(
    route.params.id,
  );
  return (
    <ScrollView contentContainerStyle={{ padding: 22, gap: 20 }}>
      {!item && !error && <ActivityIndicator color={p.foreground} />}
      {error && (
        <>
          <Text accessibilityRole="alert" style={{ color: p.error }}>
            {error}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate("Routes")}
          >
            <Text style={{ color: p.foreground, fontWeight: "600" }}>
              {am ? "ሌሎች መስመሮችን አሳይ" : "Explore current routes"}
            </Text>
          </Pressable>
        </>
      )}
      {item && (
        <>
          <Text
            style={{ color: p.foreground, fontSize: 29, fontWeight: "700" }}
          >
            {item.name}
          </Text>
          {photo && (
            <Image
              source={{
                uri: publicAssetUrl(
                  `/api/v1/boarding-locations/${item.id}/photo`,
                ),
                headers: { Authorization: `Bearer ${token}` },
              }}
              onError={() => setPhoto(false)}
              style={{ height: 220, borderRadius: 24 }}
            />
          )}
          <Text style={{ color: p.muted, lineHeight: 23 }}>
            {item.landmark}
          </Text>
          <Pressable
            accessibilityRole="link"
            onPress={() =>
              void Linking.openURL(
                `https://www.google.com/maps/search/?api=1&query=${item.latitude},${item.longitude}`,
              )
            }
            style={{
              padding: 18,
              backgroundColor: p.primary,
              borderRadius: 18,
              alignItems: "center",
            }}
          >
            <Text style={{ color: p.onPrimary, fontWeight: "700" }}>
              {am ? "በጉግል ካርታ ክፈት" : "Open in Google Maps"}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              navigation.navigate("Reviews", {
                target: "terminal",
                id: item.id,
                title: item.name,
              })
            }
            style={{
              padding: 18,
              backgroundColor: p.surface,
              borderRadius: 18,
              alignItems: "center",
            }}
          >
            <Text style={{ color: p.foreground, fontWeight: "600" }}>
              {am ? "ግምገማዎችን አሳይ" : "View reviews"}
            </Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}
