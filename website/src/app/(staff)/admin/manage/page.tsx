import { getServerStrings } from "@/i18n/server";
import Link from "next/link";
import { ArrowUpRight, Settings2 } from "lucide-react";
import { staffAccount } from "@/api/backend";
import { sections } from "./[section]/_components/sections";

export default async function ManageIndex() {
  const { t: tr, locale: uiLocale } = await getServerStrings();

  const account = await staffAccount();
  const permission: Record<string, string> = {
    coverage: "routes.review",
    terminals: "routes.review",
    directory: "routes.review",
    users: "access.manage",
    roles: "access.manage",
    templates: "access.manage",
    reports: "reviews.manage",
    sponsors: "ads.manage",
    appearance: "appearance.publish",
    billing: "billing.manage",
    audit: "access.manage",
  };
  return (
    <section className="space-y-6">
      <div>
        <p className="mb-2 text-sm text-muted-foreground">
          {tr("Platform settings")}
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          {tr("Make it work for your city.")}
        </h1>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries(sections)
          .filter(([key]) => account?.permissions.includes(permission[key]))
          .map(([key, section]) => (
            <Link
              key={key}
              href={`/admin/manage/${key}`}
              className="lift flex items-center gap-4 rounded-[22px] border border-transparent bg-background shadow-[var(--panel-shadow)] p-6 text-sm font-semibold"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-card">
                <Settings2 size={19} />
              </span>
              <span className="flex-1">{tr(section.title)}</span>
              <ArrowUpRight size={17} className="text-muted-foreground" />
            </Link>
          ))}
      </div>
    </section>
  );
}
