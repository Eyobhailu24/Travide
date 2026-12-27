"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CircleDot, MapPin, LocateFixed } from "lucide-react";
import { useBoardingOptions } from "../_hooks/use-boarding-options";
import type { Selection } from "../journey-types";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

function newSession() { return globalThis.crypto?.randomUUID?.() ?? ""; }

export function BoardingField({ label, selection, choose, language, origin = false }: {
  label: string; selection: Selection | null; choose: (value: Selection | null) => void;
  language: "en" | "am"; origin?: boolean;
}) {
  const am = language === "am";
  const fieldId = useId();
  const [input, setInput] = useState("");
  const [session, setSession] = useState("");
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const revision = useRef(0);
  const chooseRef = useRef(choose);
  useEffect(() => { chooseRef.current = choose; }, [choose]);
  useEffect(() => { setSession(newSession()); }, []);
  const { stops, places, resolve, ready } = useBoardingOptions(input, session, language, !selection);

  const currentLocation = am ? "አሁን ያሉበት" : "Current location";
  const locationError = am ? "አካባቢዎን ማግኘት አልተቻለም። ፌርማታ ወይም አድራሻ ይምረጡ።" : "Location unavailable. Choose a stop or address.";

  useEffect(() => {
    if (!origin || revision.current !== 0 || !navigator.permissions || !navigator.geolocation) return;
    let active = true;
    const currentRevision = revision.current;
    void navigator.permissions.query({ name: "geolocation" }).then(({ state }) => {
      if (state !== "granted" || !active || revision.current !== currentRevision || selection) return;
      navigator.geolocation.getCurrentPosition(({ coords }) => {
        if (active && revision.current === currentRevision) chooseRef.current({
          label: currentLocation, point: { coordinates: { latitude: coords.latitude, longitude: coords.longitude } },
        });
      }, () => undefined, { timeout: 8_000, maximumAge: 60_000 });
    }).catch(() => undefined);
    return () => { active = false; };
  }, [origin, currentLocation, selection]);

  function select(value: Selection | null) {
    revision.current++;
    setInput("");
    setError("");
    setLocating(false);
    setSession(newSession());
    resolve.reset();
    choose(value);
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) { setError(locationError); return; }
    const id = ++revision.current;
    setLocating(true);
    setError("");
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (id === revision.current) select({
        label: currentLocation, point: { coordinates: { latitude: coords.latitude, longitude: coords.longitude } },
      });
    }, () => {
      if (id === revision.current) { setLocating(false); setError(locationError); }
    }, { timeout: 10_000, maximumAge: 60_000 });
  }

  const Icon = origin ? CircleDot : MapPin;
  return <div className="grid gap-2">
    <label htmlFor={fieldId} className="flex items-center gap-2 text-sm font-semibold"><Icon size={16} className="text-[var(--location)]" />{label}</label>
    {selection ? <Button id={fieldId} variant="outline" className="h-auto min-h-12 justify-between whitespace-normal px-3 text-start"
      onClick={() => select(null)}><span>{selection.label}</span><span className="text-xs text-primary">{am ? "ቀይር" : "Change"}</span></Button>
    : <>
      <Input id={fieldId} placeholder={am ? "ፌርማታ ወይም አድራሻ" : "Terminal or address"} value={input} maxLength={120}
        className="h-12 bg-card" onChange={(event) => {
          revision.current++; setLocating(false); setError(""); resolve.reset(); setInput(event.target.value);
        }} />
      {origin && <Button type="button" size="sm" variant="ghost" className="w-fit text-primary" disabled={locating} onClick={useCurrentLocation}>
        <LocateFixed />{locating ? (am ? "በመፈለግ ላይ…" : "Finding location…") : currentLocation}
      </Button>}
      {ready && <div className="grid gap-1" aria-live="polite">
        {stops.data?.items.map((item) => <Button key={item.id} variant="outline" className="h-auto min-h-11 justify-start whitespace-normal text-start"
          onClick={() => select({ label: item.name, point: { location_id: item.id } })}><MapPin />{item.name}</Button>)}
        {places.data?.items.map((place) => <Button key={place.id} variant="ghost" className="h-auto min-h-11 justify-start whitespace-normal text-start"
          onClick={() => {
            const id = ++revision.current;
            setLocating(false);
            resolve.mutate(place, { onSuccess: (coordinates) => {
              if (revision.current === id) select({ label: place.label, point: { coordinates } });
            } });
          }}><MapPin />{place.label}</Button>)}
        {!!places.data?.items.length && <span className="text-xs text-muted-foreground">Google Maps</span>}
        {stops.isSuccess && !stops.data.items.length && !places.isFetching && !places.data?.items.length &&
          <p className="text-sm text-muted-foreground">{am ? "ተዛማጅ ቦታ አልተገኘም።" : "No matching locations."}</p>}
      </div>}
    </>}
    {(error || resolve.error || (ready && stops.error)) && <p role="alert" className="text-sm text-destructive">{error || resolve.error?.message || stops.error?.message}</p>}
  </div>;
}
