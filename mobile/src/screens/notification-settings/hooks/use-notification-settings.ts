import { useEffect, useState } from "react";
import { request } from "../../../api/client";
import type { NotificationPreferences } from "../../../api/notifications";
import { useSession } from "../../../session/session-provider";
export function useNotificationSettings() {
  const token = useSession().session?.token ?? "";
  const [preferences, setPreferences] = useState<NotificationPreferences>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const cancel = new AbortController();
    void request<NotificationPreferences>("/notifications/preferences", {
      token,
      signal: cancel.signal,
    })
      .then(setPreferences)
      .catch((failure) => {
        if (!cancel.signal.aborted) setError(failure.message);
      });
    return () => cancel.abort();
  }, [token]);
  async function change(key: keyof NotificationPreferences, value: boolean) {
    if (!preferences || busy) return;
    const next = { ...preferences, [key]: value };
    setBusy(true);
    setError("");
    try {
      setPreferences(
        await request<NotificationPreferences>("/notifications/preferences", {
          token,
          method: "PUT",
          body: next,
        }),
      );
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Try again.");
    } finally {
      setBusy(false);
    }
  }
  return { preferences, busy, error, change };
}
