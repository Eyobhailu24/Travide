import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { AppState } from "react-native";
import { sponsorPage, type SponsorAd } from "../../../api/content";
import { ApiError } from "../../../api/client";
import type { Page } from "../../../api/contracts";

export function useSponsorFeed(initial: SponsorAd[]) {
  const [page, setPage] = useState<Page<SponsorAd>>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ restart: boolean }>();
  const pending = useRef<AbortController | null>(null);
  const load = useCallback(async (cursor?: string | null) => {
    if (cursor && pending.current) return;
    pending.current?.abort();
    const cancel = new AbortController();
    pending.current = cancel;
    setLoading(true);
    setError(undefined);
    try {
      const result = await sponsorPage(cursor, cancel.signal);
      if (cancel.signal.aborted) return;
      if (!Array.isArray(result.items))
        throw new Error("Invalid sponsor feed.");
      setPage((old) => ({
        ...result,
        items:
          cursor && old
            ? [
                ...old.items,
                ...result.items.filter(
                  (item) =>
                    !old.items.some((existing) => existing.id === item.id),
                ),
              ]
            : result.items,
      }));
    } catch (failure) {
      if (!cancel.signal.aborted)
        setError({
          restart:
            failure instanceof ApiError && failure.code === "invalid_cursor",
        });
    } finally {
      if (pending.current === cancel) {
        pending.current = null;
        if (!cancel.signal.aborted) setLoading(false);
      }
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") void load();
      });
      return () => {
        listener.remove();
        pending.current?.abort();
        pending.current = null;
      };
    }, [load]),
  );
  return {
    items: page?.items ?? initial,
    loading,
    error: Boolean(error),
    loadMore: () => {
      if (!error && page?.has_more && page.next_cursor)
        void load(page.next_cursor);
    },
    retry: () =>
      void load(
        error?.restart
          ? undefined
          : page?.has_more
            ? page.next_cursor
            : undefined,
      ),
  };
}
