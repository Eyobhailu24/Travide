"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError, request } from "@/api/client";
import type { Endpoint, JourneyResult } from "../journey-types";

export function useRiderJourney() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (endpoints: { origin: Endpoint; destination: Endpoint }) => request<JourneyResult>("/api/ride/journeys/search", {
      method: "POST", body: JSON.stringify(endpoints),
    }),
    onError: (error) => {
      if (error instanceof ApiError && error.status === 403) void client.invalidateQueries({ queryKey: ["rider-access"] });
    },
  });
}
