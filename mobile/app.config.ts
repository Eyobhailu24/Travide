import type { ExpoConfig } from "expo/config";

const androidMapKey = process.env.GOOGLE_MAPS_ANDROID_KEY?.trim();
const iosMapKey = process.env.GOOGLE_MAPS_IOS_KEY?.trim();

export default {
  name: "Travide",
  slug: "travide",
  scheme: "travide",
  version: "0.1.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  ios: { bundleIdentifier: "com.travide.app" },
  android: {
    package: "com.travide.app",
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: "#1b1b1b",
      monochromeImage: "./assets/notification-icon.png",
    },
  },
  plugins: [
    "expo-web-browser",
    [
      "expo-notifications",
      { icon: "./assets/notification-icon.png", color: "#276ef1" },
    ],
    "expo-iap",
    "expo-secure-store",
    [
      "expo-location",
      {
        locationWhenInUsePermission:
          "Use your location to position a terminal or route point.",
      },
    ],
    [
      "expo-image-picker",
      {
        photosPermission: "Choose a terminal photo for a route submission.",
        cameraPermission: "Take a terminal photo.",
        microphonePermission: false,
      },
    ],
    [
      "react-native-maps",
      {
        androidGoogleMapsApiKey: androidMapKey,
        iosGoogleMapsApiKey: iosMapKey,
      },
    ],
  ],
  extra: {
    ...(process.env.EAS_PROJECT_ID
      ? { eas: { projectId: process.env.EAS_PROJECT_ID } }
      : {}),
    androidMapConfigured: Boolean(androidMapKey),
    iosMapConfigured: Boolean(iosMapKey),
  },
} satisfies ExpoConfig;
