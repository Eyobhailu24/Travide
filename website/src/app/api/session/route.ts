import { cookies } from "next/headers";
import type { NextRequest } from "next/server";

import { backendRequest, sessionCookie } from "@/api/backend";
import type { Account } from "@/api/contracts";
import { forward, problem, sameOrigin } from "@/api/responses";

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return problem(403, "Invalid request origin.");
  const body = await request.json().catch(() => null);
  if (
    !body ||
    typeof body.email !== "string" ||
    typeof body.password !== "string" ||
    body.email.length > 254 ||
    body.password.length > 256
  ) {
    return problem(400, "Enter your email and password.");
  }
  try {
    const response = await backendRequest("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: body.email, password: body.password }),
    });
    if (!response.ok) return forward(response);
    const {
      account,
      access_token,
      staff_confirmation_required,
    }: {
      account: Account;
      access_token: string;
      staff_confirmation_required?: boolean;
    } = await response.json();
    if (!account.permissions.includes("staff.enter")) {
      await backendRequest(
        "/auth/logout",
        { method: "POST" },
        access_token,
      ).catch(() => undefined);
      return problem(403, "This account does not have staff access.");
    }
    (await cookies()).set(sessionCookie, access_token, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: (process.env.WEBSITE_ORIGIN ?? request.nextUrl.origin).startsWith(
        "https://",
      ),
    });
    if (account.locale)
      (await cookies()).set("travide.locale", account.locale, {
        path: "/",
        sameSite: "lax",
        maxAge: 31536000,
        secure: request.nextUrl.protocol === "https:",
      });
    return Response.json(
      { ...account, staff_confirmation_required },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return problem(503, "Sign-in is temporarily unavailable.");
  }
}

export async function PATCH(request: NextRequest) {
  if (!sameOrigin(request)) return problem(403, "Invalid request origin.");
  const token = (await cookies()).get(sessionCookie)?.value;
  const body = await request.json().catch(() => null);
  if (
    !token ||
    !body ||
    typeof body.code !== "string" ||
    !/^\d{6}$/.test(body.code)
  )
    return problem(400, "Enter your six-digit staff code.");
  try {
    return forward(
      await backendRequest(
        "/auth/staff-confirm",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: body.code }),
        },
        token,
      ),
    );
  } catch {
    return problem(503, "Staff verification is temporarily unavailable.");
  }
}

export async function DELETE(request: NextRequest) {
  if (!sameOrigin(request)) return problem(403, "Invalid request origin.");
  const jar = await cookies();
  const token = jar.get(sessionCookie)?.value;
  if (token)
    await backendRequest("/auth/logout", { method: "POST" }, token).catch(
      () => undefined,
    );
  jar.delete(sessionCookie);
  return new Response(null, { status: 204 });
}
