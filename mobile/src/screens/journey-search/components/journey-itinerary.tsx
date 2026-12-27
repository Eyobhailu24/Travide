import { useState } from "react";
import { Image, Linking, Pressable, Text, View } from "react-native";

import type { BoardingLocation, FareEstimate, Journey, RideLeg, WalkLeg } from "../../../api/journeys";
import { useStrings } from "../../../i18n/strings";
import { publicAssetUrl } from "../../../api/client";
import { useSession } from "../../../session/session-provider";
import { usePalette } from "../../../styles/theme";

export function fareLabel(fare: FareEstimate | null, empty = "Fare unknown") {
  if (!fare) return empty;
  const low = (fare.min_minor / 100).toLocaleString("en-ET", { maximumFractionDigits: 2 });
  const high = (fare.max_minor / 100).toLocaleString("en-ET", { maximumFractionDigits: 2 });
  return `${low}${low === high ? "" : `–${high}`} ETB`;
}

const hours = {
  within_reported_hours: "Within reported hours",
  outside_reported_hours: "Outside reported hours at search time",
  hours_unknown: "Hours unknown",
};
const hoursAm: typeof hours = {
  within_reported_hours: "በተመዘገበው የሥራ ሰዓት ውስጥ",
  outside_reported_hours: "ከተመዘገበው የሥራ ሰዓት ውጭ",
  hours_unknown: "የሥራ ሰዓት አልታወቀም",
};
const daysAm: Record<string, string> = { mon: "ሰኞ", tue: "ማክሰኞ", wed: "ረቡዕ", thu: "ሐሙስ", fri: "ዓርብ", sat: "ቅዳሜ", sun: "እሁድ" };

function pointNote(point: BoardingLocation, am: boolean) {
  const side = point.road_side && (am ? point.road_side === "left" ? "በግራ በኩል" : "በቀኝ በኩል" : `${point.road_side} side in this direction`);
  const kind = { terminal: ["Terminal", "መናኸሪያ"], designated_stop: ["Designated stop", "ፌርማታ"], roadside: ["Roadside pickup", "የመንገድ ዳር መሳፈሪያ"] }[point.kind];
  return [kind[am ? 1 : 0], side, point.landmark].filter(Boolean).join(" · ");
}

function TerminalPhoto({ stop, am }: { stop: BoardingLocation; am: boolean }) {
  const { session } = useSession();
  const [failed, setFailed] = useState(false);
  if (!session || failed) return null;
  return <Image style={{ height: 132, width: "100%", borderRadius: 10, marginTop: 5 }} resizeMode="cover"
    accessibilityLabel={(am ? "መናኸሪያ፦ " : "Terminal: ") + stop.name} onError={() => setFailed(true)}
    source={{ uri: publicAssetUrl("/api/v1/boarding-locations/" + stop.id + "/photo"), headers: { Authorization: "Bearer " + session.token }, cache: "reload" }} />;
}

function Ride({ leg }: { leg: RideLeg }) {
  const palette = usePalette();
  const am = useStrings().locale === "am";
  const boardNote = pointNote(leg.board, am);
  const exitNote = pointNote(leg.exit, am);
  const mode = leg.transport_mode === "bus" ? (am ? "አውቶቡስ" : "Bus") : (am ? "ሚኒባስ" : "Minibus");
  return <View style={{ gap: 5 }}>
    <Text style={{ fontWeight: "700", color: palette.foreground }}>{mode} {am ? "ወደ" : "toward"} {leg.route_destination}</Text>
    <View style={{ gap: 4, padding: 10, borderRadius: 11, backgroundColor: palette.background, borderColor: palette.border, borderWidth: 1 }}>
      <Text style={{ color: palette.foreground, fontWeight: "600" }}>{am ? "መሳፈሪያ" : "Board at"} · {leg.board.name}</Text>
      <Text style={{ color: palette.muted }}>{boardNote}</Text>
      {leg.transport_mode === "minibus" && <Text style={{ color: palette.muted }}>{am ? "ቦታ ካለ ይሳፈሩ።" : "Board if there’s space."}</Text>}
    </View>
    <Text style={{ color: palette.foreground }}>{am ? "መውረጃ" : "Get off at"} · {leg.exit.name}</Text>
    {exitNote ? <Text style={{ color: palette.muted }}>{exitNote}</Text> : null}
    <Text style={{ color: palette.muted }}>{fareLabel(leg.fare, am ? "ታሪፍ አልታወቀም" : "Fare unknown")} · {(am ? hoursAm : hours)[leg.reported_availability]}</Text>
    {leg.service_windows.map((window, index) => <Text key={index} style={{ color: palette.muted }}>
      {window.days.map((day) => am ? daysAm[day] ?? day : day).join(", ")} · {window.opens.slice(0, 5)}–{window.closes.slice(0, 5)} {am ? "የአዲስ አበባ ሰዓት" : "Addis time"}</Text>)}
    {leg.board.kind === "terminal" && <TerminalPhoto key={leg.board.id} stop={leg.board} am={am} />}
  </View>;
}

