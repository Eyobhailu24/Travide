"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ArrowUpRight, BookOpen, ClipboardList, CreditCard, Footprints, LayoutDashboard, LogOut, MapPin, Menu, Paintbrush, PanelLeftClose, Radio, ShieldCheck, Users, X } from "lucide-react";
import { Dialog } from "radix-ui";
import Link from "next/link";
import type { Account } from "@/api/contracts";
import { ThemeControl } from "@/app/_components/theme-control";
import { useSignOut } from "../_hooks/use-sign-out";
import { Button } from "./ui/button";

const links = [
  { href: "/admin", label: "Overview", Icon: LayoutDashboard, permission: "staff.enter", group: "Workspace" },
  { href: "/admin/submissions", label: "Route reviews", Icon: ClipboardList, permission: "routes.review", group: "Workspace" },
  { href: "/admin/manage/terminals", label: "Terminal reviews", Icon: MapPin, permission: "routes.review", group: "Workspace" },
  { href: "/admin/manage/coverage", label: "City coverage", Icon: Radio, permission: "routes.review", group: "Workspace" },
  { href: "/admin/transfers", label: "Transfers", Icon: Footprints, permission: "routes.review", group: "Workspace" },
  { href: "/admin/manage/directory", label: "Boarding directory", Icon: BookOpen, permission: "routes.review", group: "Workspace" },
  { href: "/admin/manage/reports", label: "Passenger reports", Icon: ClipboardList, permission: "reviews.manage", group: "Workspace" },
  { href: "/admin/manage/users", label: "People", Icon: Users, permission: "access.manage", group: "Platform" },
  { href: "/admin/manage/roles", label: "Roles & permissions", Icon: ShieldCheck, permission: "access.manage", group: "Platform" },
  { href: "/admin/manage/billing", label: "Subscriptions", Icon: CreditCard, permission: "billing.manage", group: "Platform" },
  { href: "/admin/manage/sponsors", label: "Sponsors", Icon: Radio, permission: "ads.manage", group: "Platform" },
  { href: "/admin/manage/appearance", label: "Appearance", Icon: Paintbrush, permission: "appearance.publish", group: "Platform" },
  { href: "/admin/manage", label: "All settings", Icon: Menu, permission: "staff.enter", group: "Platform" },
];

export function StaffHeader({ account, children }: { account: Account; children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const signOut = useSignOut();
  useEffect(() => { setOpen(false); }, [pathname]);
  const title = links.find((link) => pathname === link.href)?.label ?? "Workspace";
  const entries = links.filter((link) => account.permissions.includes(link.permission));
  const sidebar = <>
      <div className="flex h-21 items-center justify-between px-6"><Link href="/admin" className="text-3xl font-extrabold tracking-[-.08em]">travide<span className="text-[var(--location)]">.</span></Link><Button size="icon" variant="ghost" className="lg:hidden" aria-label="Close navigation" onClick={() => setOpen(false)}><X /></Button></div>
      <nav className="flex-1 overflow-y-auto px-3 pb-5" aria-label="Admin navigation">
        {["Workspace", "Platform"].map((group) => <div key={group} className="mt-3"><p className="px-3 py-3 text-[10px] font-semibold uppercase tracking-[.15em] text-muted-foreground">{group}</p>
          {entries.filter((entry) => entry.group === group).map(({ href, label, Icon }) => <Button key={href} asChild variant="ghost" className="mb-1 h-10 w-full justify-start rounded-xl px-3 text-[13px] font-medium aria-[current=page]:bg-card" aria-current={pathname === href ? "page" : undefined}>
            <Link href={href}><Icon size={17} className="text-muted-foreground" />{label}</Link></Button>)}
        </div>)}
      </nav>
      <div className="border-t border-border p-4"><div className="mb-3 flex items-center gap-3"><span className="grid size-9 place-items-center rounded-xl bg-card text-sm font-semibold">{account.display_name.slice(0, 1)}</span><div className="min-w-0"><p className="truncate text-sm font-semibold">{account.display_name}</p><p className="truncate text-[11px] text-muted-foreground">{account.email}</p></div></div>
        <Button variant="ghost" size="sm" className="w-full justify-start text-muted-foreground" disabled={signOut.isPending} onClick={() => signOut.mutate()}><LogOut />Sign out</Button>
        {signOut.error && <p role="alert" className="text-xs text-destructive">{signOut.error.message}</p>}
      </div>
    </>;
  return <div className="admin-page min-h-dvh bg-card">
    <aside className="fixed inset-y-0 start-0 z-40 hidden w-64 flex-col border-e border-border bg-background lg:flex">{sidebar}</aside>
    <Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
      <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 start-0 z-50 flex w-64 flex-col border-e border-border bg-background shadow-xl">
        <Dialog.Title className="sr-only">Admin navigation</Dialog.Title>{sidebar}
      </Dialog.Content>
    </Dialog.Portal></Dialog.Root>
    <div className="lg:ps-64">
      <header className="sticky top-0 z-30 flex min-h-18 items-center justify-between gap-4 border-b border-border bg-background/95 px-5 backdrop-blur lg:px-8">
        <div className="flex items-center gap-3"><Button size="icon" variant="ghost" aria-label="Open navigation" className="lg:hidden" onClick={() => setOpen(true)}><Menu /></Button><PanelLeftClose size={17} className="hidden text-muted-foreground lg:block" /><span className="text-sm text-muted-foreground">Workspace</span><span className="text-muted-foreground">/</span><span className="text-sm font-medium">{title}</span></div>
        <div className="flex items-center gap-3"><Button asChild size="sm" variant="ghost" className="hidden sm:inline-flex"><Link href="/ride">Open passenger app<ArrowUpRight size={15} /></Link></Button><ThemeControl /></div>
      </header>
      <main className="page-enter mx-auto max-w-[1450px] px-5 py-7 lg:px-8 lg:py-9">{children}</main>
    </div>
  </div>;
}
