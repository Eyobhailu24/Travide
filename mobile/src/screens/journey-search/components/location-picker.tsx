import * as Location from "expo-location";
import { randomUUID } from "expo-crypto";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";

import { usePalette } from "../../../styles/theme";
import { resolvePlace } from "../../../api/journeys";
import { useStrings } from "../../../i18n/strings";
import type { ResolvedLocation } from "../hooks/use-journey-search";
import { useLocationLookup } from "../hooks/use-location-lookup";

function parseCoordinate(value: string, bound: number) {
  const number = Number(value);
  return value.trim() &&
    /^-?\d+(\.\d+)?$/.test(value.trim()) &&
    Number.isFinite(number) &&
    Math.abs(number) <= bound
    ? number
    : null;
}

export function LocationPicker({
  label,
  value,
  onChange,
  token,
  gps,
  onChoosePin,
  autoFocus = false,
}: {
  label: string;
  value: ResolvedLocation | null;
  onChange: (location: ResolvedLocation | null) => void;
  token: string;
  gps?: boolean;
  onChoosePin?: () => void;
  autoFocus?: boolean;
}) {
  const { t: tr, locale: uiLocale } = useStrings();

  const palette = usePalette();
  const [input, setInput] = useState("");
  const [manual, setManual] = useState(false);
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [finding, setFinding] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef(0);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [sessionToken, setSessionToken] = useState(randomUUID);
  const { copy, locale } = useStrings();
  const am = locale === "am";
  const currentLabel = tr("Current location");
  const locationError = tr("Location unavailable. Choose a boarding point.");
  const lookup = useLocationLookup(
    token,
    input,
    !value && !manual,
    sessionToken,
    locale,
  );
  const field = {
    borderWidth: 0,
    borderColor: palette.border,
    borderRadius: 17,
    paddingHorizontal: 16,
    paddingVertical: 16,
    minHeight: 56,
    fontSize: 16,
    color: palette.foreground,
    backgroundColor: palette.surface,
  };
  useEffect(() => {
    if (!autoFocus || value || manual) return;
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [autoFocus, value, manual]);

  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  useEffect(() => {
    if (!gps || value || requestId.current !== 0) return;
    let active = true;
    void Location.getForegroundPermissionsAsync()
      .then(async ({ granted }) => {
        if (!active || !granted || requestId.current !== 0) return;
        const position =
          (await Location.getLastKnownPositionAsync({ maxAge: 60_000 })) ??
          (await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          }));
        if (active && requestId.current === 0)
          onChangeRef.current({
            label: currentLabel,
            endpoint: {
              coordinates: {
                latitude: position.coords.latitude,
                longitude: position.coords.longitude,
              },
            },
          });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [gps, value, currentLabel]);

  function choose(location: ResolvedLocation) {
    requestId.current++;
    setFinding(false);
    setInput("");
    setManual(false);
    setError("");
    onChange(location);
    setSessionToken(randomUUID());
  }

  async function currentLocation() {
    const id = ++requestId.current;
    setFinding(true);
    setError("");
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) throw new Error(locationError);
      const { coords } = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      if (id === requestId.current)
        choose({
          label: currentLabel,
          endpoint: {
            coordinates: {
              latitude: coords.latitude,
              longitude: coords.longitude,
            },
          },
        });
    } catch {
      if (id === requestId.current) setError(locationError);
    } finally {
      if (id === requestId.current) setFinding(false);
    }
  }

  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: palette.foreground, fontWeight: "700" }}>
        {tr(label)}
      </Text>
      {value ? (
        <View
          style={{
            ...field,
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
          }}
        >
          <Text
            numberOfLines={2}
            style={{ color: palette.foreground, flex: 1, fontWeight: "600" }}
          >
            {value.label}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              requestId.current++;
              onChange(null);
            }}
          >
            <Text style={{ color: palette.primary, fontWeight: "600" }}>
              {tr("Change")}
            </Text>
          </Pressable>
        </View>
      ) : (
        <>
          <TextInput
            ref={inputRef}
            style={field}
            value={input}
            maxLength={120}
            accessibilityLabel={`${label} search`}
            placeholder={copy.choose}
            placeholderTextColor={palette.muted}
            editable={!manual}
            onChangeText={(text) => {
              requestId.current++;
              setFinding(false);
              setInput(text);
              setError("");
            }}
          />
          <View style={{ flexDirection: "row", gap: 16, flexWrap: "wrap" }}>
            {gps && (
              <Pressable
                accessibilityRole="button"
                disabled={finding}
                onPress={() => void currentLocation()}
              >
                <Text style={{ color: palette.primary, fontWeight: "600" }}>
                  {finding ? copy.searching : currentLabel}
                </Text>
              </Pressable>
            )}
            {onChoosePin && (
              <Pressable accessibilityRole="button" onPress={onChoosePin}>
                <Text style={{ color: palette.primary, fontWeight: "600" }}>
                  {tr("Set map pin")}
                </Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                requestId.current++;
                setManual(!manual);
                setFinding(false);
                setError("");
              }}
            >
              <Text style={{ color: palette.primary, fontWeight: "600" }}>
                {manual ? tr("Search stops") : tr("Enter coordinates")}
              </Text>
            </Pressable>
          </View>
          {manual && (
            <>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TextInput
                  style={[field, { flex: 1 }]}
                  accessibilityLabel={`${label} latitude`}
                  value={latitude}
                  onChangeText={setLatitude}
                  placeholder={tr("Latitude")}
                  placeholderTextColor={palette.muted}
                  autoCorrect={false}
                />
                <TextInput
                  style={[field, { flex: 1 }]}
                  accessibilityLabel={`${label} longitude`}
                  value={longitude}
                  onChangeText={setLongitude}
                  placeholder={tr("Longitude")}
                  placeholderTextColor={palette.muted}
                  autoCorrect={false}
                />
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  const lat = parseCoordinate(latitude, 90);
                  const lon = parseCoordinate(longitude, 180);
                  if (lat === null || lon === null) {
                    setError("Enter valid latitude and longitude.");
                    return;
                  }
                  choose({
                    label: `${lat.toFixed(5)}, ${lon.toFixed(5)}`,
                    endpoint: {
                      coordinates: { latitude: lat, longitude: lon },
                    },
                  });
                }}
              >
                <Text style={{ color: palette.primary, fontWeight: "600" }}>
                  {tr("Use coordinates")}
                </Text>
              </Pressable>
            </>
          )}
          {lookup.loading && (
            <ActivityIndicator
              accessibilityLabel={tr("Looking up stops")}
              color={palette.primary}
            />
          )}
          {lookup.items.map((item) => (
            <Pressable
              accessibilityRole="button"
              key={item.id}
              style={field}
              onPress={() =>
                choose({ label: item.name, endpoint: { location_id: item.id } })
              }
            >
              <Text style={{ color: palette.foreground, fontWeight: "600" }}>
                {item.name}
              </Text>
              <Text style={{ color: palette.muted }}>
                {tr(
                  {
                    terminal: "Terminal",
                    designated_stop: "Designated stop",
                    roadside: "Roadside pickup",
                  }[item.kind],
                )}
                {item.landmark ? ` · ${item.landmark}` : ""}
              </Text>
            </Pressable>
          ))}
          {lookup.places.map((item) => (
            <Pressable
              accessibilityRole="button"
              key={item.id}
              style={field}
              onPress={() => {
                const id = ++requestId.current;
                void resolvePlace(token, item.id, sessionToken)
                  .then((coordinates) => {
                    if (id === requestId.current)
                      choose({ label: item.label, endpoint: { coordinates } });
                  })
                  .catch((failure) => {
                    if (id === requestId.current) setError(failure.message);
                  });
              }}
            >
              <Text style={{ color: palette.foreground }}>{item.label}</Text>
            </Pressable>
          ))}
          {!!lookup.places.length && (
            <Text style={{ color: palette.muted, fontSize: 12 }}>
              {tr("Google Maps")}
            </Text>
          )}
          {lookup.done &&
            !lookup.error &&
            !lookup.items.length &&
            !lookup.places.length && (
              <Text style={{ color: palette.muted }}>
                {tr("No matching locations.")}
              </Text>
            )}
          {(error || lookup.error) && (
            <Text accessibilityRole="alert" style={{ color: palette.error }}>
              {error || lookup.error}
            </Text>
          )}
        </>
      )}
    </View>
  );
}
