"use client";

import { useQuery } from "@tanstack/react-query";
import { request } from "@/api/client";

export function usePublicPlan() {
  return useQuery({
    queryKey: ["ride-plan"],
    queryFn: ({ signal }) => request<{ default_minor: number; web_enabled: boolean }>("/api/ride/billing/plan", { signal }),
  });
}
