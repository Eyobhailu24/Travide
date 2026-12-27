import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import {
  notificationPage,
  markNotification,
  readAllNotifications,
  dismissNotification,
  type NotificationPage,
} from "../../../api/notifications";
import { useSession } from "../../../session/session-provider";
import { useNotifications } from "../../../notifications/notification-provider";
export function useInbox(unread: boolean) {
  const token = useSession().session?.token ?? "";
  const { refresh, revision } = useNotifications();
  const [page, setPage] = useState<NotificationPage>();
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  const load = useCallback(
    async (next = 1) => {
      controller.current?.abort();
      const cancel = new AbortController();
      controller.current = cancel;
      setLoading(true);
      setError("");
      try {
        const result = await notificationPage(
          token,
          next,
          unread,
          cancel.signal,
        );
        if (!cancel.signal.aborted)
          setPage((current) => ({
            ...result,
            items:
              next === 1
                ? result.items
                : [
                    ...(current?.items ?? []),
                    ...result.items.filter(
                      (item) =>
                        !current?.items.some(
                          (existing) => existing.id === item.id,
                        ),
                    ),
                  ],
          }));
      } catch (failure) {
        if (!cancel.signal.aborted)
          setError(failure instanceof Error ? failure.message : "Try again.");
      } finally {
        if (!cancel.signal.aborted) setLoading(false);
      }
    },
    [token, unread],
  );
  useFocusEffect(
    useCallback(() => {
      void load();
      return () => controller.current?.abort();
    }, [load, revision]),
  );
  useEffect(() => setPage(undefined), [token, unread]);
  async function action(run: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await run();
      await Promise.all([load(), refresh()]);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Try again.");
    } finally {
      setBusy(false);
    }
  }
  return {
    page,
    loading,
    busy,
    error,
    load,
    mark: (id: string, read: boolean) =>
      action(() => markNotification(token, id, read)),
    readAll: () => action(() => readAllNotifications(token)),
    dismiss: (id: string) => action(() => dismissNotification(token, id)),
  };
}
