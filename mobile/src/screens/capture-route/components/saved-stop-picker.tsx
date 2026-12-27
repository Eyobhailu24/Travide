import { useStrings } from "../../../i18n/strings";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";

import {
  lookupBoardingLocations,
  type BoardingLocation,
} from "../../../api/journeys";
import { usePalette } from "../../../styles/theme";
import { Action, Field } from "./controls";

export function SavedStopPicker({
  token,
  terminalOnly,
  noRoadside,
  select,
}: {
  token: string;
  terminalOnly: boolean;
  noRoadside: boolean;
  select: (location: BoardingLocation) => void;
}) {
  const { t: tr, locale: uiLocale } = useStrings();

  const palette = usePalette();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{
    term: string;
    locations: BoardingLocation[];
    error?: string;
  }>();
  const term = query.trim();
  useEffect(() => {
    if (!open || term.length < 2) return;
    const abort = new AbortController();
    const timer = setTimeout(() => {
      void lookupBoardingLocations(token, term, abort.signal)
        .then((page) => {
          if (!abort.signal.aborted) setResult({ term, locations: page.items });
        })
        .catch((error) => {
          if (!abort.signal.aborted)
            setResult({ term, locations: [], error: error.message });
        });
    }, 275);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [token, term, open]);
  const locations =
    result?.term === term
      ? result.locations.filter((location) =>
          terminalOnly
            ? location.kind === "terminal"
            : !noRoadside || location.kind !== "roadside",
        )
      : [];
  return (
    <View style={{ gap: 7 }}>
      <Action onPress={() => setOpen(!open)}>
        {open ? tr("Close saved stops") : tr("Use a saved stop")}
      </Action>
      {open && (
        <>
          <Field
            label={tr("Find a saved boarding point")}
            value={query}
            maxLength={120}
            onChangeText={setQuery}
          />
          {locations.map((location) => (
            <Action
              key={location.id}
              onPress={() => {
                select(location);
                setOpen(false);
                setQuery("");
              }}
            >
              {location.landmark
                ? `${location.name} · ${location.landmark}`
                : location.name}
            </Action>
          ))}
          {term.length >= 2 && result?.term === term && !locations.length && (
            <Text style={{ color: palette.muted }}>
              {result.error || "No compatible published stops."}
            </Text>
          )}
        </>
      )}
    </View>
  );
}
