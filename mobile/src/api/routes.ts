import { request } from "./client";
import type { Page, PublishedRoute, Revision, RouteDraft } from "./contracts";

function query(cursor?: string | null, q?: string) {
  const params = new URLSearchParams({ limit: "20", sort: "-updated_at" });
  if (cursor) params.set("cursor", cursor);
  if (q) params.set("q", q);
  return params.toString();
}

export const mySubmissions = (token: string, cursor?: string | null) =>
  request<Page<Revision>>(`/route-revisions?${query(cursor)}`, { token });

export const publishedRoutes = (token: string, cursor?: string | null, q?: string) =>
  request<Page<PublishedRoute>>(`/routes?${query(cursor, q)}`, { token });

export const readRevision = (token: string, id: string) => request<Revision>(`/route-revisions/${id}`, { token });

export function saveRevision(token: string, body: RouteDraft, existing?: Revision, startRevision = false) {
  if (existing && startRevision) {
    return request<Revision>(`/routes/${existing.route_id}/revisions`, { token, method: "POST", body });
  }
  if (existing) {
    return request<Revision>(`/route-revisions/${existing.id}`, { token, method: "PATCH", body: { ...body, version: existing.version } });
  }
  return request<Revision>("/routes", { token, method: "POST", body });
}

export const submitRevision = (token: string, revision: Revision) =>
  request<Revision>(`/route-revisions/${revision.id}/submit`, { token, method: "POST", body: { version: revision.version } });
