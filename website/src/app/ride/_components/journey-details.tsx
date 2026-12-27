"use client";

import { useState } from "react";
import { BusFront, Footprints, MapPin, Bus } from "lucide-react";
import type { BoardingLocation } from "@/api/contracts";
import { formatFare, type Journey, type ReviewTarget, type RideLeg, type WalkLeg } from "../journey-types";
import { Button } from "./ui/button";

const hours = {
  within_reported_hours: ["Within reported hours", "በተመዘገበው የሥራ ሰዓት ውስጥ"],
  outside_reported_hours: ["Outside reported hours at search time", "ከተመዘገበው የሥራ ሰዓት ውጭ"],
  hours_unknown: ["Hours unknown", "የሥራ ሰዓት አልታወቀም"],
};
const days: Record<string, string> = { mon: "ሰኞ", tue: "ማክሰኞ", wed: "ረቡዕ", thu: "ሐሙስ", fri: "ዓርብ", sat: "ቅዳሜ", sun: "እሁድ" };

export function modeName(mode: RideLeg["transport_mode"], am: boolean) {
  return mode === "bus" ? (am ? "አውቶቡስ" : "Bus") : (am ? "ሚኒባስ ታክሲ" : "Minibus taxi");
}

function stopDetails(stop: BoardingLocation, am: boolean) {
  const place = { terminal: ["Terminal", "መናኸሪያ"], designated_stop: ["Designated stop", "ፌርማታ"], roadside: ["Roadside pickup", "የመንገድ ዳር መሳፈሪያ"] }[stop.kind][am ? 1 : 0];
  const side = stop.road_side && (am ? (stop.road_side === "left" ? "በግራ በኩል" : "በቀኝ በኩል") : stop.road_side + " side in this direction");
  return [place, side, stop.landmark].filter(Boolean).join(" · ");
}

function TerminalPhoto({ stop, am }: { stop: BoardingLocation; am: boolean }) {
  const [unavailable, setUnavailable] = useState(false);
  if (unavailable) return null;
  return <img className="max-h-44 w-full rounded-xl object-cover" loading="lazy" decoding="async"
    src={"/api/ride/boarding-locations/" + stop.id + "/photo"} alt={(am ? "መናኸሪያ፦ " : "Terminal: ") + stop.name}
    onError={() => setUnavailable(true)} />;
}

function RideDetails({ leg, am, review }: { leg: RideLeg; am: boolean; review: (target: ReviewTarget) => void }) {
  return <div className="grid gap-3 text-sm">
    <div className="grid gap-1"><p className="font-semibold">{modeName(leg.transport_mode, am)} {am ? "ወደ" : "toward"} {leg.route_destination}</p>
      <p className="text-muted-foreground">{formatFare(leg.fare, am ? "ታሪፍ አልታወቀም" : "Fare unknown")} · {hours[leg.reported_availability][am ? 1 : 0]}</p></div>
    <div className="rounded-xl border bg-background px-3 py-2.5">
      <p className="flex gap-2 font-medium"><MapPin size={15} className="mt-0.5 shrink-0 text-[var(--location)]" />{am ? "መሳፈሪያ" : "Board at"} {leg.board.name}</p>
      <p className="ms-6 text-muted-foreground">{stopDetails(leg.board, am)}</p>
      {leg.transport_mode === "minibus" && <p className="ms-6 text-muted-foreground">{am ? "ቦታ ካለ ይሳፈሩ።" : "Board if there’s space."}</p>}
    </div>
    <div><p className="font-medium">{am ? "መውረጃ" : "Get off at"} {leg.exit.name}</p>
      <p className="text-muted-foreground">{stopDetails(leg.exit, am)}</p></div>
    {leg.service_windows.map((window, index) => <p key={index} className="text-muted-foreground">
      {window.days.map((day) => am ? days[day] ?? day : day).join(", ")} · {window.opens.slice(0, 5)}–{window.closes.slice(0, 5)} {am ? "የአዲስ አበባ ሰዓት" : "Addis time"}
    </p>)}
    {leg.board.kind === "terminal" && <TerminalPhoto key={leg.board.id} stop={leg.board} am={am} />}
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" onClick={() => review({ target: "route", id: leg.route_id })}>{am ? "የመስመር አስተያየቶች" : "Route reviews"}</Button>
      {leg.board.kind === "terminal" && <Button size="sm" variant="outline" onClick={() => review({ target: "terminal", id: leg.board.id })}>{am ? "የመናኸሪያ አስተያየቶች" : "Terminal reviews"}</Button>}
    </div>
  </div>;
}

function WalkDetails({ leg, am }: { leg: WalkLeg; am: boolean }) {
  const title = am ? { access: "ወደ መሳፈሪያው በእግር", egress: "ወደ መድረሻው በእግር", transfer: "ወደ ቀጣዩ መሳፈሪያ በእግር" }[leg.purpose]
    : { access: "Walk to boarding point", egress: "Walk to destination", transfer: "Walk to the next boarding point" }[leg.purpose];
  const metrics = [
    leg.distance_m === null ? null : leg.distance_m + (am ? " ሜ" : " m"),
    leg.duration_seconds === null ? null : Math.max(1, Math.round(leg.duration_seconds / 60)) + (am ? " ደቂቃ" : " min"),
  ].filter(Boolean).join(" · ");
  const directions = new URLSearchParams({ api: "1", origin: leg.origin.latitude + "," + leg.origin.longitude,
    destination: leg.destination.latitude + "," + leg.destination.longitude, travelmode: "walking" });
  return <div className="grid gap-1 text-sm">
    <p className="font-semibold">{title}</p>
    {metrics && <p className="text-muted-foreground">{metrics}</p>}
    {leg.instructions && <p>{leg.instructions}</p>}
    {leg.verification !== "field_verified" && <Button asChild variant="link" className="h-auto w-fit p-0">
      <a target="_blank" rel="noreferrer" href={"https://www.google.com/maps/dir/?" + directions}>{am ? "በGoogle Maps ይክፈቱ" : "Open walking directions in Google Maps"}</a>
    </Button>}
  </div>;
}

export function JourneyDetails({ journey, am, review }: { journey: Journey; am: boolean; review: (target: ReviewTarget) => void }) {
  return <ol className="divide-y divide-border">
    {journey.legs.map((leg, index) => {
      const Icon = leg.kind === "walk" ? Footprints : leg.transport_mode === "bus" ? BusFront : Bus;
      return <li key={index} className="grid grid-cols-[2.25rem_minmax(0,1fr)] items-start gap-3 py-4">
        <span className="grid size-9 place-items-center rounded-xl bg-accent text-[var(--location)]"><Icon size={18} aria-hidden="true" /></span>
        {leg.kind === "ride" ? <RideDetails leg={leg} am={am} review={review} /> : <WalkDetails leg={leg} am={am} />}
      </li>;
    })}
  </ol>;
}
