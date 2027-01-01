import { request } from "./client";
import type { Page } from "./contracts";

export type SponsorAd = {
  id: string;
  title: string;
  title_am: string;
  title_om?: string | null;
  url: string | null;
  image: string | null;
};

export function sponsorPage(cursor?: string | null, signal?: AbortSignal) {
  const params = new URLSearchParams({ limit: "6" });
  if (cursor) params.set("cursor", cursor);
  return request<Page<SponsorAd>>(`/content/sponsor-ads?${params}`, { signal });
}
