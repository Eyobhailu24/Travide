import { backendRequest } from "@/api/backend";
import { problem } from "@/api/responses";

export async function GET() {
  try {
    const upstream = await backendRequest("/billing/plan");
    if (!upstream.ok) return problem(503, "Plan details are temporarily unavailable.");
    const plan = await upstream.json();
    return Response.json({ default_minor: plan.default_minor }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return problem(503, "Plan details are temporarily unavailable.");
  }
}
