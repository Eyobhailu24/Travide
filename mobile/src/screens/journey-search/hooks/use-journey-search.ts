import { useEffect, useRef, useState } from "react";

import { searchJourneys, type JourneyEndpoint, type JourneyResult } from "../../../api/journeys";
import { ApiError } from "../../../api/client";
import { useSession } from "../../../session/session-provider";

export type ResolvedLocation = { label: string; endpoint: JourneyEndpoint };

export function useJourneySearch(token: string) {
  const { refresh } = useSession();
  const [origin, setOrigin] = useState<ResolvedLocation | null>(null);
  const [destination, setDestination] = useState<ResolvedLocation | null>(null);
  const [result, setResult] = useState<JourneyResult>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController>(null);

  useEffect(() => () => pending.current?.abort(), []);

  function clearResult() {
    pending.current?.abort();
    pending.current = null;
    setBusy(false);
    setResult(undefined);
    setError("");
  }

  function change(side: "origin" | "destination", location: ResolvedLocation | null) {
    clearResult();
    if (side === "origin") setOrigin(location);
    else setDestination(location);
  }

  async function search() {
    if (!origin || !destination || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    setResult(undefined);
    try {
      const response = await searchJourneys(token, origin.endpoint, destination.endpoint, controller.signal);
      if (!controller.signal.aborted) setResult(response);
    } catch (failure) {
      if (!controller.signal.aborted) {
        if (failure instanceof ApiError && ["subscription_required", "verification_required"].includes(failure.code ?? "")) void refresh().catch(() => undefined);
        setError(failure instanceof Error ? failure.message : "Couldn't look up journeys.");
      }
    } finally {
      if (!controller.signal.aborted) { pending.current = null; setBusy(false); }
    }
  }
  return { origin, destination, change, search, busy, result, error, clearResult };
}
