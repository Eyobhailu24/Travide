"use client";

import { useEffect, useState, type RefObject } from "react";
import { importLibrary, setOptions } from "@googlemaps/js-api-loader";
import { useQueries } from "@tanstack/react-query";
import { request } from "@/api/client";
import type { Coordinates, Journey, WalkLeg } from "../journey-types";

let configured = false;
const center = { lat: 9.031, lng: 38.74 };
const lightLines = ["#171717", "#276ef1", "#8252b7", "#087c74"];
const darkLines = ["#f5f5f5", "#5595ff", "#d2a8ff", "#69d6c8"];
const latLng = ({ latitude, longitude }: Coordinates) => ({ lat: latitude, lng: longitude });

function useWalkingGeometry(journey: Journey, enabled: boolean) {
  const legs = journey.legs.filter((leg): leg is WalkLeg => leg.kind === "walk" && leg.verification === "google");
  return useQueries({
    queries: legs.map(({ origin, destination }) => ({
      queryKey: ["ride-walking-geometry", origin, destination], enabled, staleTime: 60_000,
      queryFn: ({ signal }: { signal: AbortSignal }) => request<{ encoded_polyline: string | null }>("/api/ride/journeys/walking-directions", {
        signal, method: "POST", body: JSON.stringify({ origin, destination }),
      }),
    })),
    combine: (results) => results.flatMap((result) => result.data?.encoded_polyline ? [result.data.encoded_polyline] : []),
  });
}

export function useJourneyMap(container: RefObject<HTMLDivElement | null>, apiKey: string | undefined, journey: Journey, dark: boolean) {
  const [map, setMap] = useState<google.maps.Map>();
  const [failed, setFailed] = useState(false);
  const walking = useWalkingGeometry(journey, Boolean(map && apiKey));

  useEffect(() => {
    const element = container.current;
    if (!apiKey || !element) return;
    let active = true;
    if (!configured) { setOptions({ key: apiKey, v: "weekly", region: "ET" }); configured = true; }
    void importLibrary("maps").then(({ Map }) => {
      if (!active) return;
      setMap(new Map(element, {
        center, zoom: 12, colorScheme: dark ? google.maps.ColorScheme.DARK : google.maps.ColorScheme.LIGHT,
        mapTypeControl: false, streetViewControl: false, fullscreenControl: false, gestureHandling: "cooperative",
      }));
      setFailed(false);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [apiKey, container, dark]);

  useEffect(() => {
    if (!map) return;
    const bounds = new google.maps.LatLngBounds();
    const overlays: (google.maps.Polyline | google.maps.Circle)[] = [];
    const rideColors = dark ? darkLines : lightLines;
    let rideIndex = 0;
    let active = true;
    for (const leg of journey.legs) {
      if (leg.kind === "walk") {
        bounds.extend(latLng(leg.origin)); bounds.extend(latLng(leg.destination));
        continue;
      }
      const color = rideColors[rideIndex++ % rideColors.length];
      const path = leg.points.map(latLng);
      path.forEach((point) => bounds.extend(point));
      overlays.push(new google.maps.Polyline({ map, path, strokeColor: color, strokeWeight: 6, strokeOpacity: .95 }));
      for (const point of [leg.board, leg.exit]) {
        const pointCenter = latLng(point);
        bounds.extend(pointCenter);
        overlays.push(new google.maps.Circle({
          map, center: pointCenter, radius: 24, strokeColor: dark ? "#222222" : "#ffffff",
          strokeWeight: 2, fillColor: color, fillOpacity: 1, clickable: false,
        }));
      }
    }
    if (!bounds.isEmpty()) map.fitBounds(bounds, 42);
    if (walking.length) void importLibrary("geometry").then(({ encoding }) => {
      if (!active) return;
      for (const polyline of walking) overlays.push(new google.maps.Polyline({
        map, path: encoding.decodePath(polyline), strokeOpacity: 0,
        icons: [{ icon: { path: "M 0,-1 0,1", strokeOpacity: 1, strokeColor: dark ? "#dddddd" : "#545454", scale: 2 }, repeat: "11px" }],
      }));
    }).catch(() => undefined);
    return () => { active = false; overlays.forEach((overlay) => overlay.setMap(null)); };
  }, [dark, journey, map, walking]);
  return { ready: Boolean(map), failed };
}
