"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, Compass, CreditCard, Home, UserRound } from "lucide-react";
import { ThemeControl } from "@/app/_components/theme-control";
import { useSiteContent } from "@/app/_hooks/use-site-content";
import { useRideAccount } from "../_hooks/use-ride-account";
import { RiderAuth } from "./rider-auth";
import { RiderBilling } from "./rider-billing";
import { RiderProfile } from "./rider-profile";
import { RiderSearch } from "./rider-search";
import { RiderRoutes } from "./rider-routes";
import { Button } from "./ui/button";

type View = "home" | "routes" | "profile" | "billing";

export function RiderApp({ handoff, reference, api, locale, browserKey }: {
  handoff?: string; reference?: string; api: string; locale: "en" | "am"; browserKey?: string;
}) {
  const { profile, access } = useRideAccount();
  const [view, setView] = useState<View>("home");
  useEffect(() => {
    if ("serviceWorker" in navigator) void navigator.serviceWorker.register("/ride-sw.js", { scope: "/ride" }).catch(() => undefined);
  }, []);
  const content = useSiteContent().data;
  const am = (profile.data?.locale ?? locale) === "am";
  const requiresBilling = access.data?.state === "subscription_required";
  const requiresVerification = access.data?.state === "verification_required";
  const requestedView = requiresVerification ? "profile"
    : reference || requiresBilling ? (view === "profile" ? "profile" : "billing") : view;
  const tabs = [
    { value: "home", Icon: Home, label: am ? "መነሻ" : "Home" },
    { value: "routes", Icon: Compass, label: am ? "መስመሮች" : "Routes" },
    { value: "billing", Icon: CreditCard, label: am ? "ደንበኝነት" : "My pass" },
    { value: "profile", Icon: UserRound, label: am ? "መገለጫ" : "Profile" },
  ] as const;
  const ads = content?.ads ?? [];
  return <div lang={am ? "am" : "en"} className="rider-page min-h-dvh pb-28">
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link className="text-2xl font-extrabold tracking-[-.08em]" href="/">travide<span className="text-[var(--location)]">.</span></Link>
        <ThemeControl am={am} />
      </div>
      {profile.data && <nav aria-label={am ? "የተሳፋሪ ምናሌ" : "Passenger navigation"} className="fixed inset-x-0 bottom-0 z-40 mx-auto flex max-w-lg justify-around gap-1 border-t border-border bg-background/95 px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-2 backdrop-blur">
        {tabs.filter(({ value }) => value === "profile" || (!requiresVerification && (!requiresBilling || value === "billing"))).map(({ value, Icon, label }) =>
          <Button key={value} variant="ghost" aria-current={requestedView === value ? "page" : undefined}
            className="h-15 flex-1 flex-col gap-1 rounded-2xl text-[11px] text-muted-foreground aria-[current=page]:bg-card aria-[current=page]:text-foreground" onClick={() => setView(value)}><Icon className="size-5" />{label}</Button>)}
      </nav>}
    </header>
    <main className="mx-auto grid max-w-6xl gap-5 px-4 py-6 sm:px-6 sm:py-10">
      {profile.isPending || (profile.data && access.isPending) ? <p role="status" className="text-muted-foreground">{am ? "በመጫን ላይ…" : "Loading…"}</p> : null}
      {(profile.error || access.error) && <p role="alert" className="text-destructive">{profile.error?.message || access.error?.message}</p>}
      {profile.data === null && <div className="mx-auto w-full max-w-md"><RiderAuth handoff={handoff} initialLocale={locale} /></div>}
      {profile.data && requestedView === "profile" && <div className="mx-auto w-full max-w-2xl"><RiderProfile profile={profile.data} /></div>}
      {profile.data && requestedView === "routes" && access.data?.search_allowed && <RiderRoutes am={am} />}
      {profile.data && requestedView === "billing" && <div className="mx-auto w-full max-w-lg">
        <RiderBilling reference={reference} active={access.data?.state === "active"} am={am} />
      </div>}
      {profile.data && requestedView === "home" && access.data?.search_allowed && <>
        {content?.appearance?.effect && content.appearance.effect !== "none" && <div aria-hidden="true" className="seasonal-mark mx-auto w-full max-w-3xl text-end text-lg tracking-widest text-primary">
          {content.appearance.effect === "snow" ? "❄ · ❄" : "◆ · ◆"}
        </div>}
        <RiderSearch accountKey={profile.data.email} locale={am ? "am" : "en"} browserKey={browserKey} homeExtras={ads.length > 0 &&
          <section aria-label={am ? "ማስታወቂያ" : "Sponsored"} className="grid gap-3 sm:grid-cols-2">
            {ads.map((ad) => {
              const title = am ? ad.title_am : ad.title;
              const copy = <>{ad.image && <img src={api + ad.image} alt="" loading="lazy" className="h-28 w-full object-cover" />}
                <div className="flex items-center justify-between gap-3 p-4"><div>
                  <span className="text-xs text-muted-foreground">{am ? "ማስታወቂያ" : "Sponsored"}</span><p className="font-semibold">{title}</p></div>
                  {ad.url && <ArrowUpRight size={18} aria-hidden="true" />}
                </div></>;
              return ad.url ? <a key={ad.id} href={ad.url} target="_blank" rel="noreferrer"
                className="overflow-hidden rounded-2xl border bg-card hover:border-primary">{copy}</a>
                : <article key={ad.id} className="overflow-hidden rounded-2xl border bg-card">{copy}</article>;
            })}
          </section>} />
      </>}
    </main>
  </div>;
}
