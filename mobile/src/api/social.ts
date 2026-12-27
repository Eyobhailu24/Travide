import * as Crypto from "expo-crypto";
import * as WebBrowser from "expo-web-browser";

import type { Identity, SocialProvider, SocialResult } from "./account";
import { request } from "./client";

export type SocialHandoff = { handoff: string; verifier: string };

export async function openSocial(provider: SocialProvider, token?: string): Promise<SocialHandoff | null> {
  const verifier = `${Crypto.randomUUID()}${Crypto.randomUUID()}`.replaceAll("-", "");
  const hash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, { encoding: Crypto.CryptoEncoding.BASE64 });
  const challenge = hash.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  const { url } = await request<{ url: string }>(`/social/${provider}/start`, { token, method: "POST", body: { surface: "mobile", challenge } });
  const result = await WebBrowser.openAuthSessionAsync(url, "travide://social");
  if (result.type !== "success") return null;
  const handoff = new URL(result.url).searchParams.get("handoff");
  if (!handoff) throw new Error("The sign-in provider did not return an account.");
  return { handoff, verifier };
}

export function exchangeSocial(proof: SocialHandoff, identity?: Identity) {
  return request<SocialResult>("/social/exchange", { method: "POST", body: { ...proof, ...identity } });
}
