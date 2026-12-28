import { useEffect, useState } from "react";
import { defaultPlan, type PricingPlan } from "../../../api/billing";
export function usePassOffer() {
  const [offer, setOffer] = useState<PricingPlan>();
  useEffect(() => {
    const controller = new AbortController();
    void defaultPlan(controller.signal)
      .then(setOffer)
      .catch(() => undefined);
    return () => controller.abort();
  }, []);
  return offer;
}
