"use client";

import { useQuery } from "@tanstack/react-query";
import { request } from "@/api/client";
import type { Account, Page, Revision } from "@/api/contracts";

export type CoverageRow = { subcity: string; published: number; pending: number; boarding_locations: number; registered_terminals: number; pending_terminals: number };

export function useDashboard(account: Account) {
  const enabled = account.permissions.includes("routes.review");
  const coverage = useQuery({ queryKey: ["dashboard", "coverage"], enabled,
    queryFn: ({ signal }) => request<{ items: CoverageRow[] }>("/api/staff/admin/coverage", { signal }) });
  const queue = useQuery({ queryKey: ["dashboard", "pending", 5], enabled,
    queryFn: ({ signal }) => request<Page<Revision>>("/api/staff/admin/route-revisions?status=pending&limit=5", { signal }) });
  return { coverage, queue };
}
