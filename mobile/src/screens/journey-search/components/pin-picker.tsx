import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";
import type { Coordinate } from "../../../api/contracts";
import {
  addisMapRegion,
  mapIssue,
  mapIssueMessage,
} from "../../../config/maps";
import { useStrings } from "../../../i18n/strings";
import { useThemePreference } from "../../../styles/appearance";
import { usePalette } from "../../../styles/theme";
import { usePinPicker } from "../hooks/use-pin-picker";

export function PinPicker({
  close,
  select,
}: {
  close: () => void;
  select: (point: Coordinate) => void;
}) {
  const { t } = useStrings();
  const p = usePalette();
  const { dark } = useThemePreference();
  const picker = usePinPicker();
  const issue = mapIssue
    ? mapIssueMessage(mapIssue)
    : picker.timedOut
      ? "The map could not load. Check your connection or Google Maps setup, then try again."
      : null;
  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="fullScreen"
      onShow={picker.presented}
      onRequestClose={close}
    >
      <SafeAreaView style={{ flex: 1, backgroundColor: p.background }}>
        <View
          style={{
            paddingHorizontal: 22,
            paddingVertical: 18,
            flexDirection: "row",
            alignItems: "center",
            gap: 16,
          }}
        >
          <Text
            accessibilityRole="header"
            style={{
              flex: 1,
              color: p.foreground,
              fontSize: 21,
              fontWeight: "700",
            }}
          >
            {t("Tap to place a pin")}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={close}
            hitSlop={10}
            style={{ minHeight: 44, justifyContent: "center" }}
          >
            <Text style={{ color: p.foreground, fontSize: 16 }}>
              {t("Cancel")}
            </Text>
          </Pressable>
        </View>
        <View
          style={{ flex: 1, overflow: "hidden", backgroundColor: p.surface }}
          onLayout={({ nativeEvent }) =>
            picker.measured(nativeEvent.layout.width, nativeEvent.layout.height)
          }
        >
          {picker.canMount && (
            <MapView
              key={picker.attempt}
              provider={PROVIDER_GOOGLE}
              userInterfaceStyle={dark ? "dark" : "light"}
              initialRegion={addisMapRegion}
              style={StyleSheet.absoluteFill}
              onMapLoaded={picker.mapLoaded}
              onPress={(event) => picker.place(event.nativeEvent.coordinate)}
              loadingEnabled
              loadingIndicatorColor={p.foreground}
              loadingBackgroundColor={p.surface}
            >
              {picker.pin && <Marker coordinate={picker.pin} />}
            </MapView>
          )}
          {!picker.loaded && !issue && (
            <View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                { alignItems: "center", justifyContent: "center" },
              ]}
            >
              <View
                style={{
                  padding: 20,
                  borderRadius: 20,
                  backgroundColor: p.background,
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <ActivityIndicator color={p.foreground} />
                <Text
                  accessibilityLiveRegion="polite"
                  style={{ color: p.muted }}
                >
                  {t("Loading map…")}
                </Text>
              </View>
            </View>
          )}
          {issue && (
            <View
              style={[
                StyleSheet.absoluteFill,
                {
                  padding: 28,
                  justifyContent: "center",
                  alignItems: "center",
                  backgroundColor: p.surface,
                },
              ]}
            >
              <View
                style={{
                  width: "100%",
                  maxWidth: 360,
                  padding: 24,
                  borderRadius: 24,
                  backgroundColor: p.background,
                  gap: 15,
                }}
              >
                <Text
                  accessibilityRole="header"
                  style={{
                    color: p.foreground,
                    fontSize: 21,
                    fontWeight: "700",
                  }}
                >
                  {t("Map unavailable")}
                </Text>
                <Text
                  accessibilityRole="alert"
                  style={{ color: p.muted, lineHeight: 23 }}
                >
                  {t(issue)}
                </Text>
                {!mapIssue && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={picker.retry}
                    style={{
                      minHeight: 48,
                      borderRadius: 15,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: p.primary,
                    }}
                  >
                    <Text style={{ color: p.onPrimary, fontWeight: "600" }}>
                      {t("Retry")}
                    </Text>
                  </Pressable>
                )}
                <Pressable
                  accessibilityRole="button"
                  onPress={close}
                  style={{
                    minHeight: 44,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ color: p.foreground, fontWeight: "600" }}>
                    {t("Back to search")}
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          disabled={!picker.canSelect}
          onPress={() => {
            if (picker.canSelect && picker.pin) select(picker.pin);
          }}
          style={{
            margin: 22,
            minHeight: 56,
            borderRadius: 18,
            alignItems: "center",
            justifyContent: "center",
            opacity: picker.canSelect ? 1 : 0.45,
            backgroundColor: p.primary,
          }}
        >
          <Text style={{ color: p.onPrimary, fontSize: 17, fontWeight: "700" }}>
            {t("Use this pin")}
          </Text>
        </Pressable>
      </SafeAreaView>
    </Modal>
  );
}
