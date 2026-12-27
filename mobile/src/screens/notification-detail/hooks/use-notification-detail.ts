import { useCallback, useEffect, useState } from "react";
import {
  notificationDetail,
  markNotification,
  type AppNotification,
} from "../../../api/notifications";
import { useSession } from "../../../session/session-provider";
import { useNotifications } from "../../../notifications/notification-provider";
export function useNotificationDetail(id: string) {
  const token = useSession().session?.token ?? "";
  const { refresh } = useNotifications();
  const [item, setItem] = useState<AppNotification>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const load = useCallback(
    async (signal?: AbortSignal) => {
      setError("");
      setLoading(true);
      try {
        const result = await notificationDetail(token, id, signal);
        if (signal?.aborted) return;
        setItem(result);
        await markNotification(token, id, true);
        await refresh();
      } catch (failure) {
        if (!signal?.aborted)
          setError(failure instanceof Error ? failure.message : "Try again.");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [token, id, refresh],
  );
  useEffect(() => {
    setItem(undefined);
    const cancel = new AbortController();
    void load(cancel.signal);
    return () => cancel.abort();
  }, [load]);
  return { item, error, loading, retry: () => load() };
}
