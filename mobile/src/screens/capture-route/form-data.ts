import type { PointKind, Revision, RouteDraft, ServiceWindow, TransportMode } from "../../api/contracts";

export type PointField = { latitude: string; longitude: string; kind: PointKind; name: string; landmark: string; road_side: "left" | "right" | null; boarding_location_id?: string | null };
export type FareField = { board: string; exit: string; minimum: string; maximum: string };
export type CaptureForm = {
  mode: TransportMode; terminal: string; destination: string; subcity: string; fareMin: string; fareMax: string;
  opens: string; closes: string; days: string[]; notes: string; points: PointField[];
  segmentFares: FareField[];
};

export const week = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

export function emptyPoint(kind: PointKind): PointField {
  return { latitude: "", longitude: "", kind, name: "", landmark: "", road_side: null };
}

export function formFromRevision(revision?: Revision): CaptureForm {
  const window = revision?.service_windows[0];
  return {
    mode: revision?.transport_mode ?? "minibus", terminal: revision?.terminal_name ?? "",
    destination: revision?.destination_name ?? "", subcity: revision?.subcity ?? "",
    fareMin: revision?.fare_min_minor == null ? "" : String(revision.fare_min_minor / 100),
    fareMax: revision?.fare_max_minor == null ? "" : String(revision.fare_max_minor / 100),
    opens: window?.opens.slice(0, 5) ?? "", closes: window?.closes.slice(0, 5) ?? "", days: window?.days ?? [],
    notes: revision?.notes ?? "",
    segmentFares: revision?.segment_fares?.map((fare) => ({ board: String(fare.boarding_index + 1), exit: String(fare.exit_index + 1),
      minimum: String(fare.fare_min_minor / 100), maximum: fare.fare_max_minor === null ? "" : String(fare.fare_max_minor / 100) })) ?? [],
    points: revision?.points.map((point) => ({ ...point, latitude: String(point.latitude), longitude: String(point.longitude) }))
      ?? [emptyPoint("terminal"), emptyPoint("terminal")],
  };
}

function coordinate(value: string, maximum: number, label: string) {
  const number = Number(value);
  if (!value.trim() || !/^-?\d+(\.\d+)?$/.test(value.trim()) || !Number.isFinite(number) || Math.abs(number) > maximum) {
    throw new Error(`Enter a valid ${label} for every route point.`);
  }
  return number;
}

function amount(value: string) {
  if (!value.trim()) return null;
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(value.trim())) throw new Error("Enter fares in birr with up to two decimal places.");
  return Math.round(Number(value) * 100);
}

export function draftFromForm(form: CaptureForm, photoId: string | null, previous?: Revision): RouteDraft {
  const terminal = form.terminal.trim();
  const destination = form.destination.trim();
  const subcity = form.subcity.trim();
  if ([terminal, destination, subcity].some((value) => value.length < 2)) throw new Error("Enter the terminal, destination and subcity.");
  const fareMin = amount(form.fareMin);
  const fareMax = amount(form.fareMax);
  if (fareMax !== null && (fareMin === null || fareMax < fareMin)) throw new Error("The maximum fare must be at least the minimum.");
  const seen = new Set<string>();
  const segmentFares = form.segmentFares.map((fare) => {
    const board = Number(fare.board) - 1;
    const exit = Number(fare.exit) - 1;
    const key = `${board}:${exit}`;
    const min = amount(fare.minimum);
    const max = amount(fare.maximum);
    if (!Number.isInteger(board) || !Number.isInteger(exit) || board < 0 || exit <= board || exit >= form.points.length ||
        [board, exit].some((index) => form.points[index].kind === "waypoint") || seen.has(key)) {
      throw new Error("Each segment fare needs its own pair of boarding points in route order.");
    }
    if (min === null || (max !== null && max < min)) throw new Error("Enter a valid fare for each segment.");
    seen.add(key);
    return { boarding_index: board, exit_index: exit, fare_min_minor: min, fare_max_minor: max };
  });
  const serviceWindows: ServiceWindow[] = [];
  if (form.opens || form.closes || form.days.length) {
    const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
    if (!time.test(form.opens) || !time.test(form.closes) || form.opens === form.closes || !form.days.length) {
      throw new Error("Choose service days and enter different times in HH:MM format.");
    }
    serviceWindows.push({ days: form.days, opens: form.opens, closes: form.closes });
  }
  return {
    transport_mode: form.mode, terminal_name: terminal, destination_name: destination, subcity,
    fare_min_minor: fareMin, fare_max_minor: fareMax, notes: form.notes.trim(), photo_id: photoId,
    segment_fares: segmentFares,
    service_windows: [...serviceWindows, ...(previous?.service_windows.slice(1) ?? [])],
    points: form.points.map((point, index) => ({
      ...point, latitude: coordinate(point.latitude, 90, "latitude"), longitude: coordinate(point.longitude, 180, "longitude"),
      name: index === 0 ? terminal : index === form.points.length - 1 ? destination : point.name.trim(),
    })),
  };
}
