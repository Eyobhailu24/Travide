import { notFound } from "next/navigation";
import { staffAccount } from "@/api/backend";
import { NotificationManager } from "./_components/notification-manager";
export default async function Page() {
  const account = await staffAccount();
  if (!account?.permissions.includes("notifications.manage")) notFound();
  return (
    <NotificationManager
      canDelete={account.permissions.includes("records.delete")}
    />
  );
}
