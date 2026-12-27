import { backendRequest } from "@/api/backend";
import { problem } from "@/api/responses";

export async function GET() {
  try {
    const upstream = await backendRequest("/content/home");
    if (!upstream.ok) return problem(503, "Appearance is temporarily unavailable.");
    const content = await upstream.json();
    return Response.json({ appearance: content.appearance }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return problem(503, "Appearance is temporarily unavailable.");
  }
}
