import Constants from "expo-constants";
import { Platform } from "react-native";
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from "react-native-maps";

import type { Coordinate } from "../../../api/contracts";
import { usePalette } from "../../../styles/theme";
import { useThemePreference } from "../../../styles/appearance";
import type { PointField } from "../form-data";

export function RouteMap({ points, selected, readOnly, place }: {
  points: PointField[]; selected: number; readOnly: boolean; place: (coordinate: Coordinate) => void;
}) {
  const palette = usePalette();
  const { dark } = useThemePreference();
  const configured = Platform.OS === "android" ? Constants.expoConfig?.extra?.androidMapConfigured :
    Platform.OS === "ios" && Constants.expoConfig?.extra?.iosMapConfigured;
  if (!configured) return null;
  const coordinates = points.flatMap((point, index) => {
    const latitude = Number(point.latitude);
    const longitude = Number(point.longitude);
    if (!point.latitude.trim() || !point.longitude.trim() || !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return [];
    return [{ index, latitude, longitude }];
  });
  return <MapView provider={PROVIDER_GOOGLE} userInterfaceStyle={dark ? "dark" : "light"}
    style={{ height: 215, borderRadius: 10 }}
    initialRegion={{ latitude: coordinates[0]?.latitude ?? 9.031, longitude: coordinates[0]?.longitude ?? 38.74,
      latitudeDelta: .09, longitudeDelta: .09 }} onPress={readOnly ? undefined : (event) => place(event.nativeEvent.coordinate)}>
    {coordinates.map(({ index, latitude, longitude }) => <Marker key={index} coordinate={{ latitude, longitude }}
      title={points[index].name || `Point ${index + 1}`} pinColor={index === selected ? palette.location : palette.muted} />)}
    {coordinates.length > 1 && <Polyline coordinates={coordinates} strokeWidth={4} strokeColor={palette.location} />}
  </MapView>;
}
