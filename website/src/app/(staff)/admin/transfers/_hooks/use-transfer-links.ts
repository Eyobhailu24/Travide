"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { request } from "@/api/client";
import type {
  BoardingLocation,
  TablePage,
  Page,
  TransferLink,
} from "@/api/contracts";

type Details = {
  distance_m: number;
  duration_seconds: number | null;
  instructions: string;
};
type Write =
  | {
      kind: "create";
      from: string;
      to: string;
      details: Details;
      requestKey: string;
    }
  | { kind: "edit"; id: string; version: number; details: Details }
  | { kind: "delete"; id: string; version: number };

export function useTransferLinks(filters: {
  page: number;
  page_size: number;
  sort: string;
  q: string;
  status: string;
  mode: string;
}) {
  const params = new URLSearchParams(
    Object.entries(filters)
      .map(([key, value]) => [key, String(value)])
      .filter(([, value]) => value !== ""),
  );
  return useQuery({
    queryKey: ["transfer-links", filters],
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      request<TablePage<TransferLink>>(
        `/api/staff/admin/tables/transfers?${params}`,
        { signal },
      ),
  });
}

export function useBoardingLocations(input: string) {
  const [term, setTerm] = useState("");
  const queryText = input.trim();
  useEffect(() => {
    const timer = setTimeout(() => setTerm(queryText), 250);
    return () => clearTimeout(timer);
  }, [queryText]);
  const params = new URLSearchParams({ q: term, limit: "8" });
  return useQuery({
    queryKey: ["boarding-locations", term],
    enabled: term.length >= 2 && term === queryText,
    queryFn: ({ signal }) =>
      request<Page<BoardingLocation>>(
        `/api/staff/boarding-locations?${params}`,
        { signal },
      ),
  });
}

export function useWriteTransfer() {
  const query = useQueryClient();
  const base = "/api/staff/admin/transfer-links";
  return useMutation({
    mutationFn: async (operation: Write) => {
      if (operation.kind === "delete") {
        await request<void>(
          `${base}/${operation.id}?version=${operation.version}`,
          { method: "DELETE" },
        );
      } else if (operation.kind === "edit") {
        await request<TransferLink>(`${base}/${operation.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            ...operation.details,
            version: operation.version,
          }),
        });
      } else {
        await request<TransferLink>(base, {
          method: "POST",
          headers: { "Idempotency-Key": operation.requestKey },
          body: JSON.stringify({
            ...operation.details,
            from_location_id: operation.from,
            to_location_id: operation.to,
          }),
        });
      }
    },
    onSuccess: async () => {
      await Promise.all(
        ["transfer-links", "management", "dashboard"].map((key) =>
          query.invalidateQueries({ queryKey: [key] }),
        ),
      );
    },
  });
}