function Walk({ leg }: { leg: WalkLeg }) {
  const palette = usePalette();
  const am = useStrings().locale === "am";
  const title = am ? { access: "ወደ መሳፈሪያው በእግር", egress: "ወደ መድረሻው በእግር", transfer: "ወደ ቀጣዩ መሳፈሪያ በእግር" }[leg.purpose]
    : { access: "Walk to boarding point", egress: "Walk to destination", transfer: "Walk to the next boarding point" }[leg.purpose];
  const description = [leg.distance_m !== null && `${leg.distance_m} ${am ? "ሜ" : "m"}`,
    leg.duration_seconds !== null && `${am ? "ወደ" : "about"} ${Math.max(1, Math.round(leg.duration_seconds / 60))} ${am ? "ደቂቃ" : "min"}`].filter(Boolean).join(" · ");
  const maps = `https://www.google.com/maps/dir/?api=1&origin=${leg.origin.latitude},${leg.origin.longitude}&destination=${leg.destination.latitude},${leg.destination.longitude}&travelmode=walking`;
  return <View style={{ gap: 4 }}>
    <Text style={{ color: palette.foreground, fontWeight: "600" }}>{title}</Text>
    <Text style={{ color: palette.muted }}>{description || (am ? "የእግር መንገድ መረጃ አልተገኘም" : "Walking directions unavailable in Travide")}</Text>
    {leg.instructions ? <Text style={{ color: palette.muted }}>{leg.instructions}</Text> : null}
    {leg.verification !== "field_verified" && <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(maps).catch(() => undefined)}>
      <Text style={{ color: palette.primary, fontWeight: "600" }}>{am ? "በGoogle Maps ይክፈቱ" : "Open walking directions in Google Maps"}</Text>
    </Pressable>}
  </View>;
}

export function JourneyItinerary({ journey, onReview }: { journey: Journey; onReview: (target: "route" | "terminal", id: string, title: string) => void }) {
  const palette = usePalette();
  const am = useStrings().locale === "am";
  return <View style={{ borderWidth: 1, borderRadius: 12, overflow: "hidden", borderColor: palette.border, backgroundColor: palette.surface }}>
    {journey.legs.map((leg, index) => <View key={index}
      style={{ padding: 14, borderTopWidth: index ? 1 : 0, borderColor: palette.border }}>
      {leg.kind === "ride" ? <><Ride leg={leg} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 8 }}>
          <Pressable accessibilityRole="button" onPress={() => onReview("route", leg.route_id, leg.route_destination)}>
            <Text style={{ color: palette.primary }}>{am ? "የመስመር አስተያየቶች" : "Route reviews"}</Text></Pressable>
          {leg.board.kind === "terminal" && <Pressable accessibilityRole="button" onPress={() => onReview("terminal", leg.board.id, leg.board.name)}>
            <Text style={{ color: palette.primary }}>{am ? "የመናኸሪያ አስተያየቶች" : "Terminal reviews"}</Text></Pressable>}
        </View>
      </> : <Walk leg={leg} />}
    </View>)}
  </View>;
}
