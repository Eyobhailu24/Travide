"use client";
import { createRequestKey } from "@/api/request-key";
import { useStrings } from "@/i18n/locale-provider";

import { useState } from "react";

import { useValidTablePage } from "../../_hooks/use-valid-table-page";
import { useTableState } from "../../_hooks/use-table-state";
import { TablePagination } from "../../_components/table-pagination";
import { ConfirmAction } from "../../_components/confirm-action";
import type { BoardingLocation, TransferLink } from "@/api/contracts";
import {
  useTransferLinks,
  useWriteTransfer,
} from "../_hooks/use-transfer-links";
import { LocationField } from "./location-field";
import { Alert, AlertDescription } from "./ui/alert";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";

export function TransferManager({ canDelete }: { canDelete: boolean }) {
  const { t: tr, locale: uiLocale } = useStrings();

  const { state, change } = useTableState("-updated_at");
  const [editing, setEditing] = useState<TransferLink>();
  const [deleting, setDeleting] = useState<TransferLink>();
  const [requestKey, setRequestKey] = useState(() => createRequestKey());
  const [from, setFrom] = useState<BoardingLocation | null>(null);
  const [to, setTo] = useState<BoardingLocation | null>(null);
  const [distance, setDistance] = useState("");
  const [seconds, setSeconds] = useState("");
  const [instructions, setInstructions] = useState("");
  const links = useTransferLinks(state);
  useValidTablePage(
    state.page,
    links.isPlaceholderData ? undefined : links.data?.page,
    change,
  );
  const write = useWriteTransfer();
  const same = from && to && from.id === to.id;
  const ready =
    (editing || (from && to && !same)) &&
    /^\d+$/.test(distance) &&
    Number(distance) >= 1 &&
    Number(distance) <= 2000 &&
    (!seconds ||
      (/^\d+$/.test(seconds) &&
        Number(seconds) >= 1 &&
        Number(seconds) <= 3600)) &&
    instructions.trim().length >= 3;

  function reset(next?: TransferLink) {
    setEditing(next);
    setRequestKey(createRequestKey());
    setFrom(next?.from_location ?? null);
    setTo(next?.to_location ?? null);
    setDistance(next ? String(next.distance_m) : "");
    setSeconds(next?.duration_seconds ? String(next.duration_seconds) : "");
    setInstructions(next?.instructions ?? "");
  }

  return (
    <section className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">
        {tr("Verified transfers")}
      </h1>
      <div className="flex flex-wrap gap-3">
        <Input
          aria-label={tr("Search walking instructions")}
          className="max-w-md"
          placeholder={tr("Search walking instructions…")}
          defaultValue={state.q}
          onKeyDown={(e) => {
            if (e.key === "Enter") change({ q: e.currentTarget.value.trim() });
          }}
        />
        <Button
          variant="outline"
          onClick={() =>
            change({
              sort: state.sort === "distance_m" ? "-distance_m" : "distance_m",
            })
          }
        >
          {tr("Sort by distance")}
        </Button>
        <Button
          variant="ghost"
          onClick={() =>
            change({
              sort: state.sort === "updated_at" ? "-updated_at" : "updated_at",
            })
          }
        >
          {tr("Sort by updated")}
        </Button>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[.85fr_1.15fr]">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>
              {editing ? tr("Edit walking link") : tr("Add walking link")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="grid gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (!ready) return;
                const details = {
                  distance_m: Number(distance),
                  duration_seconds: seconds ? Number(seconds) : null,
                  instructions: instructions.trim(),
                };
                if (editing)
                  write.mutate(
                    {
                      kind: "edit",
                      id: editing.id,
                      version: editing.version,
                      details,
                    },
                    { onSuccess: () => reset() },
                  );
                else if (from && to)
                  write.mutate(
                    {
                      kind: "create",
                      from: from.id,
                      to: to.id,
                      details,
                      requestKey,
                    },
                    { onSuccess: () => reset() },
                  );
              }}
            >
              {editing ? (
                <p className="text-sm font-medium">
                  {editing.from_location.name} → {editing.to_location.name}
                </p>
              ) : (
                <>
                  <LocationField name="from" value={from} change={setFrom} />
                  <LocationField name="to" value={to} change={setTo} />
                </>
              )}
              {same && (
                <p className="text-sm text-muted-foreground">
                  {tr("Transfers at a single stop link automatically.")}
                </p>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="distance">{tr("Walk distance (m)")}</Label>
                  <Input
                    id="distance"
                    inputMode="numeric"
                    value={distance}
                    onChange={(event) => setDistance(event.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="seconds">
                    {tr("Time in seconds (optional)")}
                  </Label>
                  <Input
                    id="seconds"
                    inputMode="numeric"
                    value={seconds}
                    onChange={(event) => setSeconds(event.target.value)}
                  />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="instructions">
                  {tr("Verified walking instructions")}
                </Label>
                <Textarea
                  id="instructions"
                  maxLength={400}
                  rows={3}
                  value={instructions}
                  onChange={(event) => setInstructions(event.target.value)}
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={!ready || write.isPending}>
                  {editing ? tr("Save changes") : tr("Create link")}
                </Button>
                {editing && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => reset()}
                  >
                    {tr("Cancel")}
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>{tr("Walking links")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {write.isError && (
              <Alert variant="destructive">
                <AlertDescription>{write.error.message}</AlertDescription>
              </Alert>
            )}
            {links.isError && (
              <Alert variant="destructive">
                <AlertDescription>{links.error.message}</AlertDescription>
              </Alert>
            )}
            {links.isPending && (
              <p className="text-sm text-muted-foreground">
                {tr("Loading walking links…")}
              </p>
            )}
            {links.data?.items.length === 0 && (
              <p className="text-sm text-muted-foreground">
                {tr("No walking links yet.")}
              </p>
            )}
            <ul className="divide-y divide-border">
              {links.data?.items.map((link) => (
                <li key={link.id} className="space-y-2 py-3 first:pt-0">
                  <p className="font-medium">
                    {link.from_location.name} → {link.to_location.name}
                  </p>
                  <p className="break-words text-sm text-muted-foreground">
                    {link.distance_m} {tr("m ·")}
                    {link.instructions}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={write.isPending || link.available === false}
                      onClick={() => {
                        write.reset();
                        reset(link);
                      }}
                    >
                      {tr("Edit")}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={!canDelete || write.isPending}
                      onClick={() => {
                        write.reset();
                        setDeleting(link);
                      }}
                    >
                      {tr("Delete")}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
            {links.data && (
              <TablePagination
                page={links.data.page}
                pageCount={links.data.page_count}
                total={links.data.total}
                pageSize={links.data.page_size}
                pending={links.isFetching}
                change={change}
              />
            )}
            <ConfirmAction
              open={Boolean(deleting)}
              onOpenChange={(open) => {
                if (!open) setDeleting(undefined);
              }}
              title={tr("Delete walking link?")}
              description={tr(
                "This deletion is permanent. Linked records will block deletion.",
              )}
              pending={write.isPending}
              error={write.error?.message}
              onConfirm={() => {
                if (deleting)
                  write.mutate(
                    {
                      kind: "delete",
                      id: deleting.id,
                      version: deleting.version,
                    },
                    {
                      onSuccess: () => {
                        setDeleting(undefined);
                        if (editing?.id === deleting.id) reset();
                      },
                    },
                  );
              }}
            />
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
