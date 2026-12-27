import type { BoardingLocation, RoutePoint } from "@/api/contracts";

export type Coordinates = { latitude: number; longitude: number };
export type Endpoint = { location_id: string } | { coordinates: Coordinates };
export type Selection = { label: string; point: Endpoint };
export type Fare = { min_minor: number; max_minor: number };
export type WalkLeg = {
  kind: "walk"; purpose: "access" | "transfer" | "egress";
  origin: Coordinates; destination: Coordinates;
  instructions: string | null; distance_m: number | null; duration_seconds: number | null;
  verification: "google" | "field_verified" | "unavailable";
};
export type RideLeg = {
  kind: "ride"; route_id: string; transport_mode: "bus" | "minibus";
  board: BoardingLocation; exit: BoardingLocation; route_destination: string; points: RoutePoint[];
  fare: Fare | null; reported_availability: "within_reported_hours" | "outside_reported_hours" | "hours_unknown";
  service_windows: { days: string[]; opens: string; closes: string }[];
};
export type Journey = { transfers: number; total_fare: Fare | null; legs: (RideLeg | WalkLeg)[] };
export type JourneyResult = {
  items: Journey[];
  reason: "no_boarding_near_origin" | "no_boarding_near_destination" | "no_verified_connection" | "same_location" | null;
};
export type ReviewTarget = { target: "route" | "terminal"; id: string };

export function formatFare(fare: Fare | null, unavailable: string) {
  if (!fare) return unavailable;
  const low = (fare.min_minor / 100).toLocaleString("en-ET");
  const high = (fare.max_minor / 100).toLocaleString("en-ET");
  return low === high ? low + " ETB" : low + "–" + high + " ETB";
}
