"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { request } from "@/api/client";
import { useLocale } from "@/i18n/locale-provider";
import type { Locale } from "@/i18n/catalog";
export function useLanguagePreference(displayName: string) {
  const { setLocale } = useLocale();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (locale: Locale) =>
      request("/api/staff/accounts/me", {
        method: "PATCH",
        body: JSON.stringify({ display_name: displayName, locale }),
      }),
    onSuccess: (_, locale) => {
      setLocale(locale);
      void client.invalidateQueries({ queryKey: ["staff-profile"] });
    },
  });
}
