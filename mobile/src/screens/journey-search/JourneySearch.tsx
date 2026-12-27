import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, BackHandler, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { JourneyResult } from "../../api/journeys";
import type { RootStack } from "../../navigation/route-types";
import { useStrings } from "../../i18n/strings";
import { useSession } from "../../session/session-provider";
import { usePalette } from "../../styles/theme";
import { fareLabel, JourneyItinerary } from "./components/journey-itinerary";
import { JourneyMap, mapAvailable, PinPicker } from "./components/journey-map";
import { LocationPicker } from "./components/location-picker";
import { SeasonalEffect, SponsorAds } from "./components/home-extras";
import { useJourneySearch } from "./hooks/use-journey-search";

export function JourneySearch({ navigation }: NativeStackScreenProps<RootStack, "JourneySearch">) {
  const { session } = useSession();
  const { copy, locale } = useStrings();
  const am = locale === "am";
  const palette = usePalette();
  const token = session?.token ?? "";
  const planner = useJourneySearch(token);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [editing, setEditing] = useState(false);
  const [pin, setPin] = useState<"origin" | "destination" | null>(null);
  const [selected, setSelected] = useState(0);
  const current = planner.result?.items[selected];
  const stage = !editing ? "home" : current ? "results" : "search";
  const canSearch = Boolean(planner.origin && planner.destination && !planner.busy);
  const noJourney: Record<NonNullable<JourneyResult["reason"]>, string> = {
    no_boarding_near_origin: copy.originEmpty, no_boarding_near_destination: copy.destinationEmpty,
    no_verified_connection: copy.noRoute, same_location: copy.same,
  };

  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [stage]);
  useFocusEffect(useCallback(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!editing) return false;
      setEditing(false);
      return true;
    });
    return () => listener.remove();
  }, [editing]));

  const editSearch = () => { planner.clearResult(); setEditing(true); };
  const link = (label: string, press: () => void) => <Pressable accessibilityRole="button" onPress={press}
    style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 9 }}>
    <Text style={{ color: palette.primary, fontWeight: "600" }}>{label}</Text>
  </Pressable>;

  return <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }}>
    <View style={{ borderBottomWidth: 1, borderColor: palette.border }}>
      <View style={{ paddingHorizontal: 18, minHeight: 58, flexDirection: "row", alignItems: "center",
        justifyContent: "space-between", gap: 12, width: "100%", maxWidth: 720, alignSelf: "center" }}>
        {editing ? link(am ? "‹ መነሻ" : "‹ Home", () => setEditing(false))
          : <Text style={{ fontWeight: "800", fontSize: 22, letterSpacing: -.7, color: palette.foreground }}>Travide</Text>}
        {link(copy.profile, () => navigation.navigate("Profile"))}
      </View>
    </View>
    <ScrollView ref={scroll} keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 16, paddingBottom: 30, gap: 16, width: "100%", maxWidth: 720, alignSelf: "center" }}>
      {stage === "home" && <>
        <View style={{ backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, padding: 18, gap: 12, borderRadius: 24 }}>
          <Pressable onPress={editSearch} accessibilityRole="button" style={{ flexDirection: "row", minHeight: 44, alignItems: "center", gap: 8 }}>
            <View style={{ backgroundColor: palette.location, borderRadius: 6, width: 10, height: 10 }} />
            <Text style={{ color: palette.muted, flexShrink: 1 }}>{planner.origin?.label ?? (am ? "መነሻ ይምረጡ" : "Choose a starting point")}</Text>
          </Pressable>
          <Text accessibilityRole="header" style={{ color: palette.foreground, fontWeight: "800", fontSize: 40, letterSpacing: -.8 }}>{copy.to}</Text>
          <Pressable accessibilityRole="button" onPress={editSearch}
            style={{ minHeight: 56, borderRadius: 13, padding: 13, backgroundColor: palette.background, borderColor: palette.border,
              borderWidth: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <Text style={{ flexShrink: 1, color: palette.foreground, fontWeight: "600", fontSize: 16 }}>{copy.choose}</Text>
            <Text accessibilityElementsHidden importantForAccessibility="no" style={{ fontSize: 23, color: palette.location }}>›</Text>
          </Pressable>
          <Text style={{ color: palette.muted }}>{am ? "ሚኒባስ ታክሲ · አውቶቡስ" : "Minibus taxi · Bus"}</Text>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5 }}>
          {link(copy.browse, () => navigation.navigate("Routes"))}
          {link(copy.subscribe, () => navigation.navigate("Subscription"))}
        </View>
        <SeasonalEffect />
        <SponsorAds />
      </>}

      {stage === "search" && <View style={{ gap: 17, padding: 16, borderWidth: 1, borderColor: palette.border, borderRadius: 18 }}>
        <Text accessibilityRole="header" style={{ color: palette.foreground, fontWeight: "800", fontSize: 30 }}>{copy.to}</Text>
        <LocationPicker token={token} label={copy.from} gps value={planner.origin}
          onChange={(value) => planner.change("origin", value)} onChoosePin={mapAvailable ? () => setPin("origin") : undefined} />
        <LocationPicker token={token} label={copy.destination} value={planner.destination}
          onChange={(value) => planner.change("destination", value)} onChoosePin={mapAvailable ? () => setPin("destination") : undefined} />
        {pin && <PinPicker close={() => setPin(null)} select={(coordinates) => {
          planner.change(pin, { label: am ? "የካርታ ምልክት" : "Map pin", endpoint: { coordinates } });
          setPin(null);
        }} />}
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: !canSearch }} disabled={!canSearch}
          onPress={() => { setSelected(0); void planner.search(); }}
          style={{ backgroundColor: palette.primary, minHeight: 51, padding: 13, alignItems: "center", justifyContent: "center",
            borderRadius: 12, opacity: canSearch ? 1 : .55 }}>
          {planner.busy ? <ActivityIndicator color={palette.onPrimary} accessibilityLabel={copy.searching} />
            : <Text style={{ color: palette.onPrimary, fontWeight: "700" }}>{copy.journey}</Text>}
        </Pressable>
        {planner.error ? <Text accessibilityRole="alert" style={{ color: palette.error }}>{planner.error}</Text> : null}
        {planner.result?.reason && <Text accessibilityLiveRegion="polite" style={{ color: palette.muted }}>{noJourney[planner.result.reason]}</Text>}
      </View>}

      {stage === "results" && current && <>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
          <View style={{ flexShrink: 1 }}>
            <Text style={{ color: palette.muted }}>{planner.origin?.label}</Text>
            <Text accessibilityRole="header" style={{ color: palette.foreground, fontWeight: "800", fontSize: 24 }}>{planner.destination?.label}</Text>
          </View>
          {link(am ? "ፍለጋ ቀይር" : "Edit search", editSearch)}
        </View>
        {mapAvailable && <View style={{ borderRadius: 20, overflow: "hidden", backgroundColor: palette.surface }}>
          <JourneyMap journey={current} />
        </View>}
        <View style={{ marginTop: mapAvailable ? -30 : 0, borderRadius: 20, borderWidth: 1, borderColor: palette.border,
          padding: 14, gap: 10, backgroundColor: palette.background }}>
          <View aria-hidden style={{ alignSelf: "center", width: 34, height: 4, borderRadius: 3, backgroundColor: palette.border }} />
          <Text accessibilityRole="header" style={{ color: palette.foreground, fontSize: 20, fontWeight: "700" }}>{am ? "የጉዞ አማራጮች" : "Journey options"}</Text>
          {planner.result?.items.map((route, index) => {
            const modes = [...new Set(route.legs.flatMap((leg) => leg.kind === "ride"
              ? [leg.transport_mode === "bus" ? (am ? "አውቶቡስ" : "Bus") : (am ? "ሚኒባስ ታክሲ" : "Minibus taxi")] : []))];
            return <Pressable key={index} accessibilityRole="button" accessibilityState={{ selected: index === selected }}
              onPress={() => setSelected(index)} style={{ padding: 12, minHeight: 56, flexDirection: "row", alignItems: "center",
                justifyContent: "space-between", gap: 6, borderWidth: 1, borderRadius: 12,
                backgroundColor: index === selected ? palette.accentSurface : palette.surface,
                borderColor: index === selected ? palette.primary : palette.border }}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ color: palette.foreground, fontWeight: "700" }}>{modes.join(" · ")}</Text>
                <Text style={{ color: palette.muted }}>{route.transfers === 0 ? copy.direct : route.transfers + " " + (am ? "ቅያሬ" : route.transfers === 1 ? "transfer" : "transfers")}</Text>
              </View>
              <Text style={{ color: palette.foreground, fontWeight: "800", flexShrink: 1, textAlign: "right" }}>{fareLabel(route.total_fare, copy.fareUnknown)}</Text>
            </Pressable>;
          })}
          <JourneyItinerary journey={current} onReview={(target, id, title) => navigation.navigate("Reviews", { target, id, title })} />
        </View>
      </>}
    </ScrollView>
  </SafeAreaView>;
}
