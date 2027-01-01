import Ionicons from "@expo/vector-icons/Ionicons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { RootStack } from "../../navigation/route-types";
import { useSession } from "../../session/session-provider";
import { useStrings } from "../../i18n/strings";
import { usePalette } from "../../styles/theme";
import { LocationPicker } from "./components/location-picker";
import { mapPickerAvailable } from "../../config/maps";
import { PinPicker } from "./components/pin-picker";
import { useJourneySearch } from "./hooks/use-journey-search";
import { useRecentLocations } from "./hooks/use-recent-locations";

export function DestinationSearch({
  navigation,
  route,
}: NativeStackScreenProps<RootStack, "DestinationSearch">) {
  const { t: tr, locale: uiLocale } = useStrings();

  const p = usePalette();
  const { session } = useSession();
  const { copy, locale } = useStrings();
  const am = locale === "am";
  const planner = useJourneySearch(session?.token ?? "");
  const [pin, setPin] = useState<"origin" | "destination" | null>(null);
  const [transitionFinished, setTransitionFinished] = useState(false);
  const { locations, remember } = useRecentLocations();
  const initial = route.params?.destination;
  useEffect(
    () =>
      navigation.addListener("transitionEnd", ({ data }) => {
        if (!data.closing) setTransitionFinished(true);
      }),
    [navigation],
  );
  useEffect(() => {
    if (initial) planner.change("destination", initial);
  }, [initial]);
  useEffect(() => {
    if (planner.origin && planner.destination) void planner.search();
  }, [planner.origin, planner.destination]);
  useEffect(() => {
    if (
      !planner.result?.items.length ||
      !planner.origin ||
      !planner.destination
    )
      return;
    void remember(planner.destination).catch(() => undefined);
    navigation.navigate("JourneyResults", {
      result: planner.result,
      origin: planner.origin,
      destination: planner.destination,
    });
  }, [planner.result]);
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ flex: 1, backgroundColor: p.background }}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={{ flex: 1 }}>
          <View
            style={{
              paddingHorizontal: 20,
              paddingVertical: 12,
              flexDirection: "row",
              gap: 15,
              alignItems: "center",
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tr("Back")}
              onPress={() => navigation.goBack()}
              style={{ width: 44, height: 44, justifyContent: "center" }}
            >
              <Ionicons name="arrow-back" size={27} color={p.foreground} />
            </Pressable>
            <View>
              <Text
                style={{ color: p.foreground, fontWeight: "700", fontSize: 22 }}
              >
                {copy.to}
              </Text>
              <Text style={{ color: p.muted, marginTop: 2, fontSize: 12 }}>
                {tr("Choose your starting point and destination")}
              </Text>
            </View>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingHorizontal: 22,
              paddingBottom: 30,
              gap: 18,
            }}
          >
            <View
              style={{
                gap: 18,
                paddingBottom: 20,
                borderBottomWidth: 1,
                borderColor: p.border,
              }}
            >
              <LocationPicker
                token={session?.token ?? ""}
                label={copy.from}
                gps
                value={planner.origin}
                onChange={(value) => planner.change("origin", value)}
                onChoosePin={
                  mapPickerAvailable ? () => setPin("origin") : undefined
                }
              />
              <LocationPicker
                token={session?.token ?? ""}
                label={copy.destination}
                value={planner.destination}
                autoFocus={transitionFinished && !initial}
                onChange={(value) => planner.change("destination", value)}
                onChoosePin={
                  mapPickerAvailable ? () => setPin("destination") : undefined
                }
              />
            </View>
            {!planner.destination && locations.length > 0 && (
              <View>
                <Text
                  style={{
                    color: p.muted,
                    fontWeight: "600",
                    fontSize: 12,
                    marginBottom: 8,
                  }}
                >
                  {tr("RECENT DESTINATIONS")}
                </Text>
                {locations.map((item) => (
                  <Pressable
                    key={item.label}
                    accessibilityRole="button"
                    onPress={() => planner.change("destination", item)}
                    style={{
                      flexDirection: "row",
                      gap: 13,
                      alignItems: "center",
                      minHeight: 65,
                      borderBottomWidth: 0.5,
                      borderColor: p.border,
                    }}
                  >
                    <Ionicons name="time-outline" size={23} color={p.muted} />
                    <Text
                      numberOfLines={2}
                      style={{ flex: 1, color: p.foreground, fontSize: 16 }}
                    >
                      {item.label}
                    </Text>
                    <Ionicons
                      name="arrow-up-outline"
                      size={17}
                      color={p.muted}
                    />
                  </Pressable>
                ))}
              </View>
            )}
            <Pressable
              accessibilityRole="button"
              disabled={!planner.origin || !planner.destination || planner.busy}
              onPress={() => void planner.search()}
              style={{
                minHeight: 56,
                borderRadius: 17,
                backgroundColor: p.primary,
                justifyContent: "center",
                alignItems: "center",
                opacity: planner.origin && planner.destination ? 1 : 0.45,
                flexDirection: "row",
                gap: 10,
              }}
            >
              {planner.busy ? (
                <ActivityIndicator color={p.onPrimary} />
              ) : (
                <>
                  <Text
                    style={{
                      color: p.onPrimary,
                      fontSize: 16,
                      fontWeight: "700",
                    }}
                  >
                    {copy.journey}
                  </Text>
                  <Ionicons
                    name="arrow-forward"
                    size={20}
                    color={p.onPrimary}
                  />
                </>
              )}
            </Pressable>
            {planner.error && (
              <Text accessibilityRole="alert" style={{ color: p.error }}>
                {planner.error}
              </Text>
            )}
            {planner.result && !planner.result.items.length && (
              <Text accessibilityLiveRegion="polite" style={{ color: p.muted }}>
                {copy.noRoute}
              </Text>
            )}
          </ScrollView>
        </View>
        {pin && (
          <PinPicker
            close={() => setPin(null)}
            select={(coordinates) => {
              planner.change(pin, {
                label: tr("Map pin"),
                endpoint: { coordinates },
              });
              setPin(null);
            }}
          />
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
