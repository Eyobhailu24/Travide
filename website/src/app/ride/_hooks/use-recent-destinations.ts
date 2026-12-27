"use client";

import { useEffect, useState } from "react";
import type { Selection } from "../journey-types";

export function useRecentDestinations(account: string) {
  const key = "travide.destinations." + account;
  const [items, setItems] = useState<Selection[]>([]);
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
      setItems(Array.isArray(saved) ? saved.filter((item) => item && typeof item.label === "string" && item.point &&
        (typeof item.point.location_id === "string" || (Number.isFinite(item.point.coordinates?.latitude) && Number.isFinite(item.point.coordinates?.longitude)))).slice(0, 4) : []);
    } catch { setItems([]); }
  }, [key]);
  function remember(selection: Selection) {
    const next = [selection, ...items.filter((item) => item.label !== selection.label)].slice(0, 4);
    setItems(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
  }
  return { items, remember };
}
