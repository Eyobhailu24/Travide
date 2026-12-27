import Constants from "expo-constants";
import { useEffect, useRef, useState } from "react";
import { Modal, Platform, Pressable, Text, View } from "react-native";
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";

import type { Coordinate } from "../../../api/contracts";
import type { Journey } from "../../../api/journeys";
import { usePalette } from "../../../styles/theme";
import { useThemePreference } from "../../../styles/appearance";
import { useStrings } from "../../../i18n/strings";
import { useSession } from "../../../session/session-provider";
import { useWalkingShapes } from "../hooks/use-walking-shapes";

const center = {
  latitude: 9.031,
  longitude: 38.74,
  latitudeDelta: 0.12,
  longitudeDelta: 0.12,
};
const lightColors = ["#171717", "#276ef1", "#8252b7", "#087c74"];
const darkColors = ["#f5f5f5", "#5595ff", "#d2a8ff", "#69d6c8"];

export const mapAvailable = Boolean(
  Platform.OS === "android"
    ? Constants.expoConfig?.extra?.androidMapConfigured
    : Platform.OS === "ios" && Constants.expoConfig?.extra?.iosMapConfigured,
);

export function JourneyMap({
  journey,
  fullScreen = false,
  bottomPadding = 35,
}: {
  journey: Journey;
  fullScreen?: boolean;
  bottomPadding?: number;
}) {
  const { t: tr, locale: uiLocale } = useStrings();

  const ref = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const { dark } = useThemePreference();
  const colors = dark ? darkColors : lightColors;
  const am = useStrings().locale === "am";
  const { session } = useSession();
  const walking = useWalkingShapes(journey, session?.token ?? "", mapAvailable);
  useEffect(() => {
    if (!ready) return;
    const coordinates = journey.legs.flatMap((leg) =>
      leg.kind === "ride"
        ? leg.points.map(({ latitude, longitude }) => ({ latitude, longitude }))
        : [leg.origin, leg.destination],
    );
    if (coordinates.length > 1)
      ref.current?.fitToCoordinates(coordinates, {
        edgePadding: {
          top: fullScreen ? 150 : 35,
          right: 45,
          bottom: bottomPadding + 35,
          left: 45,
        },
        animated: false,
      });
  }, [journey, ready, fullScreen, bottomPadding]);
  if (!mapAvailable) return null;
  let rideColor = 0;
  return (
    <MapView
      ref={ref}
      onMapReady={() => setReady(true)}
      style={fullScreen ? { flex: 1 } : { height: 275 }}
      provider={PROVIDER_GOOGLE}
      userInterfaceStyle={dark ? "dark" : "light"}
      initialRegion={center}
    >
      {journey.legs.flatMap((leg, index) => {
        if (leg.kind !== "ride") return [];
        const tint = colors[rideColor++ % colors.length];
        return [
          <Polyline
            key={`line-${index}`}
            strokeColor={tint}
            strokeWidth={5}
            coordinates={leg.points}
          />,
          <Marker
            key={`board-${index}`}
            coordinate={leg.board}
            pinColor={tint}
            title={tr("Board at ") + leg.board.name}
          />,
          <Marker
            key={`exit-${index}`}
            coordinate={leg.exit}
            pinColor={tint}
            title={tr("Get off at ") + leg.exit.name}
          />,
        ];
      })}
      {walking.map((coordinates, index) => (
        <Polyline
          key={`walk-${index}`}
          strokeColor={dark ? "#dddddd" : "#545454"}
          strokeWidth={3}
          lineDashPattern={[5, 6]}
          coordinates={coordinates}
        />
      ))}
    </MapView>
  );
}

export function PinPicker({
  close,
  select,
}: {
  close: () => void;
  select: (coordinates: Coordinate) => void;
}) {
  const { t: tr, locale: uiLocale } = useStrings();

  const [pin, setPin] = useState<Coordinate>();
  const palette = usePalette();
  const { dark } = useThemePreference();
  const am = useStrings().locale === "am";
  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }}>
        <View
          style={{
            padding: 16,
            flexDirection: "row",
            justifyContent: "space-between",
          }}
        >
          <Text
            style={{
              color: palette.foreground,
              fontSize: 17,
              fontWeight: "700",
            }}
          >
            {tr("Tap to place a pin")}
          </Text>
          <Pressable accessibilityRole="button" onPress={close}>
            <Text style={{ color: palette.primary }}>{tr("Cancel")}</Text>
          </Pressable>
        </View>
        <MapView
          provider={PROVIDER_GOOGLE}
          userInterfaceStyle={dark ? "dark" : "light"}
          initialRegion={center}
          onPress={(event) => setPin(event.nativeEvent.coordinate)}
          style={{ flex: 1 }}
        >
          {pin && <Marker coordinate={pin} />}
        </MapView>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            if (pin) select(pin);
          }}
          disabled={!pin}
          style={{
            margin: 16,
            padding: 14,
            borderRadius: 10,
            alignItems: "center",
            opacity: pin ? 1 : 0.55,
            backgroundColor: palette.primary,
          }}
        >
          <Text style={{ color: palette.onPrimary, fontWeight: "700" }}>
            {tr("Use this pin")}
          </Text>
        </Pressable>
      </SafeAreaView>
    </Modal>
  );
}
