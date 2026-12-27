"use client";

import { useState } from "react";

import type { BoardingLocation, TransferLink } from "@/api/contracts";
import { useTransferLinks, useWriteTransfer } from "../_hooks/use-transfer-links";
import { LocationField } from "./location-field";
import { Alert, AlertDescription } from "./ui/alert";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";

export function TransferManager() {
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const [editing, setEditing] = useState<TransferLink>();
  const [archiving, setArchiving] = useState<string>();
  const [from, setFrom] = useState<BoardingLocation | null>(null);
  const [to, setTo] = useState<BoardingLocation | null>(null);
  const [distance, setDistance] = useState("");
  const [seconds, setSeconds] = useState("");
  const [instructions, setInstructions] = useState("");
  const links = useTransferLinks(cursors[cursors.length - 1]);
  const write = useWriteTransfer();
  const same = from && to && from.id === to.id;
  const ready = (editing || (from && to && !same)) && /^\d+$/.test(distance) && Number(distance) >= 1 &&
    Number(distance) <= 2000 && (!seconds || (/^\d+$/.test(seconds) && Number(seconds) >= 1 && Number(seconds) <= 3600)) && instructions.trim().length >= 3;

  function reset(next?: TransferLink) {
    setEditing(next);
    setFrom(next?.from_location ?? null);
    setTo(next?.to_location ?? null);
    setDistance(next ? String(next.distance_m) : "");
    setSeconds(next?.duration_seconds ? String(next.duration_seconds) : "");
    setInstructions(next?.instructions ?? "");
  }

  return <section className="space-y-6">
    <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Verified transfers</h1>
    <div className="grid items-start gap-5 lg:grid-cols-[.85fr_1.15fr]">
      <Card className="shadow-none"><CardHeader><CardTitle>{editing ? "Edit walking link" : "Add walking link"}</CardTitle></CardHeader>
        <CardContent>
          <form className="grid gap-4" onSubmit={(event) => {
            event.preventDefault();
            if (!ready) return;
            const details = { distance_m: Number(distance), duration_seconds: seconds ? Number(seconds) : null, instructions: instructions.trim() };
            if (editing) write.mutate({ kind: "edit", id: editing.id, version: editing.version, details }, { onSuccess: () => reset() });
            else if (from && to) write.mutate({ kind: "create", from: from.id, to: to.id, details }, { onSuccess: () => reset() });
          }}>
            {editing ? <p className="text-sm font-medium">{editing.from_location.name} → {editing.to_location.name}</p> : <>
              <LocationField name="from" value={from} change={setFrom} />
              <LocationField name="to" value={to} change={setTo} />
            </>}
            {same && <p className="text-sm text-muted-foreground">Transfers at a single stop link automatically.</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-2"><Label htmlFor="distance">Walk distance (m)</Label>
                <Input id="distance" inputMode="numeric" value={distance} onChange={(event) => setDistance(event.target.value)} /></div>
              <div className="grid gap-2"><Label htmlFor="seconds">Time in seconds (optional)</Label>
                <Input id="seconds" inputMode="numeric" value={seconds} onChange={(event) => setSeconds(event.target.value)} /></div>
            </div>
            <div className="grid gap-2"><Label htmlFor="instructions">Verified walking instructions</Label>
              <Textarea id="instructions" maxLength={400} rows={3} value={instructions} onChange={(event) => setInstructions(event.target.value)} /></div>
            <div className="flex gap-2"><Button type="submit" disabled={!ready || write.isPending}>{editing ? "Save changes" : "Create link"}</Button>
              {editing && <Button type="button" variant="outline" onClick={() => reset()}>Cancel</Button>}
            </div>
          </form>
        </CardContent>
      </Card>
      <Card className="shadow-none"><CardHeader><CardTitle>Walking links</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {write.isError && <Alert variant="destructive"><AlertDescription>{write.error.message}</AlertDescription></Alert>}
          {links.isError && <Alert variant="destructive"><AlertDescription>{links.error.message}</AlertDescription></Alert>}
          {links.isPending && <p className="text-sm text-muted-foreground">Loading walking links…</p>}
          {links.data?.items.length === 0 && <p className="text-sm text-muted-foreground">No walking links yet.</p>}
          <ul className="divide-y divide-border">
            {links.data?.items.map((link) => <li key={link.id} className="space-y-2 py-3 first:pt-0">
              <p className="font-medium">{link.from_location.name} → {link.to_location.name}</p>
              <p className="break-words text-sm text-muted-foreground">{link.distance_m} m · {link.instructions}</p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => { write.reset(); reset(link); }}>Edit</Button>
                {archiving === link.id ? <>
                  <Button type="button" variant="destructive" size="sm" disabled={write.isPending} onClick={() =>
                    write.mutate({ kind: "archive", id: link.id }, { onSuccess: () => { setArchiving(undefined); if (editing?.id === link.id) reset(); } })}>Confirm archive</Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setArchiving(undefined)}>Cancel</Button>
                </> : <Button type="button" variant="ghost" size="sm" onClick={() => setArchiving(link.id)}>Archive</Button>}
              </div>
            </li>)}
          </ul>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" disabled={cursors.length < 2 || links.isPlaceholderData}
              onClick={() => setCursors((stack) => stack.slice(0, -1))}>Previous</Button>
            <Button type="button" variant="outline" size="sm" disabled={!links.data?.next_cursor || links.isPlaceholderData}
              onClick={() => { const next = links.data?.next_cursor; if (next) setCursors([...cursors, next]); }}>Next</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  </section>;
}
