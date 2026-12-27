import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useRef, useState } from "react";

import type { Page, Revision } from "../../../api/contracts";
import { mySubmissions } from "../../../api/routes";

export function useSubmissions(token: string) {
  const [page, setPage] = useState<Page<Revision> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const generation = useRef(0);

  const load = useCallback(async (cursor?: string | null) => {
    const current = ++generation.current;
    setLoading(true);
    setError("");
    try {
      const result = await mySubmissions(token, cursor);
      if (current === generation.current) setPage((previous) => cursor && previous
        ? { ...result, items: [...previous.items, ...result.items.filter((item) => !previous.items.some((old) => old.id === item.id))] }
        : result);
    } catch (failure) {
      if (current === generation.current) setError(failure instanceof Error ? failure.message : "Couldn't load submissions.");
    } finally {
      if (current === generation.current) setLoading(false);
    }
  }, [token]);

  useFocusEffect(useCallback(() => { void load(); return () => { generation.current++; }; }, [load]));
  return { page, loading, error, load };
}
