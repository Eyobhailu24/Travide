"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { request } from "@/api/client";
import type { Page } from "@/api/contracts";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

export function RiderReviews({ target, id }: { target: "route" | "terminal"; id: string }) {
  const client = useQueryClient();
  const [note, setNote] = useState("");
  const [rating, setRating] = useState(5);
  const [selected, setSelected] = useState<string>();
  const [reason, setReason] = useState("");
  const [cursor, setCursor] = useState<string | null>(null);
  const params = new URLSearchParams({ target_kind: target, target_id: id });
  if (cursor) params.set("cursor", cursor);
  const result = useQuery({ queryKey: ["ride-reviews", id, cursor], queryFn: () => request<Page<{id: string; rating: number; note: string; is_mine: boolean}>>(`/api/ride/reviews?${params}`) });
  const save = useMutation({ mutationFn: ({ action, targetId }: { action: "save" | "withdraw" | "report" | "report-review"; targetId?: string }) => {
    if (action === "report" || action === "report-review") return request("/api/ride/reports", { method: "POST", body: JSON.stringify({
      target_kind: action === "report-review" ? "review" : target, target_id: targetId || id, reason: reason || "Please review this content.",
    }) });
    if (action === "withdraw") return request(`/api/ride/reviews/${targetId}`, { method: "DELETE" });
    return request(selected ? `/api/ride/reviews/${selected}` : "/api/ride/reviews", { method: selected ? "PATCH" : "POST",
      body: JSON.stringify(selected ? { rating, note } : { rating, note, target_kind: target, target_id: id }) });
  }, onSuccess: () => { setNote(""); setSelected(undefined); void client.invalidateQueries({ queryKey: ["ride-reviews", id] }); } });
  return <div className="grid gap-2 pt-3 text-sm">
    <div className="flex flex-wrap gap-2">{[1, 2, 3, 4, 5].map((value) => <Button key={value} size="sm" variant={rating === value ? "default" : "outline"} onClick={() => setRating(value)}>{value}</Button>)}</div>
    <Input aria-label="Review" placeholder="Add a review" value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} />
    <Button variant="outline" disabled={save.isPending} onClick={() => save.mutate({ action: "save" })}>{selected ? "Save review" : "Post review"}</Button>
    {result.data?.items.map((row) => <div key={row.id} className="border-t py-2"><p>{row.rating}/5 · {row.note}</p>
      {row.is_mine ? <><Button variant="link" onClick={() => { setSelected(row.id); setRating(row.rating); setNote(row.note); }}>Edit</Button>
        <Button variant="link" onClick={() => save.mutate({ action: "withdraw", targetId: row.id })}>Withdraw</Button></> :
        <Button variant="link" onClick={() => save.mutate({ action: "report-review", targetId: row.id })}>Report review</Button>}</div>)}
    {result.data?.next_cursor && <div className="flex gap-2"><Button variant="outline" onClick={() => setCursor(null)}>First page</Button>
      <Button variant="outline" onClick={() => setCursor(result.data?.next_cursor ?? null)}>Next</Button></div>}
    <div className="flex gap-2"><Input aria-label="Report a change" placeholder="Report a change" value={reason} onChange={(event) => setReason(event.target.value)} />
      <Button variant="outline" disabled={reason.trim().length < 3} onClick={() => save.mutate({ action: "report" })}>Send</Button></div>
    {save.error && <span className="text-destructive" role="alert">{save.error.message}</span>}
    {save.isSuccess && <span role="status">Saved.</span>}
  </div>;
}
