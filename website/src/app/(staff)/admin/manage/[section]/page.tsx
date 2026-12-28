import { staffAccount } from "@/api/backend";
import { notFound, redirect } from "next/navigation";
import { Management } from "./_components/management";
import {
  sections,
  sectionPermissions,
  type Section,
} from "./_components/sections";

export default async function ManagementPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!Object.hasOwn(sections, section)) notFound();
  const account = await staffAccount();
  if (!account?.permissions.includes(sectionPermissions[section as Section]))
    notFound();
  if (section === "billing") redirect("/admin/billing");
  return (
    <Management
      key={section}
      section={section as Section}
      canArchive={account.permissions.includes("routes.archive")}
    />
  );
}
