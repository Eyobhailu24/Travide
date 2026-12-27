export type Account = {
  id: string;
  display_name: string;
  email: string;
  permissions: string[];
  locale?: "en" | "am" | "om";
};
export type Credentials = { email: string; password: string };
export type Login = { access_token: string; account: Account };
export type Coordinate = { latitude: number; longitude: number };
export type PointKind =
  "terminal" | "designated_stop" | "roadside" | "waypoint";
export type RoutePoint = Coordinate & {
  kind: PointKind;
  name: string;
  landmark: string;
  road_side: "left" | "right" | null;
  boarding_location_id?: string | null;
};
export type ServiceWindow = { days: string[]; opens: string; closes: string };
export type TransportMode = "minibus" | "bus";
export type RevisionStatus =
  "draft" | "pending" | "changes_requested" | "approved" | "discarded";
export type SegmentFare = {
  boarding_index: number;
  exit_index: number;
  fare_min_minor: number;
  fare_max_minor: number | null;
};

export type RouteDraft = {
  terminal_name: string;
  destination_name: string;
  subcity: string;
  transport_mode: TransportMode;
  fare_min_minor: number | null;
  fare_max_minor: number | null;
  segment_fares: SegmentFare[];
  notes: string;
  points: RoutePoint[];
  service_windows: ServiceWindow[];
  photo_id: string | null;
};

export type Revision = RouteDraft & {
  id: string;
  route_id: string;
  status: RevisionStatus;
  version: number;
  review_note: string | null;
};
export type PublishedRoute = RouteDraft & {
  id: string;
  route_id: string;
  approved_at: string | null;
};
export type Page<T> = {
  items: T[];
  next_cursor: string | null;
  has_more: boolean;
};
