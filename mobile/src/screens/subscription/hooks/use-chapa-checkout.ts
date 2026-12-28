import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import { randomUUID } from "expo-crypto";
import {
  checkCheckout,
  closeCheckout,
  createCheckout,
  pendingCheckout,
  planPage,
  type Checkout,
  type PricingPlan,
} from "../../../api/billing";
import { ApiError } from "../../../api/client";
import { useSession } from "../../../session/session-provider";
import { validCheckoutUrl } from "../../../billing/checkout-link";
export function useChapaCheckout(returnReference?: string) {
  const { session, refresh } = useSession();
  const focused = useIsFocused();
  const token = session?.token ?? "";
  const account = session?.account.id ?? "";
  const key = `travide.checkout.${account}`;
  const [plans, setPlans] = useState<PricingPlan[]>([]);
  const [page, setPage] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const [selected, setSelected] = useState<string>();
  const [pending, setPending] = useState<Checkout | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const lock = useRef(false);
  const live = useRef(true);
  const activeAccount = useRef(account);
  activeAccount.current = account;
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const save = useCallback(
    async (row: Checkout | null) => {
      if (!live.current || activeAccount.current !== account) return;
      setPending(row);
      try {
        if (row) await SecureStore.setItemAsync(key, row.reference);
        else await SecureStore.deleteItemAsync(key);
      } catch {
        /* Server-side pending checkout remains the recovery source. */
      }
    },
    [key, account],
  );
  const load = useCallback(
    async (next = 1) => {
      try {
        setError("");
        const result = await planPage(next);
        if (!live.current || activeAccount.current !== account) return;
        setPlans((old) =>
          next === 1
            ? result.items
            : [
                ...old,
                ...result.items.filter(
                  (item) => !old.some((existing) => existing.id === item.id),
                ),
              ],
        );
        setPage(result.page);
        setPageCount(result.page_count);
        setSelected((old) =>
          old && result.items.some((item) => item.id === old)
            ? old
            : next === 1
              ? result.items[0]?.id
              : old,
        );
      } catch (failure) {
        if (live.current)
          setError(
            failure instanceof Error
              ? failure.message
              : "Couldn't load pricing plans.",
          );
      } finally {
        if (live.current) setLoading(false);
      }
    },
    [account],
  );
  const check = useCallback(
    async (reference?: string) => {
      const ref = reference ?? pending?.reference;
      if (!ref || !/^[a-f0-9]{32}$/.test(ref) || !token || lock.current) return;
      lock.current = true;
      setBusy(true);
      setError("");
      setMessage("");
      try {
        const result = await checkCheckout(token, ref);
        if (!live.current || activeAccount.current !== account) return;
        if (result.checkout.status === "active") {
          await save(null);
          setMessage(
            result.access.state === "active" || result.access.state === "staff"
              ? "Payment confirmed. Your pass is active."
              : "Payment verified. Refresh your account to check access.",
          );
          await refresh();
        } else if (result.checkout.status === "expired") {
          await save(null);
          setMessage("Your pass has ended. Choose a plan to continue.");
          await refresh();
        } else if (
          ["failed", "cancelled", "refunded"].includes(result.checkout.status)
        ) {
          await save(null);
          setError(
            "This payment was not completed. You can start a new checkout.",
          );
          await refresh();
        } else {
          await save(result.checkout);
          setMessage("Payment is pending. Check again or resume checkout.");
        }
      } catch (failure) {
        if (live.current && activeAccount.current === account)
          setError(
            failure instanceof Error
              ? failure.message
              : "Couldn't verify payment. Check again shortly.",
          );
      } finally {
        lock.current = false;
        if (live.current) setBusy(false);
      }
    },
    [token, pending?.reference, account, save, refresh],
  );
  const checkRef = useRef(check);
  checkRef.current = check;
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    let cancelled = false;
    if (!token) return;
    void pendingCheckout(token)
      .then(async (result) => {
        if (cancelled || activeAccount.current !== account) return;
        if (result.checkout) {
          await save(result.checkout);
          void checkRef.current(result.checkout.reference);
        } else {
          const stored = await SecureStore.getItemAsync(key);
          if (!cancelled && stored && /^[a-f0-9]{32}$/.test(stored))
            void checkRef.current(stored);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [token, account, key, save]);
  useEffect(() => {
    if (returnReference && focused) void checkRef.current(returnReference);
  }, [returnReference, focused]);
  useEffect(() => {
    if (!focused) return;
    const event = AppState.addEventListener("change", (state) => {
      if (state === "active") void checkRef.current();
    });
    return () => event.remove();
  }, [focused]);
  async function open(row: Checkout) {
    if (!validCheckoutUrl(row.url))
      throw new Error(
        "Checkout is not ready. Check payment before starting another.",
      );
    await WebBrowser.openBrowserAsync(row.url);
  }
  async function buy() {
    const plan = plans.find((item) => item.id === selected);
    if (!plan || !plan.web_enabled || lock.current || pending) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    let reference: string | undefined;
    try {
      const row = await createCheckout(token, plan, randomUUID());
      if (!live.current || activeAccount.current !== account) return;
      reference = row.reference;
      await save(row);
      await open(row);
    } catch (failure) {
      if (live.current && activeAccount.current === account) {
        setError(
          failure instanceof Error
            ? failure.message
            : "Couldn't open checkout.",
        );
        try {
          const result = await pendingCheckout(token);
          if (result.checkout) {
            reference = result.checkout.reference;
            await save(result.checkout);
          }
        } catch {}
        if (failure instanceof ApiError && failure.code === "plan_changed") {
          const explanation = failure.message;
          void load().then(() => {
            if (live.current) setError(explanation);
          });
        }
      }
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
    if (reference && live.current) void checkRef.current(reference);
  }
  async function resume() {
    if (!pending || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await open(pending);
    } catch (failure) {
      if (live.current)
        setError(
          failure instanceof Error
            ? failure.message
            : "Couldn't open checkout.",
        );
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
    void checkRef.current(pending.reference);
  }
  async function cancel() {
    if (!pending || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await closeCheckout(token, pending.reference);
      await save(null);
      setMessage(
        "Checkout closed. Any completed payment will still be verified.",
      );
    } catch (failure) {
      if (live.current)
        setError(
          failure instanceof Error
            ? failure.message
            : "Couldn't close checkout.",
        );
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  }
  return {
    cancel,
    plans,
    selected,
    setSelected,
    pending,
    loading,
    busy,
    message,
    error,
    buy,
    resume,
    check: () => check(),
    reload: () => load(),
    loadMore: () => load(page + 1),
    hasMore: page < pageCount,
    plan: plans.find((item) => item.id === selected),
  };
}
