import { ArrowRight, BusFront, CircleDot, Footprints, MapPin, Route, Bus } from "lucide-react";
import Link from "next/link";

import { Button } from "./_components/ui/button";
import { ThemeControl } from "./_components/theme-control";
import { PlanCaption } from "./_components/plan-caption";

export default async function Home({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const am = (await searchParams).lang === "am";
  const ride = am ? "/ride?lang=am" : "/ride";
  const android = process.env.ANDROID_STORE_URL;
  const ios = process.env.IOS_STORE_URL;
  const steps = [
    { Icon: CircleDot, title: am ? "መነሻዎን ይምረጡ" : "Choose a starting point", detail: am ? "አሁን ያሉበት ወይም ፌርማታ" : "Current location or a stop" },
    { Icon: Bus, title: am ? "መሳፈሪያ ያግኙ" : "Find where to board", detail: am ? "ሚኒባስ ታክሲ ወይም አውቶቡስ" : "Minibus taxi or bus" },
    { Icon: Footprints, title: am ? "ቅያሬዎን ይመልከቱ" : "See where to transfer", detail: am ? "መውረጃ እና ቀጣይ መሳፈሪያ" : "Drop-off and next pickup" },
  ];
  return <main lang={am ? "am" : "en"} className="min-h-dvh">
    <header className="border-b border-border">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
        <Link className="flex items-center gap-2 text-xl font-bold tracking-tight" href={am ? "/?lang=am" : "/"}>
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground"><Route size={21} aria-hidden="true" /></span>Travide
        </Link>
        <nav aria-label={am ? "ዋና ምናሌ" : "Main navigation"} className="flex flex-wrap items-center gap-2 text-sm sm:gap-4">
          <ThemeControl am={am} />
          <Link href={am ? "/" : "/?lang=am"} hrefLang={am ? "en" : "am"} className="p-1 hover:underline">{am ? "English" : "አማርኛ"}</Link>
          <Button asChild variant="outline" className="hidden sm:inline-flex"><Link href={ride}>{am ? "ትራቫይድን ክፈት" : "Open Travide"}</Link></Button>
        </nav>
      </div>
    </header>
    <section className="mx-auto grid max-w-6xl items-center gap-8 px-5 py-12 sm:gap-12 sm:py-20 lg:grid-cols-[1fr_1fr]">
      <div>
        <p className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-primary"><MapPin size={17} />{am ? "አዲስ አበባ" : "Addis Ababa"}</p>
        <h1 className="max-w-[14ch] text-5xl font-semibold leading-[1.03] tracking-[-.055em] sm:text-7xl">{am ? "ከዚህ ወዴት?" : "Find where to catch your ride."}</h1>
        <p className="mt-5 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">
          {am ? "የሚኒባስ ታክሲና አውቶቡስ መሳፈሪያዎችን፣ ታሪፎችን እና ቅያሬዎችን ይመልከቱ።" : "Minibus taxis and buses. Find boarding points, fares, and transfers across Addis Ababa."}
        </p>
        <Button asChild size="lg" className="mt-6"><Link href={ride}>{am ? "ጉዞ ፈልግ" : "Find a journey"}<ArrowRight /></Link></Button>
        <PlanCaption am={am} />
        {(android || ios) && <div className="mt-4 flex flex-wrap gap-2">
          {android && <Button asChild variant="outline"><a href={android}>Google Play</a></Button>}
          {ios && <Button asChild variant="outline"><a href={ios}>App Store</a></Button>}
        </div>}
      </div>
      <div className="route-preview rounded-[1.75rem] border border-border p-4 sm:p-8">
        <div className="mx-auto max-w-sm rounded-2xl border border-border bg-background p-5 sm:p-6">
          <p className="flex items-center gap-2 text-sm font-semibold"><BusFront size={18} className="text-[var(--location)]" />{am ? "የጉዞ እቅድ" : "Plan a journey"}</p>
          <ol className="relative ms-0.5 mt-5 grid gap-5">
            <span className="preview-line absolute start-[15px] top-3 h-[calc(100%-2rem)] w-0.5 bg-[var(--location)]" aria-hidden="true" />
            {steps.map(({ Icon, title, detail }) => <li key={title} className="relative flex items-center gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-[var(--location)]"><Icon size={16} aria-hidden="true" /></span>
              <div><p className="text-sm font-semibold">{title}</p><p className="text-xs text-muted-foreground">{detail}</p></div>
            </li>)}
          </ol>
        </div>
      </div>
    </section>
    <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-border px-5 py-6 text-sm text-muted-foreground">
      <span>Travide</span>
      <nav className="flex gap-4"><Link href="/privacy">{am ? "ግላዊነት" : "Privacy and terms"}</Link>
        <Link href="/admin/sign-in">{am ? "ሰራተኞች" : "Staff"}</Link></nav>
    </footer>
  </main>;
}
