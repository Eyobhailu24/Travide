import { PaymentReturn } from "./_components/payment-return";
import { NotificationLink } from "./_components/notification-link";
import { LanguageSelect } from "./_components/language-select";
import { getServerStrings } from "@/i18n/server";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Download,
  Footprints,
  MapPin,
  Route,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { Button } from "./_components/ui/button";
import { ThemeControl } from "./_components/theme-control";
import { PlanCaption } from "./_components/plan-caption";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{
    lang?: string;
    payment?: string;
    notification?: string;
  }>;
}) {
  const { t: tr, locale: uiLocale } = await getServerStrings(
    (await searchParams).lang,
  );

  const am = (await searchParams).lang === "am";
  const download = "#get-the-app";
  const android = process.env.ANDROID_STORE_URL;
  const ios = process.env.IOS_STORE_URL;
  return (
    <main lang={uiLocale}>
      <header className="mx-auto flex min-h-20 max-w-[1440px] flex-wrap items-center justify-between gap-4 px-6 py-4 lg:px-12">
        <Link href="/" className="text-3xl font-extrabold tracking-[-.08em]">
          {tr("travide")}
          <span className="text-[var(--location)]">.</span>
        </Link>
        <nav
          className="flex items-center gap-3 sm:gap-6"
          aria-label={tr("Main navigation")}
        >
          <Link
            href="#how-it-works"
            className="hidden text-sm font-medium sm:block"
          >
            {tr("How it works")}
          </Link>
          <LanguageSelect value={uiLocale} />
          <ThemeControl am={am} />
          <Button asChild className="rounded-full px-5">
            <a href={download}>
              {tr("Get Travide")}
              <ArrowUpRight />
            </a>
          </Button>
        </nav>
      </header>
      <PaymentReturn reference={(await searchParams).payment} />
      <NotificationLink id={(await searchParams).notification} />
      <section className="relative mx-3 overflow-hidden rounded-[2rem] bg-[#1b1b1b] text-white sm:mx-5 lg:mx-8">
        <img
          src="/addis-transit.png"
          alt={tr("Illustration of a minibus taxi on an Addis Ababa avenue")}
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover object-[60%_center]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/45 to-black/10" />
        <div className="page-enter relative mx-auto grid min-h-[650px] max-w-[1344px] items-center px-6 py-16 sm:px-10 lg:min-h-[710px] lg:px-12">
          <div className="max-w-[720px]">
            <p className="mb-6 flex items-center gap-2 text-sm text-white/75">
              <MapPin size={16} />
              {tr("Addis Ababa, Ethiopia")}
            </p>
            <h1 className="max-w-[11ch] text-[clamp(3.7rem,7.5vw,7.3rem)] font-semibold leading-[.99] tracking-[-.065em]">
              {tr("The city is yours to discover.")}
            </h1>
            <p className="mt-7 max-w-[350px] text-base leading-relaxed text-white/75">
              {tr(
                "Find your taxi or bus. Know where to board, what it costs, and how to get there.",
              )}
            </p>
            <Button
              asChild
              size="lg"
              className="mt-8 h-14 rounded-2xl bg-white px-6 text-base text-black hover:bg-white/90"
            >
              <a href={download}>
                {tr("Get the app")}
                <ArrowRight />
              </a>
            </Button>
          </div>
          <div className="mt-12 flex items-end justify-between gap-4 text-xs text-white/65">
            <span>{tr("MINIBUS TAXIS · CITY BUSES · CONNECTIONS")}</span>
            <a
              href="#how-it-works"
              aria-label={tr("How Travide works")}
              className="grid size-11 shrink-0 place-items-center rounded-full border border-white/30"
            >
              <ArrowDown size={18} />
            </a>
          </div>
        </div>
      </section>
      <section
        id="how-it-works"
        className="mx-auto grid max-w-7xl gap-12 px-6 py-20 sm:py-28 lg:grid-cols-[1fr_1fr] lg:gap-24"
      >
        <div>
          <p className="mb-4 text-sm font-medium text-muted-foreground">
            {tr("A little local knowledge goes a long way.")}
          </p>
          <h2 className="max-w-[12ch] text-4xl font-semibold leading-[1.08] tracking-[-.05em] sm:text-5xl">
            {tr("Less guessing. More getting there.")}
          </h2>
          <div className="mt-10 grid gap-7">
            {[
              {
                Icon: MapPin,
                title: tr("Find the right boarding point"),
                body: tr(
                  "A terminal, bus stop, or verified roadside taxi pickup.",
                ),
              },
              {
                Icon: Footprints,
                title: tr("Make the connection"),
                body: tr(
                  "See walking directions, transfers, and reported fares.",
                ),
              },
              {
                Icon: ShieldCheck,
                title: tr("Knowledge from people on the ground"),
                body: tr("Field updates from guiders, approved by reviewers."),
              },
            ].map(({ Icon, title, body }) => (
              <div key={title} className="flex items-start gap-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-card">
                  <Icon size={21} />
                </span>
                <div>
                  <h3 className="font-semibold">{tr(title)}</h3>
                  <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">
                    {body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="grid gap-4 rounded-[2rem] bg-card p-6 sm:p-9">
          <article className="grid grid-cols-[1fr_1fr] items-center gap-3 rounded-3xl bg-background p-5">
            <div>
              <h3 className="text-xl font-semibold tracking-tight">
                {tr("Minibus taxis")}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {tr("Find terminals and verified pickups along your route.")}
              </p>
            </div>
            <img src="/minibus.png" alt="" className="w-full object-contain" />
          </article>
          <article className="grid grid-cols-[1fr_1fr] items-center gap-3 rounded-3xl bg-background p-5">
            <div>
              <h3 className="text-xl font-semibold tracking-tight">
                {tr("City buses")}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {tr(
                  "Know the stops, terminals, and connections for your trip.",
                )}
              </p>
            </div>
            <img src="/city-bus.png" alt="" className="w-full object-contain" />
          </article>
          <PlanCaption am={am} />
        </div>
      </section>
      <section
        id="get-the-app"
        className="mx-3 scroll-mt-6 rounded-[2rem] bg-card px-6 py-14 text-center sm:mx-5 lg:mx-8"
      >
        <Route size={28} className="mx-auto" />
        <h2 className="mt-4 text-3xl font-semibold tracking-[-.04em] sm:text-5xl">
          {tr("Your next journey starts here.")}
        </h2>
        <p className="mt-4 text-sm text-muted-foreground">
          {tr("Travide for Android and iPhone.")}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {android ? (
            <Button asChild size="lg" className="rounded-2xl">
              <a href={android} target="_blank" rel="noreferrer">
                <Download />
                {tr("Google Play")}
              </a>
            </Button>
          ) : (
            <Button disabled size="lg" className="rounded-2xl">
              <Download />
              {tr("Google Play")}
            </Button>
          )}
          {ios ? (
            <Button asChild size="lg" variant="outline" className="rounded-2xl">
              <a href={ios} target="_blank" rel="noreferrer">
                <Download />
                {tr("App Store")}
              </a>
            </Button>
          ) : (
            <Button
              disabled
              size="lg"
              variant="outline"
              className="rounded-2xl"
            >
              <Download />
              {tr("App Store")}
            </Button>
          )}
        </div>
        {(!android || !ios) && (
          <p className="mt-4 text-xs text-muted-foreground">
            {tr(
              "Download links will appear here as each app becomes available.",
            )}
          </p>
        )}
      </section>
      <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-6 py-10">
        <Link href="/" className="text-2xl font-bold tracking-[-.07em]">
          {tr("travide.")}
        </Link>
        <nav className="flex gap-6 text-sm text-muted-foreground">
          <Link href="/privacy">{tr("Privacy & terms")}</Link>
          <Link href="/admin/sign-in">{tr("Staff portal")}</Link>
        </nav>
      </footer>
    </main>
  );
}
