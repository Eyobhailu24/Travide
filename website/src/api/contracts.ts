export type Account = {
  id: string;
  display_name: string;
  email: string;
  permissions: string[];
  locale?: "en" | "am" | "om";
};

export type RoutePoint = {
  latitude: number;
  longitude: number;
  kind: "terminal" | "designated_stop" | "roadside" | "waypoint";
  name: string;
  landmark: string;
  road_side: "left" | "right" | null;
};

export type Revision = {
  id: string;
  route_id: string;
  author_id: string;
  transport_mode: "minibus" | "bus";
  status: "draft" | "pending" | "changes_requested" | "approved" | "discarded";
  version: number;
  terminal_name: string;
  destination_name: string;
  subcity: string;
  notes: string;
  points: RoutePoint[];
  fare_min_minor: number | null;
  fare_max_minor: number | null;
  segment_fares: {
    boarding_index: number;
    exit_index: number;
    fare_min_minor: number;
    fare_max_minor: number | null;
  }[];
  service_windows: { days: string[]; opens: string; closes: string }[];
  photo_id: string | null;
  review_note: string | null;
  created_at: string;
  updated_at: string;
  approved_at: string | null;
};

export type Page<T> = {
  items: T[];
  next_cursor: string | null;
  has_more: boolean;
};

export type BoardingLocation = {
  id: string;
  name: string;
  kind: "terminal" | "designated_stop" | "roadside";
  latitude: number;
  longitude: number;
  landmark: string;
  road_side: "left" | "right" | null;
};

export type TransferLink = {
  available?: boolean;
  id: string;
  from_location: BoardingLocation;
  to_location: BoardingLocation;
  distance_m: number;
  duration_seconds: number | null;
  instructions: string;
  version: number;
};

export type TablePage<T> = Page<T> & {
  total: number;
  page: number;
  page_size: number;
  page_count: number;
};
