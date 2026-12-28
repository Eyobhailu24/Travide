import { request } from "./client";
import type { Access, Offer } from "./account";
export type PricingPlan = Offer & {
  id: string;
  name: string;
  name_am: string | null;
  name_om: string | null;
  version: number;
  chapa_enabled: boolean;
  is_default: boolean;
};
export type Checkout = {
  reference: string;
  status: string;
  url: string | null;
  plan_id: string | null;
  amount_minor: number;
  currency: string;
  valid_until: string | null;
};
export const defaultPlan = (signal?: AbortSignal) =>
  request<PricingPlan>("/billing/plan", { signal });
export const planPage = (page = 1, signal?: AbortSignal) =>
  request<{ items: PricingPlan[]; page: number; page_count: number }>(
    `/billing/plans?page=${page}&page_size=20`,
    { signal },
  );
export const pendingCheckout = (token: string) =>
  request<{ checkout: Checkout | null }>("/billing/checkouts/current", {
    token,
  });
export const createCheckout = (token: string, plan: PricingPlan, key: string) =>
  request<Checkout>("/billing/web-checkout", {
    token,
    method: "POST",
    body: {
      plan_id: plan.id,
      plan_version: plan.version,
      idempotency_key: key,
    },
  });
export const checkCheckout = (token: string, reference: string) =>
  request<{ access: Access; checkout: Checkout }>(
    "/billing/web-checkout/verify",
    { token, method: "POST", body: { reference } },
  );

export const closeCheckout = (token: string, reference: string) =>
  request<Checkout>(`/billing/checkouts/${reference}/cancel`, {
    token,
    method: "POST",
  });
