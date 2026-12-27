"use client";
import { LanguageSelect } from "@/app/_components/language-select";
import { useLanguagePreference } from "../_hooks/use-language-preference";

import { useStrings } from "@/i18n/locale-provider";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  Bell,
  BookOpen,
  ClipboardList,
  CreditCard,
  Footprints,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Paintbrush,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  ShieldCheck,
  Users,
  UserRound,
  History,
  X,
} from "lucide-react";
import Link from "next/link";
import type { Account } from "@/api/contracts";
import { ThemeControl } from "@/app/_components/theme-control";
import { useSignOut } from "../_hooks/use-sign-out";
import { useSidebar } from "../_hooks/use-sidebar";
import { Button } from "./ui/button";
import { Sheet, SheetContent, SheetTitle } from "./ui/sheet";
import { Tooltip } from "./ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "./ui/dropdown-menu";
const links = [
  {
    href: "/admin",
    label: "Overview",
    Icon: LayoutDashboard,
    permission: "staff.enter",
    group: "Workspace",
  },
  {
    href: "/admin/submissions",
    label: "Route reviews",
    Icon: ClipboardList,
    permission: "routes.review",
    group: "Workspace",
  },
  {
    href: "/admin/manage/terminals",
    label: "Terminals",
    Icon: MapPin,
    permission: "routes.review",
    group: "Workspace",
  },
  {
    href: "/admin/manage/coverage",
    label: "City coverage",
    Icon: Radio,
    permission: "routes.review",
    group: "Workspace",
  },
  {
    href: "/admin/transfers",
    label: "Transfers",
    Icon: Footprints,
    permission: "routes.review",
    group: "Workspace",
  },
  {
    href: "/admin/manage/directory",
    label: "Boarding directory",
    Icon: BookOpen,
    permission: "routes.review",
    group: "Workspace",
  },
  {
    href: "/admin/manage/reports",
    label: "Reports",
    Icon: ClipboardList,
    permission: "reviews.manage",
    group: "Workspace",
  },
  {
    href: "/admin/manage/users",
    label: "People",
    Icon: Users,
    permission: "access.manage",
    group: "Platform",
  },
  {
    href: "/admin/manage/roles",
    label: "Roles & permissions",
    Icon: ShieldCheck,
    permission: "access.manage",
    group: "Platform",
  },
  {
    href: "/admin/manage/templates",
    label: "Role templates",
    Icon: ShieldCheck,
    permission: "access.manage",
    group: "Platform",
  },
  {
    href: "/admin/manage/billing",
    label: "Subscriptions",
    Icon: CreditCard,
    permission: "billing.manage",
    group: "Platform",
  },
  {
    href: "/admin/notifications",
    label: "Notifications",
    Icon: Bell,
    permission: "notifications.manage",
    group: "Platform",
  },
  {
    href: "/admin/manage/sponsors",
    label: "Sponsors",
    Icon: Radio,
    permission: "ads.manage",
    group: "Platform",
  },
  {
    href: "/admin/manage/appearance",
    label: "Appearance",
    Icon: Paintbrush,
    permission: "appearance.publish",
    group: "Platform",
  },
  {
    href: "/admin/manage/audit",
    label: "Audit history",
    Icon: History,
    permission: "access.manage",
    group: "Platform",
  },
];
export function StaffHeader({
  account,
  children,
}: {
  account: Account;
  children: ReactNode;
}) {
  const { t: tr, locale: uiLocale } = useStrings();

  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { collapsed, toggle } = useSidebar();
  const signOut = useSignOut();
  const language = useLanguagePreference(account.display_name);
  useEffect(() => setOpen(false), [pathname]);
  const entries = links.filter((link) =>
    account.permissions.includes(link.permission),
  );
  const current =
    links.find(
      (link) => link.href !== "/admin" && pathname.startsWith(link.href),
    ) ?? links[0];
  const profile = pathname.startsWith("/admin/profile");
  const title = profile ? "My profile" : current.label;
  function sidebar(rail: boolean) {
    return (
      <>
        <div
          className={`flex h-22 items-center ${rail ? "justify-center" : "justify-between px-6"}`}
        >
          <Link
            href="/admin"
            aria-label={tr("Travide overview")}
            className="text-3xl font-extrabold tracking-[-.08em]"
          >
            {rail ? (
              "t."
            ) : (
              <>
                {tr("travide")}
                <span className="text-[var(--location)]">.</span>
              </>
            )}
          </Link>
          <Button
            size="icon"
            variant="ghost"
            className="lg:hidden"
            aria-label={tr("Close navigation")}
            onClick={() => setOpen(false)}
          >
            <X />
          </Button>
        </div>
        <nav
          id={rail ? "admin-rail" : "admin-navigation"}
          className="flex-1 overflow-y-auto px-3 pb-5"
          aria-label={tr("Admin navigation")}
        >
          {["Workspace", "Platform"].map((group) => (
            <div key={tr(group)} className="mt-4">
              {rail ? (
                <div className="mx-3 mb-3 h-px bg-border/30" />
              ) : (
                <p className="px-3 pb-3 text-[10px] font-semibold uppercase tracking-[.13em] text-muted-foreground">
                  {tr(group)}
                </p>
              )}
              {entries
                .filter((entry) => entry.group === group)
                .map(({ href, label, Icon }) => {
                  const active =
                    href === "/admin"
                      ? pathname === href
                      : pathname.startsWith(href);
                  const item = (
                    <Button
                      asChild
                      variant="ghost"
                      className={`mb-1.5 h-11 w-full rounded-xl ${rail ? "justify-center px-0" : "justify-start px-3"} ${active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}
                    >
                      <Link
                        href={href}
                        aria-current={active ? "page" : undefined}
                        aria-label={rail ? label : undefined}
                      >
                        <Icon size={18} />
                        {!rail && <span>{tr(label)}</span>}
                      </Link>
                    </Button>
                  );
                  return rail ? (
                    <Tooltip key={href} label={tr(label)}>
                      {item}
                    </Tooltip>
                  ) : (
                    <div key={href}>{item}</div>
                  );
                })}
            </div>
          ))}
        </nav>
        <div className="p-3">
          <Button
            asChild
            variant="ghost"
            className={`h-auto min-h-14 w-full rounded-2xl ${rail ? "px-0" : "justify-start px-3"}`}
          >
            <Link href="/admin/profile" aria-label={tr("My profile")}>
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-background font-semibold shadow-sm">
                {account.display_name.slice(0, 1)}
              </span>
              {!rail && (
                <span className="min-w-0 text-start">
                  <span className="block truncate text-sm font-semibold">
                    {account.display_name}
                  </span>
                  <span className="block max-w-36 truncate text-[11px] font-normal text-muted-foreground">
                    {account.email}
                  </span>
                </span>
              )}
            </Link>
          </Button>
        </div>
      </>
    );
  }
  return (
    <div className="admin-page min-h-dvh">
      <a
        href="#admin-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[100] focus:rounded-xl focus:bg-background focus:p-4"
      >
        {tr("Skip to content")}
      </a>
      <aside
        className={`admin-sidebar fixed inset-y-0 start-0 z-40 hidden flex-col bg-card transition-[width] duration-200 lg:flex ${collapsed ? "w-20" : "w-64"}`}
      >
        {sidebar(collapsed)}
      </aside>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          aria-describedby={undefined}
          className="border-transparent"
        >
          <SheetTitle className="sr-only">{tr("Admin navigation")}</SheetTitle>
          {sidebar(false)}
        </SheetContent>
      </Sheet>
      <div
        className={`transition-[padding] duration-200 ${collapsed ? "lg:ps-20" : "lg:ps-64"}`}
      >
        <header className="sticky top-0 z-30 flex min-h-20 items-center justify-between gap-4 bg-background/90 px-5 backdrop-blur-xl lg:px-9">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              size="icon"
              variant="ghost"
              aria-label={tr("Open navigation")}
              className="lg:hidden"
              onClick={() => setOpen(true)}
            >
              <Menu />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label={
                collapsed ? tr("Expand sidebar") : tr("Collapse sidebar")
              }
              aria-expanded={!collapsed}
              className="hidden lg:inline-flex"
              onClick={toggle}
            >
              {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            </Button>
            <nav
              aria-label={tr("Breadcrumb")}
              className="flex min-w-0 items-center gap-2 text-sm"
            >
              <Link
                href="/admin"
                className="text-muted-foreground hover:text-foreground"
              >
                {tr("Workspace")}
              </Link>
              <span className="text-muted-foreground/50">/</span>
              <span className="truncate font-medium">{tr(title)}</span>
            </nav>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              asChild
              size="sm"
              variant="ghost"
              className="hidden sm:inline-flex"
            >
              <Link href="/">
                {tr("View website")}
                <ArrowUpRight size={15} />
              </Link>
            </Button>
            <LanguageSelect
              onValueChange={(value) => language.mutate(value)}
              disabled={language.isPending}
            />
            <ThemeControl />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={tr("Account menu")}
                  className="rounded-full bg-card"
                >
                  {account.display_name.slice(0, 1)}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <Link href="/admin/profile">
                    <UserRound size={16} />
                    {tr("My profile")}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  disabled={signOut.isPending}
                  onSelect={() => signOut.mutate()}
                >
                  <LogOut size={16} />
                  {tr("Sign out")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        {language.error && (
          <p role="alert" className="px-9 text-sm text-destructive">
            {language.error.message}
          </p>
        )}
        {signOut.error && (
          <p role="alert" className="px-9 text-sm text-destructive">
            {signOut.error.message}
          </p>
        )}
        <main
          id="admin-content"
          className="page-enter mx-auto max-w-[1520px] px-5 py-7 lg:px-9 lg:py-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
