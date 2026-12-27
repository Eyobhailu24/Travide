import { ArrowDown, ArrowRight, ArrowUpRight, BusFront, Footprints, MapPin, Route, Search, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Button } from "./_components/ui/button";
import { ThemeControl } from "./_components/theme-control";
import { PlanCaption } from "./_components/plan-caption";

export default async function Home({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const am = (await searchParams).lang === "am";
  const ride = am ? "/ride?lang=am" : "/ride";
  return <main lang={am ? "am" : "en"}>
    <header className="mx-auto flex min-h-20 max-w-[1440px] flex-wrap items-center justify-between gap-4 px-6 py-4 lg:px-12">
      <Link href="/" className="text-3xl font-extrabold tracking-[-.08em]">travide<span className="text-[var(--location)]">.</span></Link>
      <nav className="flex items-center gap-3 sm:gap-6" aria-label={am ? "ዋና ምናሌ" : "Main navigation"}>
        <Link href="#how-it-works" className="hidden text-sm font-medium sm:block">{am ? "እንዴት ይሠራል" : "How it works"}</Link>
        <Link href={am ? "/" : "/?lang=am"} className="text-sm">{am ? "English" : "አማርኛ"}</Link>
        <ThemeControl am={am} />
        <Button asChild className="rounded-full px-5"><Link href={ride}>{am ? "ግባ" : "Open Travide"}<ArrowUpRight /></Link></Button>
      </nav>
    </header>
    <section className="relative mx-3 overflow-hidden rounded-[2rem] bg-[#1b1b1b] text-white sm:mx-5 lg:mx-8">
      <img src="/addis-transit.png" alt={am ? "በአዲስ አበባ የሚኒባስ ታክሲ ምስል" : "Illustration of a minibus taxi on an Addis Ababa avenue"} fetchPriority="high" className="absolute inset-0 h-full w-full object-cover object-[60%_center]" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/45 to-black/10" />
      <div className="page-enter relative mx-auto grid min-h-[650px] max-w-[1344px] items-center px-6 py-16 sm:px-10 lg:min-h-[710px] lg:px-12">
        <div className="max-w-[720px]">
          <p className="mb-6 flex items-center gap-2 text-sm text-white/75"><MapPin size={16} />{am ? "አዲስ አበባ፣ ኢትዮጵያ" : "Addis Ababa, Ethiopia"}</p>
          <h1 className="max-w-[11ch] text-[clamp(3.7rem,7.5vw,7.3rem)] font-semibold leading-[.99] tracking-[-.065em]">{am ? "አዲስን በራስዎ መንገድ።" : "The city is yours to discover."}</h1>
          <p className="mt-7 max-w-[350px] text-base leading-relaxed text-white/75">{am ? "የታክሲና አውቶቡስ መሳፈሪያዎችን ያግኙ። ታሪፍን ይወቁ። በመተማመን ይሂዱ።" : "Find your taxi or bus. Know where to board, what it costs, and how to get there."}</p>
          <Button asChild size="lg" className="mt-8 h-14 rounded-2xl bg-white px-6 text-base text-black hover:bg-white/90"><Link href={ride}>{am ? "መንገዴን ፈልግ" : "Find my way"}<ArrowRight /></Link></Button>
        </div>
        <div className="mt-12 flex items-end justify-between gap-4 text-xs text-white/65"><span>{am ? "ሚኒባስ ታክሲ · አውቶቡስ · ቅያሬዎች" : "MINIBUS TAXIS · CITY BUSES · CONNECTIONS"}</span><a href="#how-it-works" aria-label="How Travide works" className="grid size-11 shrink-0 place-items-center rounded-full border border-white/30"><ArrowDown size={18} /></a></div>
      </div>
    </section>
    <section id="how-it-works" className="mx-auto grid max-w-7xl gap-12 px-6 py-20 sm:py-28 lg:grid-cols-[1fr_1fr] lg:gap-24">
      <div><p className="mb-4 text-sm font-medium text-muted-foreground">{am ? "ትንሽ የአካባቢ እውቀት" : "A little local knowledge goes a long way."}</p>
        <h2 className="max-w-[12ch] text-4xl font-semibold leading-[1.08] tracking-[-.05em] sm:text-5xl">{am ? "የመሳፈሪያ ቦታዎን ይወቁ።" : "Less guessing. More getting there."}</h2>
        <div className="mt-10 grid gap-7">{[
          { Icon: MapPin, title: am ? "የት መሳፈር እንዳለብዎ ይወቁ" : "Find the right boarding point", body: am ? "መናኸሪያ፣ ፌርማታ ወይም የታክሲ መሳፈሪያ።" : "A terminal, bus stop, or verified roadside taxi pickup." },
          { Icon: Footprints, title: am ? "ጉዞዎን ያቅዱ" : "Make the connection", body: am ? "የእግር መንገድ፣ ቅያሬዎችና ታሪፎች።" : "See walking directions, transfers, and reported fares." },
          { Icon: ShieldCheck, title: am ? "በአካባቢ መሪዎች የተረጋገጠ" : "Knowledge from people on the ground", body: am ? "በመሪዎች የተሰበሰበና በገምጋሚዎች የጸደቀ።" : "Field updates from guiders, approved by reviewers." },
        ].map(({ Icon, title, body }) => <div key={title} className="flex items-start gap-4"><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-card"><Icon size={21} /></span><div><h3 className="font-semibold">{title}</h3><p className="mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">{body}</p></div></div>)}</div>
      </div>
      <div className="flex items-center justify-center rounded-[2rem] bg-card p-7 sm:p-12">
        <div className="w-full max-w-sm rounded-[2rem] border border-border bg-background p-6 shadow-xl shadow-black/5">
          <p className="text-xl font-bold tracking-[-.07em]">travide<span className="text-[var(--location)]">.</span></p>
          <p className="mt-6 flex items-center gap-2 text-xs text-muted-foreground"><span className="size-2 rounded-full bg-[var(--location)]" />{am ? "የመነሻ ቦታዎ" : "Your starting point"}</p>
          <h3 className="mt-4 text-3xl font-semibold tracking-tight">{am ? "ወዴት?" : "Where to?"}</h3>
          <Button asChild variant="secondary" className="mt-4 h-14 w-full justify-between rounded-2xl text-base"><Link href={ride}><span className="flex items-center gap-3"><Search size={20} />{am ? "መድረሻ ፈልግ" : "Find a destination"}</span><ArrowRight /></Link></Button>
          <div className="mt-6 flex items-center gap-3 rounded-2xl bg-card p-4"><BusFront size={25} /><div><p className="text-sm font-semibold">{am ? "መሳፈሪያዎን ያግኙ" : "Your next connection"}</p><p className="mt-1 text-xs text-muted-foreground">{am ? "ሚኒባስ ታክሲ ወይም አውቶቡስ" : "Minibus taxi or city bus"}</p></div></div>
          <div className="mt-6 border-t border-border pt-4"><PlanCaption am={am} /></div>
        </div>
      </div>
    </section>
    <section className="mx-3 rounded-[2rem] bg-card px-6 py-14 text-center sm:mx-5 lg:mx-8"><Route size={28} className="mx-auto" /><h2 className="mt-4 text-3xl font-semibold tracking-[-.04em] sm:text-5xl">{am ? "ቀጣዩ ጉዞዎ ከዚህ ይጀምራል።" : "Your next journey starts here."}</h2><Button asChild size="lg" className="mt-6 rounded-2xl"><Link href={ride}>{am ? "ትራቫይድን ክፈት" : "Open Travide"}<ArrowUpRight /></Link></Button></section>
    <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-6 py-10"><Link href="/" className="text-2xl font-bold tracking-[-.07em]">travide.</Link><nav className="flex gap-6 text-sm text-muted-foreground"><Link href="/privacy">{am ? "ግላዊነትና ውሎች" : "Privacy & terms"}</Link><Link href="/admin/sign-in">{am ? "ሰራተኞች" : "Staff portal"}</Link></nav></footer>
  </main>;
}
