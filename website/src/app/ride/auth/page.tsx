import { redirect } from "next/navigation";

export default async function AuthenticationReturn({ searchParams }: { searchParams: Promise<{ handoff?: string }> }) {
  const { handoff } = await searchParams;
  redirect(handoff ? `/ride?${new URLSearchParams({ handoff })}` : "/ride");
}
