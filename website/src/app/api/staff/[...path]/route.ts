import { cookies } from "next/headers";
import type { NextRequest } from "next/server";

import { backendRequest, sessionCookie } from "@/api/backend";
import { forward, problem, sameOrigin } from "@/api/responses";

const uuid = "[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}";
const readable = new RegExp(
  `^/(?:admin/notifications(?:/${uuid})?|accounts/me(?:/(?:sessions|identities))?|admin/tables/[a-z-]+|admin/(?:route|terminal)-revisions|admin/route-revisions/${uuid}/published-baseline|route-revisions/${uuid}|terminal-photos/${uuid}|boarding-locations|billing/plan|billing/admin/subscriptions|billing/admin/plans(?:/[a-zA-Z0-9_-]{1,20})?|admin/boarding-locations(?:/${uuid}(?:/aliases)?)?|admin/(?:transfer-links|users|roles|role-templates|sponsor-ads|appearance|reports|audit-events|permissions|coverage)(?:/[a-z0-9-]+)?)$`,
  "i",
);
const creatable = new RegExp(
  `^/(?:billing/admin/plans(?:/[a-zA-Z0-9_-]{1,20}/(?:publish|default))?|admin/notifications(?:/${uuid}/(?:publish|cancel))?|accounts/me/(?:contact-codes|verify-contact|password)|admin/(?:(?:route|terminal)-revisions/${uuid}/(?:approve|request-changes|reject)|boarding-locations/${uuid}/aliases|transfer-links|roles|role-templates|sponsor-photos|sponsor-ads(?:/${uuid}/publish)?|appearance(?:/reset|/${uuid}/(?:publish|activate))?|reports/${uuid}/(?:resolve|recheck|hide-review)|coverage/sign-off))$`,
  "i",
);
const editable = new RegExp(
  `^/(?:admin/notifications/${uuid}|accounts/me(?:/sessions/[a-f0-9]{64})?|billing/admin/plan|billing/admin/plans/[a-zA-Z0-9_-]{1,20}|admin/(?:boarding-locations/${uuid}(?:/aliases/${uuid})?|reports/${uuid}|users/${uuid}(?:/roles/[a-z0-9-]+)?|transfer-links/${uuid}|roles/[a-z0-9-]+|role-templates/${uuid}|routes/${uuid}|terminals/${uuid}|sponsor-ads/${uuid}|appearance/${uuid}))$`,
  "i",
);
type Context = { params: Promise<{ path: string[] }> };

async function proxy(request: NextRequest, context: Context) {
  const path = `/${(await context.params).path.join("/")}`;
  const writing = request.method !== "GET";
  const routes =
    request.method === "GET"
      ? readable
      : request.method === "POST"
        ? creatable
        : editable;
  if (!routes.test(path)) return problem(404, "Not found.");
  if (writing && !sameOrigin(request))
    return problem(403, "Invalid request origin.");
  const hasBody = request.method === "POST" || request.method === "PATCH";
  const isPhoto = path === "/admin/sponsor-photos";
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return problem(401, "Sign in to continue.");
  try {
    if (
      isPhoto &&
      Number(request.headers.get("content-length") ?? 0) > 3_000_000
    )
      return problem(413, "Use a photo no larger than 3 MB.");
    const photo = isPhoto ? await request.arrayBuffer() : undefined;
    if (photo && photo.byteLength > 3_000_000)
      return problem(413, "Use a photo no larger than 3 MB.");
    const response = await backendRequest(
      `${path}${request.nextUrl.search}`,
      {
        method: request.method,
        headers: hasBody
          ? {
              ...(request.headers.has("idempotency-key")
                ? { "Idempotency-Key": request.headers.get("idempotency-key")! }
                : {}),
              "Content-Type": isPhoto
                ? (request.headers.get("content-type") ??
                  "application/octet-stream")
                : "application/json",
            }
          : undefined,
        body: hasBody ? (photo ?? (await request.text())) : undefined,
      },
      token,
      isPhoto ? 30_000 : 10_000,
    );
    if (path === "/accounts/me/password" && response.ok)
      (await cookies()).delete(sessionCookie);
    return forward(response);
  } catch {
    return problem(503, "The route service is temporarily unavailable.");
  }
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const PUT = proxy;
export const DELETE = proxy;
