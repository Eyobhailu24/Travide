import { request } from "./client";
import type {
  Coordinate,
  Page,
  PointKind,
  RoutePoint,
  ServiceWindow,
  TransportMode,
} from "./contracts";

export type BoardingLocation = Coordinate & {
  id: string;
  name: string;
  kind: Exclude<PointKind, "waypoint">;
  landmark: string;
  road_side: "left" | "right" | null;
};
export type JourneyEndpoint =
  { location_id: string } | { coordinates: Coordinate };
export type FareEstimate = {
  currency: "ETB";
  min_minor: number;
  max_minor: number;
};
export type WalkLeg = {
  kind: "walk";
  purpose: "access" | "transfer" | "egress";
  origin: Coordinate;
  destination: Coordinate;
  distance_m: number | null;
  duration_seconds: number | null;
  verification: "google" | "field_verified" | "unavailable";
  instructions: string | null;
};
export type RideLeg = {
  kind: "ride";
  route_id: string;
  revision_id: string;
  transport_mode: TransportMode;
  route_destination: string;
  board: BoardingLocation;
  exit: BoardingLocation;
  points: RoutePoint[];
  fare: FareEstimate | null;
  reported_availability:
    "within_reported_hours" | "outside_reported_hours" | "hours_unknown";
  service_windows: ServiceWindow[];
  verified_at: string;
};
export type Journey = {
  transfers: number;
  total_fare: FareEstimate | null;
  legs: (WalkLeg | RideLeg)[];
};
export type JourneyResult = {
  items: Journey[];
  departure_in_addis: string;
  reason:
    | "no_boarding_near_origin"
    | "no_boarding_near_destination"
    | "no_verified_connection"
    | "same_location"
    | null;
};

export function lookupBoardingLocations(
  token: string,
  query: string,
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({ q: query, limit: "8" });
  return request<Page<BoardingLocation>>(`/boarding-locations?${params}`, {
    token,
    signal,
  });
}

export function searchJourneys(
  token: string,
  origin: JourneyEndpoint,
  destination: JourneyEndpoint,
  signal?: AbortSignal,
) {
  return request<JourneyResult>("/journeys/search", {
    token,
    method: "POST",
    body: { origin, destination },
    signal,
  });
}

export function lookupPlaces(
  token: string,
  query: string,
  session_token: string,
  language: "en" | "am" | "om",
  signal?: AbortSignal,
) {
  return request<{ items: { id: string; label: string }[] }>(
    "/places/autocomplete",
    {
      method: "POST",
      token,
      signal,
      body: { query, session_token, language },
    },
  );
}

export function resolvePlace(
  token: string,
  placeId: string,
  sessionToken: string,
) {
  const params = new URLSearchParams({
    place_id: placeId,
    session_token: sessionToken,
  });
  return request<Coordinate>(`/places/details?${params}`, { token });
}
