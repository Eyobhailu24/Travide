import { useEffect, useState } from "react";

import {
  lookupBoardingLocations,
  lookupPlaces,
  type BoardingLocation,
} from "../../../api/journeys";

export function useLocationLookup(
  token: string,
  query: string,
  enabled: boolean,
  sessionToken: string,
  locale: "en" | "am" | "om",
) {
  const [response, setResponse] = useState<{
    query: string;
    items: BoardingLocation[];
    places?: { id: string; label: string }[];
    error?: string;
  }>();
  const term = query.trim();
  useEffect(() => {
    if (!enabled || term.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void Promise.allSettled([
        lookupBoardingLocations(token, term, controller.signal),
        lookupPlaces(token, term, sessionToken, locale, controller.signal),
      ]).then(([local, google]) => {
        if (controller.signal.aborted) return;
        setResponse({
          query: term,
          items: local.status === "fulfilled" ? local.value.items : [],
          places: google.status === "fulfilled" ? google.value.items : [],
          error:
            local.status === "rejected" && google.status === "rejected"
              ? "Couldn't search for this location."
              : undefined,
        });
      });
    }, 275);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [token, term, enabled, sessionToken, locale]);
  const active = enabled && term.length >= 2;
  return {
    items: active && response?.query === term ? response.items : [],
    places: active && response?.query === term ? (response.places ?? []) : [],
    loading: active && response?.query !== term,
    done: active && response?.query === term,
    error: active && response?.query === term ? response.error : undefined,
  };
}
