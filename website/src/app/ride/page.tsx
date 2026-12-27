import type { Metadata } from "next";

import { RiderApp } from "./_components/rider-app";

export const metadata: Metadata = { manifest: "/ride/manifest.webmanifest", appleWebApp: { capable: true, title: "Travide" } };

export default async function RidePage({ searchParams }: { searchParams: Promise<{ handoff?: string; payment?: string; lang?: string }> }) {
  const { handoff, payment, lang } = await searchParams;
  const api = process.env.PUBLIC_API_ORIGIN ?? process.env.BACKEND_URL ?? "http://127.0.0.1:8000";
  return <RiderApp handoff={handoff} reference={payment} api={api.replace(/\/$/, "")}
    browserKey={process.env.GOOGLE_MAPS_BROWSER_KEY} locale={lang === "am" ? "am" : "en"} />;
}
