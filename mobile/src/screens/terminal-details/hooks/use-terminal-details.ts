import { useEffect, useState } from "react";
import type { BoardingLocation } from "../../../api/journeys";
import { request } from "../../../api/client";
import { useSession } from "../../../session/session-provider";
export function useTerminalDetails(id: string) {
  const token = useSession().session?.token ?? "";
  const [item, setItem] = useState<BoardingLocation>();
  const [error, setError] = useState("");
  const [photo, setPhoto] = useState(true);
  useEffect(() => {
    const cancel = new AbortController();
    setItem(undefined);
    setError("");
    setPhoto(true);
    void request<BoardingLocation>(`/boarding-locations/${id}`, {
      token,
      signal: cancel.signal,
    })
      .then((value) => {
        if (!cancel.signal.aborted) setItem(value);
      })
      .catch((failure) => {
        if (!cancel.signal.aborted) setError(failure.message);
      });
    return () => cancel.abort();
  }, [id, token]);
  return { item, error, photo, setPhoto, token };
}
