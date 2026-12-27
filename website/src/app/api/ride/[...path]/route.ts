import { cookies } from "next/headers";
import type { NextRequest } from "next/server";

import { backendRequest } from "@/api/backend";
import { forward, problem, sameOrigin } from "@/api/responses";

const cookieName = "travide_rider_session";
const uuid = "[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}";
const publicPaths = /^(?:\/auth\/login|\/accounts(?:\/password-reset(?:-codes)?)?|\/social\/(?:google|facebook|telegram|apple)\/start|\/social\/exchange|\/billing\/plan|\/content\/home)$/;
const riderPaths = new RegExp(`^/(?:auth/(?:logout|me)|accounts/me(?:/(?:contact-codes|verify-contact|password))?|boarding-locations|places/(?:autocomplete|details)|journeys/(?:search|walking-directions)|billing/(?:access|web-checkout(?:/verify)?)|reviews(?:/${uuid})?|reports)$`, "i");
const sessionResponses = new Set(["/auth/login", "/accounts", "/social/exchange"]);

async function proxy(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const path = `/${(await params).path.join("/")}`;
  const terminalPhoto = request.method === "GET" && new RegExp(`^/boarding-locations/${uuid}/photo$`, "i").test(path);
  const publishedRoutes = request.method === "GET" && path === "/routes";
  if (!publicPaths.test(path) && !riderPaths.test(path) && !terminalPhoto && !publishedRoutes) return problem(404, "Not found.");
  if (request.method !== "GET" && !sameOrigin(request)) return problem(403, "Invalid request origin.");
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (!token && !publicPaths.test(path)) return problem(401, "Sign in to continue.");
  try {
    const hasBody = ["POST", "PATCH"].includes(request.method);
    const body = hasBody ? await request.text() : undefined;
    if (body && body.length > 32_000) return problem(413, "Request is too large.");
    const upstream = await backendRequest(path + request.nextUrl.search, { method: request.method, body,
      headers: hasBody ? { "Content-Type": "application/json" } : undefined }, token);
    if (sessionResponses.has(path) && request.method === "POST" && upstream.ok) {
      const { access_token, ...result } = await upstream.json();
      if (access_token) jar.set(cookieName, access_token, { path: "/", httpOnly: true, sameSite: "lax",
        secure: (process.env.WEBSITE_ORIGIN ?? request.nextUrl.origin).startsWith("https://") });
      return Response.json(result, { status: upstream.status, headers: { "Cache-Control": "private, no-store" } });
    }
    if (upstream.ok && (path === "/auth/logout" || (path === "/accounts/me" && request.method === "DELETE"))) jar.delete(cookieName);
    return forward(upstream);
  } catch { return problem(503, "Travide is temporarily unavailable."); }
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
