"use client";

import { useQuery } from "@tanstack/react-query";
import { request } from "@/api/client";
import type { Page } from "@/api/contracts";

type PublishedRoute = {
  route_id: string; terminal_name: string; destination_name: string; subcity: string; transport_mode: "bus" | "minibus";
  fare_min_minor: number | null; fare_max_minor: number | null;
};

export function usePublishedRoutes(q: string, cursor: string | null) {
  const params = new URLSearchParams({ q, limit: "20", sort: "-updated_at" });
  if (cursor) params.set("cursor", cursor);
  return useQuery({ queryKey: ["ride-published-routes", q, cursor], queryFn: ({ signal }) =>
    request<Page<PublishedRoute>>("/api/ride/routes?" + params, { signal }) });
}
