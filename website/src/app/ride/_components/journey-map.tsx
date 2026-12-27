"use client";

import { useRef } from "react";
import { MapPinned, Route } from "lucide-react";
import { useThemeMode } from "@/styles/theme";
import { useJourneyMap } from "../_hooks/use-journey-map";
import type { Journey, RideLeg } from "../journey-types";
import { Button } from "./ui/button";

export function JourneyMap({ journey, browserKey, am }: { journey: Journey; browserKey?: string; am: boolean }) {
  const element = useRef<HTMLDivElement>(null);
  const { dark } = useThemeMode();
  const { ready, failed } = useJourneyMap(element, browserKey, journey, dark);
  const firstRide = journey.legs.find((leg): leg is RideLeg => leg.kind === "ride");
  const point = firstRide?.board;
  const fallback = !browserKey || failed;
  const label = am ? "የጉዞ ካርታ" : "Journey map";
  return <section aria-label={label} className="relative min-h-56 overflow-hidden rounded-[1.35rem] border border-border bg-card lg:min-h-[27rem]">
    <div ref={element} className="absolute inset-0" />
    {(fallback || !ready) && <div className="relative z-0 grid min-h-56 place-content-center justify-items-center gap-3 p-5 text-center lg:min-h-[27rem]">
      <span className="grid size-12 place-items-center rounded-2xl bg-accent text-[var(--location)]"><Route size={24} /></span>
      <p className="text-sm font-medium" role="status">{fallback ? (am ? "ካርታው አልተገኘም" : "Map unavailable") : (am ? "ካርታው በመጫን ላይ…" : "Loading map…")}</p>
      {fallback && point && <Button asChild size="sm" variant="outline">
        <a target="_blank" rel="noreferrer" href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(point.latitude + "," + point.longitude)}>
          <MapPinned />{am ? "መሳፈሪያውን በGoogle Maps ይክፈቱ" : "Open boarding point in Google Maps"}
        </a>
      </Button>}
    </div>}
  </section>;
}
