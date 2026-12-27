"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { request } from "@/api/client";
import type { BoardingLocation, Page, TransferLink } from "@/api/contracts";

type Details = { distance_m: number; duration_seconds: number | null; instructions: string };
type Write = { kind: "create"; from: string; to: string; details: Details } |
  { kind: "edit"; id: string; version: number; details: Details } |
  { kind: "archive"; id: string };

export function useTransferLinks(cursor: string | null) {
  const params = new URLSearchParams({ limit: "15", sort: "-updated_at" });
  if (cursor) params.set("cursor", cursor);
  return useQuery({ queryKey: ["transfer-links", cursor], placeholderData: keepPreviousData,
    queryFn: ({ signal }) => request<Page<TransferLink>>(`/api/staff/admin/transfer-links?${params}`, { signal }) });
}

export function useBoardingLocations(input: string) {
  const [term, setTerm] = useState("");
  const queryText = input.trim();
  useEffect(() => {
    const timer = setTimeout(() => setTerm(queryText), 250);
    return () => clearTimeout(timer);
  }, [queryText]);
  const params = new URLSearchParams({ q: term, limit: "8" });
  return useQuery({ queryKey: ["boarding-locations", term], enabled: term.length >= 2 && term === queryText,
    queryFn: ({ signal }) => request<Page<BoardingLocation>>(`/api/staff/boarding-locations?${params}`, { signal }) });
}

export function useWriteTransfer() {
  const query = useQueryClient();
  const base = "/api/staff/admin/transfer-links";
  return useMutation({
    mutationFn: async (operation: Write) => {
      if (operation.kind === "archive") {
        await request<void>(`${base}/${operation.id}`, { method: "DELETE" });
      } else if (operation.kind === "edit") {
        await request<TransferLink>(`${base}/${operation.id}`, {
          method: "PATCH", body: JSON.stringify({ ...operation.details, version: operation.version }),
        });
      } else {
        await request<TransferLink>(base, { method: "POST", body: JSON.stringify({ ...operation.details,
          from_location_id: operation.from, to_location_id: operation.to }) });
      }
    },
    onSuccess: () => void query.invalidateQueries({ queryKey: ["transfer-links"] }),
  });
}
