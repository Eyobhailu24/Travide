"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { request } from "@/api/client";
import type { Page, Revision } from "@/api/contracts";

export type SubmissionFilters = { status: string; mode: string; sort: string; q: string; cursor: string | null };

export function useSubmissions(filters: SubmissionFilters) {
  const params = new URLSearchParams({ status: filters.status, sort: filters.sort });
  if (filters.mode) params.set("mode", filters.mode);
  if (filters.q) params.set("q", filters.q);
  if (filters.cursor) params.set("cursor", filters.cursor);
  return useQuery({
    queryKey: ["submissions", filters],
    queryFn: ({ signal }) => request<Page<Revision>>(`/api/staff/admin/route-revisions?${params}`, { signal }),
    placeholderData: keepPreviousData,
  });
}
