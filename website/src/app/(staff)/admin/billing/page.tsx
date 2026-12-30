import { notFound } from "next/navigation";
import { staffAccount } from "@/api/backend";
import { BillingManager } from "./_components/billing-manager";
export default async function BillingPage() {
  const account = await staffAccount();
  if (!account?.permissions.includes("billing.manage")) notFound();
  return (
    <BillingManager
      canDelete={account.permissions.includes("records.delete")}
    />
  );
}
