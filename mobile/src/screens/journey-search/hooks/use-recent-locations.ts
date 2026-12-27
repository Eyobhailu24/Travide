import { useCallback, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { useFocusEffect } from "@react-navigation/native";
import { useSession } from "../../../session/session-provider";
import type { ResolvedLocation } from "./use-journey-search";

function valid(value: unknown): value is ResolvedLocation {
  if (!value || typeof value !== "object") return false;
  const row = value as ResolvedLocation;
  if (typeof row.label !== "string" || !row.endpoint || typeof row.endpoint !== "object") return false;
  if ("location_id" in row.endpoint) return typeof row.endpoint.location_id === "string";
  const point = row.endpoint.coordinates;
  return Boolean(point && Number.isFinite(point.latitude) && Number.isFinite(point.longitude));
}

export function useRecentLocations() {
  const { session } = useSession();
  const key = "travide.recent." + (session?.account.id ?? "guest");
  const [locations, setLocations] = useState<ResolvedLocation[]>([]);
  useFocusEffect(useCallback(() => {
    let active = true;
    void SecureStore.getItemAsync(key).then((text) => {
      const parsed: unknown = text ? JSON.parse(text) : [];
      if (active) setLocations(Array.isArray(parsed) ? parsed.filter(valid).slice(0, 4) : []);
    }).catch(() => { if (active) setLocations([]); });
    return () => { active = false; };
  }, [key]));
  async function remember(location: ResolvedLocation) {
    const text = await SecureStore.getItemAsync(key);
    let previous: unknown = [];
    try { previous = text ? JSON.parse(text) : []; } catch {}
    const rows = Array.isArray(previous) ? previous.filter(valid) : [];
    const next = [location, ...rows.filter((row) => row.label !== location.label)].slice(0, 4);
    await SecureStore.setItemAsync(key, JSON.stringify(next));
    setLocations(next);
  }
  return { locations, remember };
}
