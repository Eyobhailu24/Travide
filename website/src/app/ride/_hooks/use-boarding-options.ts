"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { request } from "@/api/client";
import type { BoardingLocation, Page } from "@/api/contracts";
import type { Coordinates } from "../journey-types";

type Place = { id: string; label: string };

export function useBoardingOptions(input: string, session: string, language: "en" | "am", enabled: boolean) {
  const [term, setTerm] = useState("");
  const query = input.trim();
  useEffect(() => {
    const timer = setTimeout(() => setTerm(query), 250);
    return () => clearTimeout(timer);
  }, [query]);
  const ready = enabled && term.length > 1 && term === query;
  const stops = useQuery({
    queryKey: ["ride-stops", term, 4], enabled: ready,
    queryFn: ({ signal }) => request<Page<BoardingLocation>>("/api/ride/boarding-locations?" + new URLSearchParams({ q: term, limit: "4" }), { signal }),
  });
  const places = useQuery({
    queryKey: ["ride-places", term, session, language], enabled: ready && Boolean(session),
    queryFn: ({ signal }) => request<{ items: Place[] }>("/api/ride/places/autocomplete", {
      signal, method: "POST", body: JSON.stringify({ query: term, session_token: session, language }),
    }),
  });
  const resolve = useMutation({
    mutationFn: (place: Place) => request<Coordinates>("/api/ride/places/details?" + new URLSearchParams({ place_id: place.id, session_token: session })),
  });
  return { stops, places, resolve, ready };
}
