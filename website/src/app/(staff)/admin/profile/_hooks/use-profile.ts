"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useLocale } from "@/i18n/locale-provider";
import { request } from "@/api/client";
export type ProfileData = {
  display_name: string;
  email: string;
  phone: string | null;
  locale: "en" | "am" | "om";
  email_verified: boolean;
  phone_verified: boolean;
};
export type SessionData = {
  id: string;
  created_at: string;
  expires_at: string;
  current: boolean;
};
export function useProfile() {
  return useQuery({
    queryKey: ["staff-profile"],
    queryFn: () => request<ProfileData>("/api/staff/accounts/me"),
  });
}
export function useAccountSessions() {
  return useQuery({
    queryKey: ["staff-sessions"],
    queryFn: () =>
      request<{ items: SessionData[] }>("/api/staff/accounts/me/sessions"),
  });
}
export function useIdentities() {
  return useQuery({
    queryKey: ["staff-identities"],
    queryFn: () =>
      request<{ items: string[] }>("/api/staff/accounts/me/identities"),
  });
}
export function useProfileWrite() {
  const { setLocale } = useLocale();
  const client = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: ({
      path,
      method = "POST",
      body,
    }: {
      path: string;
      method?: string;
      body?: unknown;
    }) =>
      request(`/api/staff/accounts/me${path}`, {
        method,
        body: body ? JSON.stringify(body) : undefined,
      }),
    onSuccess: (_, operation) => {
      if (operation.path === "/password") {
        client.clear();
        router.replace("/admin/sign-in");
      } else {
        const locale = (
          operation.body as { locale?: ProfileData["locale"] } | undefined
        )?.locale;
        if (locale) setLocale(locale);
        void client.invalidateQueries({ queryKey: ["staff-profile"] });
        void client.invalidateQueries({ queryKey: ["staff-sessions"] });
        router.refresh();
      }
    },
  });
}
