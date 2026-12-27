"use client";
import { useEffect } from "react";
export function useTableSearch(
  value: string,
  query: string,
  change: (values: Record<string, string | number>) => void,
) {
  useEffect(() => {
    if (value.trim() === query) return;
    const timer = setTimeout(() => change({ q: value.trim() }), 350);
    return () => clearTimeout(timer);
  }, [value, query, change]);
}
