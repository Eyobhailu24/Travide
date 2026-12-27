"use client";
import { useStrings } from "@/i18n/locale-provider";
import type { Revision } from "@/api/contracts";
import type { usePublishedBaseline } from "../_hooks/use-review";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";

type Baseline = NonNullable<ReturnType<typeof usePublishedBaseline>["data"]>;

export function PublishedComparison({
  published,
  proposed,
}: {
  published: Baseline;
  proposed: Revision;
}) {
  const { t: tr, locale: uiLocale } = useStrings();

  const names = (snapshot: Baseline) =>
    `${snapshot.terminal_name} → ${snapshot.destination_name}`;
  const fare = (snapshot: Baseline) =>
    snapshot.fare_min_minor === null
      ? "Unknown"
      : `${snapshot.fare_min_minor / 100}${snapshot.fare_max_minor === null ? "" : `–${snapshot.fare_max_minor / 100}`} ETB`;
  const hours = (snapshot: Baseline) =>
    snapshot.service_windows
      .map(
        (window) =>
          `${window.days.join(", ")} · ${window.opens.slice(0, 5)}–${window.closes.slice(0, 5)}`,
      )
      .join("; ") || "Unknown";
  const samePoints =
    JSON.stringify(published.points) === JSON.stringify(proposed.points);
  const rows = (
    [
      ["Route", names(published), names(proposed)],
      ["Transport", published.transport_mode, proposed.transport_mode],
      ["Subcity", published.subcity, proposed.subcity],
      ["Full fare", fare(published), fare(proposed)],
      ["Service hours", hours(published), hours(proposed)],
      ["Guider notes", published.notes, proposed.notes],
      [
        "Photo",
        "Published photo",
        published.photo_id === proposed.photo_id
          ? "Published photo"
          : "Updated photo",
      ],
    ] as const
  ).filter(([, from, to]) => from !== to);
  const faresChanged =
    JSON.stringify(published.segment_fares) !==
    JSON.stringify(proposed.segment_fares);
  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle>{tr("Changes from the published route")}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm">
        {rows.map(([label, from, to]) => (
          <div
            key={label}
            className="grid gap-1 border-b pb-3 sm:grid-cols-[9rem_1fr_1fr]"
          >
            <p className="font-medium">{tr(label)}</p>
            <p className="text-muted-foreground">{from || "None"}</p>
            <p>{to || "None"}</p>
          </div>
        ))}
        {!samePoints && (
          <div>
            <p className="font-medium">{tr("Published route points")}</p>
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              {published.points.map((point, index) => (
                <li key={index}>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${point.latitude},${point.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary underline"
                  >
                    {point.name || "Waypoint"}
                  </a>
                  {point.road_side ? ` · ${point.road_side} side` : ""}
                </li>
              ))}
            </ol>
          </div>
        )}
        {faresChanged && (
          <p>
            {tr(
              "Segment fares changed. Check the proposed fare table before approval.",
            )}
          </p>
        )}
        {!rows.length && samePoints && !faresChanged && (
          <p className="text-muted-foreground">
            {tr("No field differences found.")}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
