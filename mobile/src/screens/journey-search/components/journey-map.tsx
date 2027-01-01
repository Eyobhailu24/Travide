import { useEffect, useRef, useState } from "react";
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from "react-native-maps";

import type { Coordinate } from "../../../api/contracts";
import type { Journey } from "../../../api/journeys";
import { usePalette } from "../../../styles/theme";
import { useThemePreference } from "../../../styles/appearance";
import { useStrings } from "../../../i18n/strings";
import { useSession } from "../../../session/session-provider";
import { useWalkingShapes } from "../hooks/use-walking-shapes";

import { addisMapRegion, mapAvailable } from "../../../config/maps";
export { mapAvailable } from "../../../config/maps";

const lightColors = ["#171717", "#276ef1", "#8252b7", "#087c74"];
const darkColors = ["#f5f5f5", "#5595ff", "#d2a8ff", "#69d6c8"];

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
      initialRegion={addisMapRegion}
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
