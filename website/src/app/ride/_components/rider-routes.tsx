"use client";

import { useState } from "react";
import { ArrowRight, BusFront, Search } from "lucide-react";
import { usePublishedRoutes } from "../_hooks/use-published-routes";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

export function RiderRoutes({ am }: { am: boolean }) {
  const [input, setInput] = useState("");
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState<string | null>(null);
  const query = usePublishedRoutes(q, cursor);
  return <section className="page-enter mx-auto grid w-full max-w-3xl gap-5">
    <div><h1 className="text-3xl font-semibold tracking-tight">{am ? "አዲስን ይወቁ።" : "Explore the city."}</h1><p className="mt-2 text-sm text-muted-foreground">{am ? "የታተሙ መስመሮችና መሳፈሪያዎች።" : "Published routes and places to board."}</p></div>
    <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); setQ(input.trim()); setCursor(null); }}><Input aria-label="Search published routes" placeholder={am ? "ፌርማታ ወይም መድረሻ" : "Terminal or destination"} value={input} onChange={(event) => setInput(event.target.value)} /><Button type="submit" size="icon" className="h-13 w-13 shrink-0 rounded-2xl" aria-label={am ? "ፈልግ" : "Search"}><Search /></Button></form>
    {query.isPending && <p role="status" className="text-sm text-muted-foreground">{am ? "በመጫን ላይ…" : "Loading routes…"}</p>}
    {query.error && <p role="alert" className="text-destructive">{query.error.message}</p>}
    <div className="grid gap-3 sm:grid-cols-2">{query.data?.items.map((route) => <article key={route.route_id} className="grid gap-3 rounded-3xl bg-card p-5">
      <div className="flex items-center gap-3 text-xs text-muted-foreground"><BusFront size={23} className="text-foreground" />{route.subcity}</div>
      <h2 className="font-semibold">{route.terminal_name}<ArrowRight size={16} className="mx-2 inline text-muted-foreground" />{route.destination_name}</h2>
      <p className="text-sm text-muted-foreground">{route.transport_mode === "bus" ? (am ? "አውቶቡስ" : "Bus") : (am ? "ሚኒባስ ታክሲ" : "Minibus taxi")}</p>
      <p className="font-semibold">{route.fare_min_minor === null ? (am ? "ታሪፍ አልታወቀም" : "Fare unknown") : route.fare_min_minor / 100 + (route.fare_max_minor !== null && route.fare_max_minor !== route.fare_min_minor ? "–" + route.fare_max_minor / 100 : "") + " ETB"}</p>
    </article>)}</div>
    {query.data?.items.length === 0 && <p className="py-8 text-center text-muted-foreground">{am ? "መስመር አልተገኘም።" : "No published routes found."}</p>}
    <div className="flex gap-2">{cursor && <Button variant="outline" onClick={() => setCursor(null)}>{am ? "የመጀመሪያ ገጽ" : "First page"}</Button>}{query.data?.next_cursor && <Button variant="outline" onClick={() => setCursor(query.data!.next_cursor)}>{am ? "ቀጣይ" : "Next page"}</Button>}</div>
  </section>;
}
