"use client";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { request } from "@/api/client";
export type Plan = {
  id: string;
  name: string;
  name_am: string | null;
  name_om: string | null;
  default_minor: number;
  currency: string;
  status: "draft" | "published";
  is_default: boolean;
  chapa_enabled: boolean;
  web_enabled: boolean;
  version: number;
  updated_at: string;
  android_product: string | null;
  android_offer: string | null;
  ios_product: string | null;
  android_price_label: string | null;
  ios_price_label: string | null;
};
export type PlanForm = {
  name: string;
  name_am: string | null;
  name_om: string | null;
  default_minor: number;
  chapa_enabled: boolean;
};
export function usePlans(filters: {
  page: number;
  page_size: number;
  q: string;
  status: string;
  sort: string;
}) {
  const params = new URLSearchParams(
    Object.entries(filters)
      .filter(([, v]) => v !== "")
      .map(([k, v]) => [k, String(v)]),
  );
  return useQuery({
    queryKey: ["billing-plans", filters],
    queryFn: ({ signal }) =>
      request<{
        items: Plan[];
        page: number;
        page_count: number;
        page_size: number;
        total: number;
      }>(`/api/staff/billing/admin/plans?${params}`, { signal }),
    placeholderData: keepPreviousData,
  });
}
export function usePlan(id?: string) {
  return useQuery({
    queryKey: ["billing-plans", "detail", id],
    enabled: Boolean(id),
    refetchOnWindowFocus: false,
    queryFn: () => request<Plan>(`/api/staff/billing/admin/plans/${id}`),
  });
}
export function usePlanWrite() {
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
      request<Plan>(`/api/staff/billing/admin/plans${path}`, {
        method,
        headers: requestKey ? { "Idempotency-Key": requestKey } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      }),
    onSuccess: async () => {
      await Promise.all(
        ["billing-plans", "management", "public-plan", "dashboard"].map((key) =>
          client.invalidateQueries({ queryKey: [key] }),
        ),
      );
    },
  });
}
