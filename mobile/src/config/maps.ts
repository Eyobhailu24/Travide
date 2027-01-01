import Constants from "expo-constants";
import { Platform, UIManager } from "react-native";

export type MapIssue = "native_missing" | "key_missing" | "unsupported" | null;

// These are the registered view names used by the installed maps version.
// Checking AIRMap alone would accept an older, incompatible native binary.
const nativeView =
  Platform.OS === "ios" ? "RNMapsGoogleMapView" : "RNMapsMapView";
const configured =
  Platform.OS === "ios"
    ? Constants.expoConfig?.extra?.iosMapConfigured === true
    : Constants.expoConfig?.extra?.androidMapConfigured === true;

export function mapIssueFor(
  platform: string,
  keyConfigured: boolean,
  nativeAvailable: boolean,
): MapIssue {
  if (platform !== "ios" && platform !== "android") return "unsupported";
  if (!nativeAvailable) return "native_missing";
  return keyConfigured ? null : "key_missing";
}

function nativeAvailable() {
  try {
    return UIManager.hasViewManagerConfig(nativeView);
  } catch {
    return false;
  }
}

export const mapIssue = mapIssueFor(Platform.OS, configured, nativeAvailable());
export const mapAvailable = mapIssue === null;
export const mapPickerAvailable =
  Platform.OS === "ios" || Platform.OS === "android";

export function mapIssueMessage(issue: Exclude<MapIssue, null>) {
  if (issue === "native_missing")
    return "This app build does not include Google Maps. Install an updated Travide build to use map pins.";
  if (issue === "key_missing")
    return "Google Maps is not configured in this build. Use location search or contact support.";
  return "Google Maps is unavailable on this platform. Use location search instead.";
}

export const addisMapRegion = {
  latitude: 9.031,
  longitude: 38.74,
  latitudeDelta: 0.12,
  longitudeDelta: 0.12,
};
