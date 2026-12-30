"use client";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { request } from "@/api/client";
export type Announcement = {
  id: string;
  version: number;
  title: string;
  title_am: string;
  title_om: string | null;
  body: string;
  body_am: string;
  body_om: string | null;
  destination_url: string | null;
  status: string;
  automatic: boolean;
  scheduled_at: string | null;
  created_at: string;
  recipients: number;
  push: Record<string, number>;
  email: Record<string, number>;
};
export type AnnouncementForm = {
  title: string;
  title_am: string;
  title_om: string | null;
  body: string;
  body_am: string;
  body_om: string | null;
  destination_url: string | null;
};
export function useNotifications(filters: {
  page: number;
  page_size: number;
  sort: string;
  q: string;
  status: string;
}) {
  const params = new URLSearchParams(
    Object.entries(filters)
      .map(([key, value]) => [key, String(value)])
      .filter(([, value]) => value !== ""),
  );
  return useQuery({
    queryKey: ["admin-notifications", filters],
    queryFn: ({ signal }) =>
      request<{
        items: Announcement[];
        page: number;
        page_size: number;
        total: number;
        page_count: number;
      }>(`/api/staff/admin/notifications?${params}`, { signal }),
    placeholderData: keepPreviousData,
    refetchInterval: 15000,
  });
}
export function useNotificationWrite() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      path = "",
      method = "POST",
      body,
      requestKey,
    }: {
      path?: string;
      method?: string;
      body?: unknown;
      requestKey?: string;
    }) =>
      request(`/api/staff/admin/notifications${path}`, {
        method,
        headers: requestKey ? { "Idempotency-Key": requestKey } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      }),
    onSuccess: async () => {
      await Promise.all(
        ["admin-notifications", "dashboard"].map((key) =>
          client.invalidateQueries({ queryKey: [key] }),
        ),
      );
    },
  });
}
