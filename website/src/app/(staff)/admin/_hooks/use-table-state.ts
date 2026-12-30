"use client";
import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
export function useTableState(defaultSort: string, defaultStatus = "") {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const requestedPage = Number(params.get("page"));
  const page = Number.isFinite(requestedPage)
    ? Math.min(100000, Math.max(1, Math.floor(requestedPage) || 1))
    : 1;
  const pageSize = [10, 25, 50, 100].includes(Number(params.get("page_size")))
    ? Number(params.get("page_size"))
    : 25;
  const state = {
    page,
    page_size: pageSize,
    sort: params.get("sort") || defaultSort,
    q: params.get("q") || "",
    status: params.get("status") ?? defaultStatus,
    mode: params.get("mode") || "",
  };
  const change = useCallback(
    (values: Record<string, string | number>) => {
      const next = new URLSearchParams(params);
      for (const [key, value] of Object.entries(values)) {
        if (key === "status" || String(value)) next.set(key, String(value));
        else next.delete(key);
      }
      if (!("page" in values)) next.set("page", "1");
      router.replace(`${pathname}?${next}`, { scroll: false });
    },
    [params, pathname, router],
  );
  function sort(field: string) {
    change({ sort: state.sort === field ? `-${field}` : field });
  }
  return { state, change, sort };
}
