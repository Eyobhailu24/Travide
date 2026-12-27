import Link from "next/link";
import { sections } from "./[section]/_components/sections";

export default function ManageIndex() {
  return <section className="space-y-5"><h1 className="text-3xl font-semibold tracking-tight">Manage Travide</h1>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Object.entries(sections).map(([key, section]) =>
      <Link key={key} href={`/admin/manage/${key}`} className="rounded-xl border bg-card px-4 py-4 text-sm font-semibold hover:bg-accent">{section.title}</Link>)}</div>
  </section>;
}
