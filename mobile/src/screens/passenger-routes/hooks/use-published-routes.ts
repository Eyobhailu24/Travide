import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useRef, useState } from "react";

import type { Page, PublishedRoute } from "../../../api/contracts";
import { publishedRoutes } from "../../../api/routes";

export function usePublishedRoutes(token: string, search: string) {
  const [page, setPage] = useState<Page<PublishedRoute> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const generation = useRef(0);

  const load = useCallback(async (cursor?: string | null) => {
    const current = ++generation.current;
    if (!cursor) setPage(null);
    setLoading(true);
    setError("");
    try {
      const result = await publishedRoutes(token, cursor, search);
      if (current === generation.current) setPage((previous) => cursor && previous
        ? { ...result, items: [...previous.items, ...result.items.filter((item) => !previous.items.some((old) => old.route_id === item.route_id))] }
        : result);
    } catch (failure) {
      if (current === generation.current) setError(failure instanceof Error ? failure.message : "Couldn't load routes.");
    } finally { if (current === generation.current) setLoading(false); }
  }, [token, search]);

  useFocusEffect(useCallback(() => { void load(); return () => { generation.current++; }; }, [load]));
  return { page, loading, error, load };
}
