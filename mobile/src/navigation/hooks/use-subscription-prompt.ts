import { useEffect, useRef, useState } from "react";
import { useSession } from "../../session/session-provider";
import { defaultPlan, type PricingPlan } from "../../api/billing";
export function useSubscriptionPrompt() {
  const { session, signInSequence } = useSession();
  const [open, setOpen] = useState(false);
  const [plan, setPlan] = useState<PricingPlan>();
  const seen = useRef(0);
  useEffect(() => {
    if (
      !session ||
      session.access.state === "active" ||
      session.access.state === "staff"
    ) {
      setOpen(false);
      if (session) seen.current = signInSequence;
      return;
    }
    if (
      !signInSequence ||
      signInSequence <= seen.current ||
      session.access.state === "verification_required"
    )
      return;
    seen.current = signInSequence;
    if (!session.account.permissions.includes("routes.read")) return;
    setOpen(true);
  }, [session?.account.id, session?.access.state, signInSequence]);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    void defaultPlan(controller.signal)
      .then(setPlan)
      .catch(() => undefined);
    return () => controller.abort();
  }, [open]);
  return {
    open,
    close: () => setOpen(false),
    plan,
    trial: session?.access.state === "trial",
    until: session?.access.until,
  };
}
