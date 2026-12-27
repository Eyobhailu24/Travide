import { staffAccount } from "@/api/backend";
import { Dashboard } from "./_components/dashboard";

export default async function AdminPage() {
  const account = await staffAccount();
  return account ? <Dashboard account={account} /> : null;
}
