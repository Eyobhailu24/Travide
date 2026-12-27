import type { NextRequest } from "next/server";

export function sameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  const configured = process.env.WEBSITE_ORIGIN;
  if (configured) return origin === configured;
  const host = request.headers.get("host");
  return Boolean(host && origin === `${request.nextUrl.protocol}//${host}`);
}

export function problem(status: number, detail: string) {
  return Response.json({ detail }, { status, headers: { "Cache-Control": "no-store" } });
}

export function forward(upstream: Response) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  for (const key of ["content-type", "x-request-id", "x-content-type-options"]) {
    const value = upstream.headers.get(key);
    if (value) headers.set(key, value);
  }
  return new Response(upstream.body, { status: upstream.status, headers });
}
