"use client";

import { useQuery } from "@tanstack/react-query";
import { request } from "@/api/client";

export function usePublicPlan() {
  return useQuery({
    queryKey: ["public-plan"],
    queryFn: ({ signal }) => request<{ default_minor: number }>("/api/public/plan", { signal }),
  });
}
