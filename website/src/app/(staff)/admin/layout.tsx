import { redirect } from "next/navigation";

import { staffAccount } from "@/api/backend";
import { StaffHeader } from "./_components/staff-header";
import { StaffQueryProvider } from "./_providers/staff-query-provider";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const account = await staffAccount();
  if (!account) redirect("/admin/sign-in");
  return <StaffQueryProvider key={account.id}><StaffHeader name={account.display_name} />
    <main className="mx-auto max-w-6xl px-5 py-8 sm:py-12">{children}</main>
  </StaffQueryProvider>;
}
