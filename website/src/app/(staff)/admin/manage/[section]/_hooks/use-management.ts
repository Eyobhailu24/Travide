"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { request } from "@/api/client";
import type { Page } from "@/api/contracts";
import { useRefreshSiteContent } from "@/app/_components/site-provider";

export type Row = Record<string, unknown>;
export type Operation = { path: string; method: string; body?: Record<string, unknown> };

export function useManagement(path: string, cursor: string | null, filter = "", enabled = true) {
  const client = useQueryClient();
  const refreshSiteContent = useRefreshSiteContent();
  const params = new URLSearchParams();
  if (cursor) params.set("cursor", cursor);
  if (filter) params.set(["/reports", "/subscriptions", "/terminal-revisions"].some((suffix) => path.endsWith(suffix)) ? "status" : "q", filter);
  const query = useQuery({ queryKey: ["management", path, cursor, filter], enabled, queryFn: () =>
    request<Page<Row>>(`/api/staff${path}${params.size ? `?${params}` : ""}`), placeholderData: keepPreviousData });
  const mutate = useMutation({ mutationFn: (operation: Operation) => request<Row | void>(`/api/staff${operation.path}`, {
    method: operation.method, body: operation.body ? JSON.stringify(operation.body) : undefined,
  }), onSuccess: (_, { path }) => {
    void client.invalidateQueries({ queryKey: ["management"] });
    if (path.startsWith("/admin/appearance") || path.startsWith("/admin/sponsor-ads")) {
      refreshSiteContent();
    }
  } });
  return { query, mutate };
}

export function useManagementResource(path: string, enabled: boolean) {
  return useQuery({ queryKey: ["management", path], queryFn: () => request<Row>(`/api/staff${path}`), enabled });
}

export function useSponsorUpload() {
  return useMutation({ mutationFn: async (file: File) => {
    if (file.size > 3_000_000) throw new Error("Select an image no larger than 3 MB.");
    const response = await fetch("/api/staff/admin/sponsor-photos", { method: "POST", headers: { "Content-Type": file.type }, body: file });
    const body = await response.json();
    if (!response.ok) throw new Error(body.detail ?? "Couldn't upload the sponsor image.");
    return body as { id: string };
  } });
}
