import { useEffect, useState } from "react";

import { request } from "../../../api/client";
import type { Coordinate } from "../../../api/contracts";
import type { Journey } from "../../../api/journeys";

function decodePolyline(value: string): Coordinate[] {
  let index = 0;
  let latitude = 0;
  let longitude = 0;
  const points: Coordinate[] = [];
  function delta() {
    let current = 0;
    let shift = 0;
    while (index < value.length && shift < 30) {
      const next = value.charCodeAt(index++) - 63;
      current |= (next & 31) << shift;
      if (next < 32) return (current & 1) ? ~(current >> 1) : current >> 1;
      shift += 5;
    }
    throw new Error("Invalid walking geometry.");
  }
  while (index < value.length && points.length < 5000) {
    latitude += delta(); longitude += delta();
    points.push({ latitude: latitude / 1e5, longitude: longitude / 1e5 });
  }
  return points;
}

export function useWalkingShapes(journey: Journey, token: string, enabled: boolean) {
  const [snapshot, setSnapshot] = useState<{ journey: Journey; lines: Coordinate[][] }>();
  useEffect(() => {
    if (!enabled || !token) return;
    const controller = new AbortController();
    const matches = journey.legs.flatMap((leg) => leg.kind === "walk" && leg.verification === "google" ? [leg] : []);
    if (!matches.length) return;
    void Promise.allSettled(matches.map(async (leg) => {
      const { encoded_polyline } = await request<{ encoded_polyline: string | null }>("/journeys/walking-directions", {
        token, method: "POST", body: { origin: leg.origin, destination: leg.destination }, signal: controller.signal,
      });
      return encoded_polyline ? decodePolyline(encoded_polyline) : [];
    })).then((results) => {
      if (!controller.signal.aborted) setSnapshot({ journey, lines: results.flatMap((item) => item.status === "fulfilled" ? [item.value] : []) });
    });
    return () => controller.abort();
  }, [journey, token, enabled]);
  return snapshot?.journey === journey ? snapshot.lines : [];
}
