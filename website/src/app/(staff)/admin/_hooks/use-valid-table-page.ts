"use client";
import { useEffect } from "react";

export function useValidTablePage(
  page: number,
  serverPage: number | undefined,
  change: (values: Record<string, string | number>) => void,
) {
  useEffect(() => {
    if (serverPage !== undefined && serverPage !== page)
      change({ page: serverPage });
  }, [page, serverPage, change]);
}
