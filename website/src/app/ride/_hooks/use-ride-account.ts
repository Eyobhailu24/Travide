"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, request } from "@/api/client";

export type Rider = { display_name: string; email: string; phone: string | null; locale: "am" | "en"; email_verified: boolean; phone_verified: boolean };
export type Access = { state: string; search_allowed: boolean; until: string | null };

export function useRideAccount() {
  const client = useQueryClient();
  const profile = useQuery({ queryKey: ["rider-profile"], queryFn: async () => {
    try { return await request<Rider>("/api/ride/accounts/me"); }
    catch (error) { if (error instanceof ApiError && error.status === 401) return null; throw error; }
  }, retry: false });
  const access = useQuery({ queryKey: ["rider-access"], queryFn: () => request<Access>("/api/ride/billing/access"), enabled: Boolean(profile.data),
    refetchInterval: 30_000, retry: false });
  const update = useMutation({ mutationFn: ({ path, method, body }: { path: string; method: string; body?: object }) =>
    request<unknown>(`/api/ride${path}`, { method, body: body ? JSON.stringify(body) : undefined }),
    onSuccess: async (_, { path, method }) => {
      if (path === "/auth/logout" || (path === "/accounts/me" && method === "DELETE")) {
        client.removeQueries({ predicate: ({ queryKey: [key] }) => key === "rider-access" || (typeof key === "string" && key.startsWith("ride-")) });
        client.setQueryData(["rider-profile"], null);
        return;
      }
      await Promise.all([client.invalidateQueries({ queryKey: ["rider-profile"] }), client.invalidateQueries({ queryKey: ["rider-access"] })]);
    } });
  return { profile, access, update };
}
