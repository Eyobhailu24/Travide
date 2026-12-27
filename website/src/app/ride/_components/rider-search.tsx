"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, BusFront, LocateFixed, Search, Bus } from "lucide-react";
import { useRiderJourney } from "../_hooks/use-rider-journey";
import { formatFare, type ReviewTarget, type Selection } from "../journey-types";
import { BoardingField } from "./boarding-field";
import { JourneyMap } from "./journey-map";
import { JourneyDetails, modeName } from "./journey-details";
import { RiderReviews } from "./rider-reviews";
import { Button } from "./ui/button";
import { Card, CardContent } from "./ui/card";

export function RiderSearch({ locale, browserKey, homeExtras }: {
  locale: "en" | "am"; browserKey?: string; homeExtras?: ReactNode;
}) {
  const am = locale === "am";
  const [stage, setStage] = useState<"home" | "search" | "results">("home");
  const [from, setFrom] = useState<Selection | null>(null);
  const [to, setTo] = useState<Selection | null>(null);
  const [selected, setSelected] = useState(0);
  const [review, setReview] = useState<ReviewTarget>();
  const heading = useRef<HTMLHeadingElement>(null);
  const search = useRiderJourney();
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

  if (stage === "home") return <div className="mx-auto grid w-full max-w-3xl gap-8">
    <section className="grid gap-5 rounded-[1.75rem] border border-border bg-card p-5 sm:p-8">
      <Button variant="ghost" onClick={edit} className="-ms-2 w-fit text-sm text-muted-foreground">
        <LocateFixed className="text-[var(--location)]" />{from?.label ?? (am ? "መነሻ ይምረጡ" : "Choose a starting point")}
      </Button>
      <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">{am ? "ወዴት?" : "Where to?"}</h1>
      <Button variant="outline" onClick={edit} className="h-auto min-h-14 justify-between gap-4 rounded-xl bg-background px-4 text-start text-base">
        <span className="flex items-center gap-3"><Search className="text-[var(--location)]" />{am ? "ፌርማታ ወይም አድራሻ ፈልግ" : "Search a terminal or address"}</span>
        <ArrowRight aria-hidden="true" />
      </Button>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-2"><Bus size={18} />{modeName("minibus", am)}</span>
        <span className="inline-flex items-center gap-2"><BusFront size={18} />{modeName("bus", am)}</span>
      </div>
    </section>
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
          onSuccess: (result) => { if (result.items.length) setStage("results"); },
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
          <h2 className="text-xl font-semibold">{am ? "የጉዞ አማራጮች" : "Journey options"}</h2>
          <div className="grid gap-2">
            {search.data?.items.map((journey, index) => {
              const modes = [...new Set(journey.legs.flatMap((leg) => leg.kind === "ride" ? [modeName(leg.transport_mode, am)] : []))];
              return <Button key={index} type="button" variant="outline" aria-pressed={selected === index}
                className="h-auto min-h-14 justify-between gap-2 whitespace-normal px-3 py-2 text-start aria-pressed:border-primary aria-pressed:bg-accent"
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
