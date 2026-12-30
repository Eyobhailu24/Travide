import { staffAccount } from "@/api/backend";
import { notFound } from "next/navigation";
import { TransferManager } from "./_components/transfer-manager";
export default async function TransfersPage() {
  const account = await staffAccount();
  if (!account?.permissions.includes("routes.review")) notFound();
  return (
    <TransferManager
      canDelete={account.permissions.includes("records.delete")}
    />
  );
}
