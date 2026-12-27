import { useCallback, useEffect, useState } from "react";
import { request } from "../../../api/client";
import { useSession } from "../../../session/session-provider";
import type { RoutePoint, ServiceWindow } from "../../../api/contracts";
export type RouteDetail = {
  route_id: string;
  terminal_name: string;
  destination_name: string;
  transport_mode: string;
  fare_min_minor: number | null;
  fare_max_minor: number | null;
  notes: string;
  points: RoutePoint[];
  service_windows: ServiceWindow[];
};
export function useRouteDetails(id: string) {
  const token = useSession().session?.token ?? "";
  const [item, setItem] = useState<RouteDetail>();
  const [error, setError] = useState("");
  const load = useCallback(
    async (signal?: AbortSignal) => {
      setError("");
      try {
        const data = await request<RouteDetail>(`/routes/${id}`, {
          token,
          signal,
        });
        if (!signal?.aborted) setItem(data);
      } catch (failure) {
        if (!signal?.aborted)
          setError(failure instanceof Error ? failure.message : "Try again.");
      }
    },
    [id, token],
  );
  useEffect(() => {
    setItem(undefined);
    const cancel = new AbortController();
    void load(cancel.signal);
    return () => cancel.abort();
  }, [load]);
  return { item, error, retry: () => load() };
}
