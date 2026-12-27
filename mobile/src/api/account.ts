import { request } from "./client";
import type { Account, Login } from "./contracts";

export type Profile = Account & {
  phone: string | null;
  locale: "en" | "am" | "om";
  email_verified: boolean;
  phone_verified: boolean;
  trial_started_at: string | null;
};
export type Access = {
  state:
    | "staff"
    | "development"
    | "verification_required"
    | "trial"
    | "active"
    | "subscription_required";
  search_allowed: boolean;
  until: string | null;
};
export type Offer = {
  currency: "ETB";
  default_minor: number;
  android_product: string | null;
  android_offer: string | null;
  ios_product: string | null;
  android_price_label: string | null;
  ios_price_label: string | null;
  web_enabled: boolean;
};
export type Identity = {
  email?: string;
  phone?: string;
  display_name?: string;
  locale?: "en" | "am" | "om";
};
export type SocialProvider = "google" | "facebook" | "telegram" | "apple";
export type SocialResult = Login | ({ verification_required: true } & Identity);

export const readAccess = (token: string) =>
  request<Access>("/billing/access", { token });
export const readProfile = (token: string) =>
  request<Profile>("/accounts/me", { token });
export const readOffer = () => request<Offer>("/billing/plan");
export const register = (body: {
  email: string;
  phone: string;
  display_name: string;
  password: string;
  locale?: "en" | "am" | "om";
}) => request<Login>("/accounts", { method: "POST", body });
