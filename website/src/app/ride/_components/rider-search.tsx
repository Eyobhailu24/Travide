"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, BusFront, ChevronRight, Clock3, LocateFixed, Search, Bus } from "lucide-react";
import { useRiderJourney } from "../_hooks/use-rider-journey";
import { useRecentDestinations } from "../_hooks/use-recent-destinations";
import { formatFare, type ReviewTarget, type Selection } from "../journey-types";
import { BoardingField } from "./boarding-field";
import { JourneyMap } from "./journey-map";
import { JourneyDetails, modeName } from "./journey-details";
import { RiderReviews } from "./rider-reviews";
import { Button } from "./ui/button";
import { Card, CardContent } from "./ui/card";

export function RiderSearch({ locale, browserKey, homeExtras, accountKey }: {
  locale: "en" | "am"; browserKey?: string; homeExtras?: ReactNode; accountKey: string;
}) {
  const am = locale === "am";
  const [stage, setStage] = useState<"home" | "search" | "results">("home");
  const [from, setFrom] = useState<Selection | null>(null);
  const [to, setTo] = useState<Selection | null>(null);
  const [selected, setSelected] = useState(0);
  const [review, setReview] = useState<ReviewTarget>();
  const heading = useRef<HTMLHeadingElement>(null);
  const search = useRiderJourney();
  const recent = useRecentDestinations(accountKey);
  const current = search.data?.items[selected];
  const unknownFare = am ? "ታሪፍ አልታወቀም" : "Fare unavailable";
  const noJourney = {
    no_boarding_near_origin: am ? "በመነሻዎ አጠገብ መሳፈሪያ የለም።" : "No verified pickup near your starting point.",
    no_boarding_near_destination: am ? "በመድረሻዎ አጠገብ መውረጃ የለም።" : "No verified drop-off near your destination.",
    no_verified_connection: am ? "የተረጋገጠ ጉዞ የለም።" : "No verified journey connects these locations yet.",
    same_location: am ? "ሌላ መድረሻ ይምረጡ።" : "Choose a different destination.",
  };

  useEffect(() => { if (stage !== "home") heading.current?.focus(); }, [stage]);

  function edit() { setStage("search"); setReview(undefined); search.reset(); }

  if (stage === "home") return <div className="page-enter mx-auto grid w-full max-w-2xl gap-7">
    <section className="grid gap-5">
      <Button variant="ghost" onClick={edit} className="-ms-2 w-fit text-sm text-muted-foreground">
        <LocateFixed className="text-[var(--location)]" />{from?.label ?? (am ? "መነሻ ይምረጡ" : "Choose a starting point")}
      </Button>
      <div><p className="text-xs font-semibold tracking-[.15em] text-muted-foreground">{am ? "አዲስ አበባ" : "MOVE AROUND ADDIS"}</p><h1 className="mt-2 text-3xl font-semibold tracking-[-.05em] sm:text-4xl">{am ? "ጉዞዎ ከዚህ ይጀምራል።" : "Your city. Your way."}</h1></div>
      <Button variant="secondary" onClick={edit} className="h-auto min-h-18 justify-between gap-4 rounded-[22px] bg-card px-5 text-start text-2xl font-semibold">
        <span className="flex items-center gap-4"><Search className="size-6" />{am ? "ወዴት?" : "Where to?"}</span>
        <ArrowRight aria-hidden="true" />
      </Button>
    </section>
    {!!recent.items.length && <div className="divide-y divide-border">{recent.items.slice(0, 2).map((item) => <Button key={item.label} variant="ghost"
      className="h-19 w-full justify-start gap-4 rounded-none px-0 text-start" onClick={() => { setTo(item); edit(); }}>
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-card"><Clock3 size={21} /></span>
      <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{item.label}</span><span className="text-xs font-normal text-muted-foreground">{am ? "የቅርብ ጊዜ መድረሻ" : "Recent destination"}</span></span><ChevronRight size={17} />
    </Button>)}</div>}
    <section><h2 className="mb-4 text-xl font-semibold tracking-tight">{am ? "መንገድዎን ያግኙ" : "Find your way"}</h2><div className="grid grid-cols-2 gap-3">
      {[{ image: "/minibus.png", label: modeName("minibus", am) }, { image: "/city-bus.png", label: modeName("bus", am) }].map(({ image, label }) => <Button key={label} variant="secondary" onClick={edit} className="h-36 flex-col gap-1 rounded-3xl"><img src={image} alt="" className="h-22 w-32 object-contain" /><span>{label}</span></Button>)}
    </div></section>
    <Button onClick={edit} variant="ghost" className="relative h-56 overflow-hidden rounded-3xl p-0 text-white hover:text-white">
      <img src="/addis-transit.png" alt="" className="absolute inset-0 h-full w-full object-cover" />
      <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
      <span className="relative mt-auto block w-full px-6 py-5 text-start"><span className="block text-xl font-semibold">{am ? "አዲስን ይወቁ።" : "A little local knowledge."}</span><span className="mt-1 block text-sm font-normal text-white/80">{am ? "መሳፈሪያዎን ከመሄድዎ በፊት ይወቁ።" : "Know where to board before you head out."}</span></span>
    </Button>
    {homeExtras}
  </div>;

  if (stage === "search") return <Card className="mx-auto w-full max-w-xl rounded-[1.5rem] bg-background px-2 shadow-none sm:px-3">
    <CardContent className="grid gap-5 pt-5">
      <Button variant="ghost" className="-ms-2 w-fit" onClick={() => { search.reset(); setStage("home"); }}>
        <ArrowLeft />{am ? "መነሻ" : "Home"}
      </Button>
      <h1 ref={heading} tabIndex={-1} className="text-3xl font-semibold tracking-tight outline-none">{am ? "ወዴት?" : "Where to?"}</h1>
      <form className="grid gap-4" onSubmit={(event) => {
        event.preventDefault();
        if (!from || !to || search.isPending) return;
        setSelected(0);
        search.mutate({ origin: from.point, destination: to.point }, {
          onSuccess: (result) => { if (result.items.length) { recent.remember(to); setStage("results"); } },
        });
      }}>
        <BoardingField origin label={am ? "መነሻ" : "From"} selection={from} language={locale} choose={(value) => { setFrom(value); search.reset(); }} />
        <BoardingField label={am ? "መድረሻ" : "Destination"} selection={to} language={locale} choose={(value) => { setTo(value); search.reset(); }} />
        <Button type="submit" size="lg" disabled={!from || !to || search.isPending}>
          {search.isPending ? (am ? "በመፈለግ ላይ…" : "Finding journeys…") : (am ? "ጉዞ ፈልግ" : "Find a journey")} <ArrowRight />
        </Button>
        {search.error && <p role="alert" className="text-sm text-destructive">{search.error.message}</p>}
        {search.data?.reason && !search.data.items.length && <p role="status" className="text-sm text-muted-foreground">{noJourney[search.data.reason]}</p>}
      </form>
    </CardContent>
  </Card>;

  if (!current) return null;
  return <section className="grid gap-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0"><p className="text-sm text-muted-foreground">{from?.label}</p>
        <h1 ref={heading} tabIndex={-1} className="break-words text-3xl font-semibold tracking-tight outline-none">{to?.label}</h1></div>
      <Button variant="outline" onClick={edit}><ArrowLeft />{am ? "ፍለጋ ቀይር" : "Edit search"}</Button>
    </div>
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(23rem,0.85fr)] lg:gap-5">
      <div className="lg:sticky lg:top-4"><JourneyMap journey={current} browserKey={browserKey} am={am} /></div>
      <Card className="relative -mt-7 rounded-t-[1.5rem] bg-background shadow-sm lg:mt-0 lg:rounded-[1.35rem]">
        <CardContent className="grid gap-3 px-4 pt-5 sm:px-6">
          <h2 className="text-xl font-semibold">{am ? "መንገድዎን ይምረጡ" : "Ways to get there"}</h2>
          <div className="grid gap-2">
            {search.data?.items.map((journey, index) => {
              const modes = [...new Set(journey.legs.flatMap((leg) => leg.kind === "ride" ? [modeName(leg.transport_mode, am)] : []))];
              return <Button key={index} type="button" variant="outline" aria-pressed={selected === index}
                className="h-auto min-h-22 justify-between gap-3 whitespace-normal rounded-2xl border-transparent px-4 py-4 text-start aria-pressed:border-foreground aria-pressed:bg-background"
                onClick={() => { setSelected(index); setReview(undefined); }}>
                <span className="grid gap-0.5"><span className="font-semibold">{modes.join(" · ")}</span>
                  <span className="text-xs text-muted-foreground">{journey.transfers ? journey.transfers + (am ? " ቅያሬ" : journey.transfers === 1 ? " transfer" : " transfers") : (am ? "ቀጥታ" : "Direct")}</span></span>
                <span className="shrink-0 font-semibold">{formatFare(journey.total_fare, unknownFare)}</span>
              </Button>;
            })}
          </div>
          <JourneyDetails journey={current} am={am} review={setReview} />
          {review && <div className="rounded-xl border px-3 py-2">
            <div className="flex items-center justify-between"><h3 className="font-semibold">{am ? "አስተያየቶች" : "Reviews"}</h3>
              <Button size="sm" variant="ghost" onClick={() => setReview(undefined)}>{am ? "ዝጋ" : "Close"}</Button></div>
            <RiderReviews key={review.id} {...review} />
          </div>}
        </CardContent>
      </Card>
    </div>
  </section>;
}
