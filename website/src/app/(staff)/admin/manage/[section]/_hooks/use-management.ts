"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { ApiError, request } from "@/api/client";
import type { TablePage, Page } from "@/api/contracts";
import { useRefreshSiteContent } from "@/app/_components/site-provider";

export type Row = Record<string, unknown>;
export type Operation = {
  path: string;
  method: string;
  body?: Record<string, unknown>;
  requestKey?: string;
};

export function useManagement(
  path: string,
  cursor: string | null,
  filter = "",
  enabled = true,
) {
  const client = useQueryClient();
  const router = useRouter();
  const refreshSiteContent = useRefreshSiteContent();
  const params = new URLSearchParams();
  if (cursor) params.set("cursor", cursor);
  if (filter)
    params.set(
      ["/reports", "/subscriptions", "/terminal-revisions"].some((suffix) =>
        path.endsWith(suffix),
      )
        ? "status"
        : "q",
      filter,
    );
  const query = useQuery({
    queryKey: ["management", path, cursor, filter],
    enabled,
    queryFn: () =>
      request<Page<Row>>(`/api/staff${path}${params.size ? `?${params}` : ""}`),
    placeholderData: keepPreviousData,
  });
  const mutate = useMutation({
    mutationFn: (operation: Operation) =>
      request<Row | void>(`/api/staff${operation.path}`, {
        method: operation.method,
        headers: operation.requestKey
          ? { "Idempotency-Key": operation.requestKey }
          : undefined,
        body: operation.body ? JSON.stringify(operation.body) : undefined,
      }),
    onError: () => {
      void client.invalidateQueries({ queryKey: ["management", "tables"] });
    },
    onSuccess: async (_, { path }) => {
      const keys = ["management", "dashboard"];
      if (/route|terminal/.test(path))
        keys.push("submissions", "boarding-locations");
      if (/transfer|boarding/.test(path))
        keys.push("transfer-links", "boarding-locations");
      await Promise.all(
        keys.map((key) => client.invalidateQueries({ queryKey: [key] })),
      );
      if (
        path.startsWith("/admin/appearance") ||
        path.startsWith("/admin/sponsor-ads")
      )
        refreshSiteContent();
      if (/^\/admin\/(users|roles)/.test(path)) router.refresh();
    },
  });
  return { query, mutate };
}

export function useManagementResource(path: string, enabled: boolean) {
  return useQuery({
    queryKey: ["management", path],
    queryFn: () => request<Row>(`/api/staff${path}`),
    enabled,
  });
}

export function useSponsorUpload() {
  return useMutation({
    mutationFn: async (file: File) => {
      if (file.size > 3_000_000)
        throw new Error("Select an image no larger than 3 MB.");
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
        throw new Error("Use a JPEG, PNG, or WebP photo.");
      try {
        const asset = await request<{ id: string }>(
          "/api/staff/admin/sponsor-photos",
          {
            method: "POST",
            headers: { "Content-Type": file.type },
            body: file,
          },
        );
        if (!asset || typeof asset.id !== "string")
          throw new Error(
            "The image server returned an invalid response. Please try again.",
          );
        return asset;
      } catch (error) {
        if (
          error instanceof SyntaxError ||
          (error instanceof ApiError &&
            error.status >= 500 &&
            error.message === "Try again in a moment.")
        )
          throw new Error(
            "Image upload failed. The backend returned an internal error.",
          );
        throw error;
      }
    },
  });
}

export function useResourceTable(
  resource: string,
  filters: {
    page: number;
    page_size: number;
    sort: string;
    q: string;
    status: string;
    mode: string;
  },
  enabled = true,
) {
  const params = new URLSearchParams(
    Object.entries(filters)
      .map(([key, value]) => [key, String(value)])
      .filter(([, value]) => value !== ""),
  );
  return useQuery({
    queryKey: ["management", "tables", resource, filters],
    enabled,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      request<TablePage<Row>>(`/api/staff/admin/tables/${resource}?${params}`, {
        signal,
      }),
  });
}
