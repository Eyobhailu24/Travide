import "server-only";

import { cookies } from "next/headers";
import type { Account } from "./contracts";

export const sessionCookie = "travide_staff_session";

export function backendRequest(
  path: string,
  init: RequestInit = {},
  token?: string,
  timeoutMs = 10_000,
) {
  const origin = (process.env.BACKEND_URL ?? "http://127.0.0.1:8000").replace(
    /\/$/,
    "",
  );
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(`${origin}/api/v1${path}`, {
    ...init,
    headers,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(timeoutMs),
  });
}

export async function staffAccount(): Promise<Account | null> {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return null;
  const response = await backendRequest("/auth/me", {}, token);
  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) throw new Error("The sign-in service is unavailable.");
  const account: Account = await response.json();
  return account.permissions.includes("staff.enter") ? account : null;
}
