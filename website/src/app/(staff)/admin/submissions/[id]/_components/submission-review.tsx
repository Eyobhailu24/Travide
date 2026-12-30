"use client";
import { useStrings } from "@/i18n/locale-provider";

import { ArrowLeft, MapPin } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  useDeleteRoute,
  usePublishedBaseline,
  useReview,
  useRevision,
} from "../_hooks/use-review";
import { ConfirmAction } from "../../../_components/confirm-action";
import { PublishedComparison } from "./published-comparison";
import { Alert, AlertDescription } from "./ui/alert";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Label } from "./ui/label";
import { Skeleton } from "./ui/skeleton";
import { Textarea } from "./ui/textarea";

const labels = {
  draft: "Draft",
  pending: "Pending review",
  changes_requested: "Changes requested",
  approved: "Approved",
  discarded: "Discarded",
};
const number = new Intl.NumberFormat("en-ET", { maximumFractionDigits: 2 });

export function SubmissionReview({
  id,
  canDelete,
}: {
  id: string;
  canDelete: boolean;
}) {
  const { t: tr, locale: uiLocale } = useStrings();

  const query = useRevision(id);
  const review = useReview(id);
  const router = useRouter();
  const remove = useDeleteRoute();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [note, setNote] = useState("");
  const item = query.data;
  const baseline = usePublishedBaseline(id, Boolean(item));

  return (
    <section className="space-y-6">
      <Button asChild variant="ghost" className="-ml-3">
        <Link href="/admin/submissions">
          <ArrowLeft /> {tr("Submissions")}
        </Link>
      </Button>
      {query.isPending && (
        <Skeleton
          className="h-48 rounded-xl"
          aria-label={tr("Loading submission")}
        />
      )}
      {query.isError && (
        <Alert variant="destructive">
          <AlertDescription>{query.error.message}</AlertDescription>
        </Alert>
      )}
      {item && (
        <>
          <header className="space-y-3">
            <Badge variant="secondary">{labels[item.status]}</Badge>
            <h1 className="text-3xl font-semibold tracking-tight">
              {item.terminal_name} → {item.destination_name}
            </h1>
            <p className="text-sm text-muted-foreground">
              <span className="capitalize">{item.transport_mode}</span> ·{" "}
              {item.subcity}
            </p>
          </header>
          {baseline.data && (
            <PublishedComparison published={baseline.data} proposed={item} />
          )}
          {baseline.error && (
            <Alert variant="destructive">
              <AlertDescription>{baseline.error.message}</AlertDescription>
            </Alert>
          )}
          <div className="grid items-start gap-5 lg:grid-cols-[1.35fr_1fr]">
            <Card className="shadow-none">
              <CardHeader>
                <CardTitle>{tr("Route points")}</CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="divide-y divide-border">
                  {item.points.map((point, index) => (
                    <li
                      key={`${point.latitude},${point.longitude},${index}`}
                      className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0"
                    >
                      <div>
                        <p className="font-medium">
                          {index + 1}. {point.name || "Waypoint"}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {tr(point.kind.replaceAll("_", " "))}
                          {point.road_side ? ` · ${point.road_side} side` : ""}
                          {point.landmark ? ` · ${point.landmark}` : ""}
                        </p>
                      </div>
                      <Button
                        asChild
                        variant="ghost"
                        size="icon"
                        className="shrink-0"
                      >
                        <a
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Open point ${index + 1} in Google Maps`}
                          href={`https://www.google.com/maps/search/?api=1&query=${point.latitude},${point.longitude}`}
                        >
                          <MapPin />
                        </a>
                      </Button>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
            <Card className="shadow-none">
              <CardHeader>
                <CardTitle>{tr("Field details")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {item.photo_id && (
                  <img
                    src={`/api/staff/terminal-photos/${item.photo_id}`}
                    alt={tr("Guider photo of the terminal")}
                    className="aspect-video w-full rounded-lg bg-muted object-cover"
                  />
                )}
                <dl className="grid gap-3 text-sm">
                  <div>
                    <dt className="font-medium">{tr("Fare")}</dt>
                    <dd className="text-muted-foreground">
                      {item.fare_min_minor === null
                        ? tr("Unknown")
                        : `${number.format(item.fare_min_minor / 100)}${item.fare_max_minor === null ? "" : `–${number.format(item.fare_max_minor / 100)}`} ETB`}
                    </dd>
                  </div>
                  {!!item.segment_fares?.length && (
                    <div>
                      <dt className="font-medium">
                        {tr("Fares between points")}
                      </dt>
                      {item.segment_fares.map((fare) => (
                        <dd
                          key={`${fare.boarding_index}:${fare.exit_index}`}
                          className="text-muted-foreground"
                        >
                          {item.points[fare.boarding_index].name} →{" "}
                          {item.points[fare.exit_index].name}:{" "}
                          {number.format(fare.fare_min_minor / 100)}
                          {fare.fare_max_minor !== null &&
                            `–${number.format(fare.fare_max_minor / 100)}`}{" "}
                          {tr("ETB")}
                        </dd>
                      ))}
                    </div>
                  )}
                  <div>
                    <dt className="font-medium">{tr("Service hours")}</dt>
                    <dd className="text-muted-foreground">
                      {item.service_windows.length
                        ? item.service_windows.map((window, index) => (
                            <p key={index}>
                              {window.days.join(", ")} ·{" "}
                              {window.opens.slice(0, 5)}–
                              {window.closes.slice(0, 5)}
                            </p>
                          ))
                        : tr("Unknown")}
                    </dd>
                  </div>
                  {item.notes && (
                    <div>
                      <dt className="font-medium">{tr("Guider notes")}</dt>
                      <dd className="whitespace-pre-wrap text-muted-foreground">
                        {item.notes}
                      </dd>
                    </div>
                  )}
                  {item.review_note && (
                    <div>
                      <dt className="font-medium">{tr("Reviewer notes")}</dt>
                      <dd className="whitespace-pre-wrap text-muted-foreground">
                        {item.review_note}
                      </dd>
                    </div>
                  )}
                </dl>
              </CardContent>
            </Card>
          </div>
          {review.isError && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{review.error.message}</AlertDescription>
            </Alert>
          )}
          {review.isSuccess && (
            <p role="status" className="text-sm font-medium text-primary">
              {item.status === "approved"
                ? tr("Route published.")
                : item.status === "discarded"
                  ? tr("Submission rejected.")
                  : tr("Changes requested.")}
            </p>
          )}
          {remove.error && (
            <Alert variant="destructive">
              <AlertDescription>{remove.error.message}</AlertDescription>
            </Alert>
          )}
          {canDelete && (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={remove.isPending}
                onClick={() => setConfirmDelete(true)}
              >
                {tr("Delete route")}
              </Button>
              <ConfirmAction
                open={confirmDelete}
                onOpenChange={setConfirmDelete}
                title={tr("Delete this route?")}
                description={tr(
                  "This deletion is permanent. Linked records will block deletion.",
                )}
                pending={remove.isPending}
                error={remove.error?.message}
                onConfirm={() =>
                  remove.mutate(
                    {
                      routeId: item.route_id,
                      revisionId: item.id,
                      version: item.version,
                    },
                    {
                      onSuccess: () => router.replace("/admin/submissions"),
                    },
                  )
                }
              />
            </>
          )}
          {item.status === "pending" && (
            <form
              className="max-w-xl space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (note.trim().length >= 3)
                  review.mutate({
                    action: "request-changes",
                    version: item.version,
                    note,
                  });
              }}
            >
              <Label htmlFor="review-note">{tr("Review note")}</Label>
              <Textarea
                id="review-note"
                rows={3}
                maxLength={1500}
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  disabled={review.isPending}
                  onClick={() =>
                    review.mutate({ action: "approve", version: item.version })
                  }
                >
                  {tr("Approve and publish")}
                </Button>
                <Button
                  type="submit"
                  variant="outline"
                  disabled={review.isPending || note.trim().length < 3}
                >
                  {tr("Request changes")}
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={review.isPending || note.trim().length < 3}
                  onClick={() =>
                    review.mutate({
                      action: "reject",
                      version: item.version,
                      note,
                    })
                  }
                >
                  {tr("Reject")}
                </Button>
              </div>
            </form>
          )}
        </>
      )}
    </section>
  );
}
