"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { request } from "@/api/client";
import type { Revision } from "@/api/contracts";

type Review =
  | { action: "approve"; version: number }
  | { action: "request-changes" | "reject"; version: number; note: string };

export function useRevision(id: string) {
  return useQuery({
    queryKey: ["submission", id],
    queryFn: ({ signal }) =>
      request<Revision>(`/api/staff/route-revisions/${id}`, { signal }),
  });
}

export function usePublishedBaseline(id: string, enabled: boolean) {
  return useQuery({
    queryKey: ["submission-baseline", id],
    enabled,
    queryFn: ({ signal }) =>
      request<Pick<
        Revision,
        | "id"
        | "terminal_name"
        | "destination_name"
        | "transport_mode"
        | "subcity"
        | "points"
        | "notes"
        | "photo_id"
        | "fare_min_minor"
        | "fare_max_minor"
        | "segment_fares"
        | "service_windows"
      > | null>(`/api/staff/admin/route-revisions/${id}/published-baseline`, {
        signal,
      }),
  });
}

export function useReview(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ action, ...body }: Review) =>
      request<Revision>(`/api/staff/admin/route-revisions/${id}/${action}`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: (revision) => {
      client.setQueryData(["submission", id], revision);
      void client.invalidateQueries({ queryKey: ["submissions"] });
      void client.invalidateQueries({ queryKey: ["dashboard"] });
      void client.invalidateQueries({ queryKey: ["management"] });
      void client.invalidateQueries({ queryKey: ["submission-baseline", id] });
    },
    onError: () =>
      void client.invalidateQueries({ queryKey: ["submission", id] }),
  });
}

export function useDeleteRoute() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      routeId,
      revisionId,
      version,
    }: {
      routeId: string;
      revisionId: string;
      version: number;
    }) =>
      request<void>(
        `/api/staff/admin/routes/${routeId}?revision_id=${revisionId}&version=${version}`,
        { method: "DELETE" },
      ),
    onSuccess: async () => {
      await Promise.all(
        ["submissions", "management", "dashboard"].map((key) =>
          client.invalidateQueries({ queryKey: [key] }),
        ),
      );
    },
  });
}
