"use client";

import { useQuery } from "@tanstack/react-query";
import { request } from "@/api/client";

export type SeasonalEffect = "none" | "snow" | "leaves";
type SiteContent = {
  appearance: { palette: { light_primary: string; dark_primary: string }; effect: SeasonalEffect } | null;
};

export function useSiteContent() {
  return useQuery({
    queryKey: ["site-content"],
    queryFn: ({ signal }) => request<SiteContent>("/api/public/appearance", { signal }),
    refetchInterval: 60_000,
  });
}
