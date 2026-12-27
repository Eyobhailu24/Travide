"use client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { request } from "@/api/client";
import type { TablePage, Revision } from "@/api/contracts";
export type SubmissionFilters = {
  status: string;
  mode: string;
  sort: string;
  q: string;
  page: number;
  page_size: number;
};
export function useSubmissions(filters: SubmissionFilters) {
  const params = new URLSearchParams(
    Object.entries(filters)
      .map(([key, value]) => [key, String(value)])
      .filter(([, value]) => value !== ""),
  );
  return useQuery({
    queryKey: ["submissions", filters],
    queryFn: ({ signal }) =>
      request<TablePage<Revision>>(
        `/api/staff/admin/tables/submissions?${params}`,
        { signal },
      ),
    placeholderData: keepPreviousData,
  });
}
