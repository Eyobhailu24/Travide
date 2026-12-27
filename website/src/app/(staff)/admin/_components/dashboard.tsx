"use client";
import { useStrings } from "@/i18n/locale-provider";

import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  ClipboardList,
  MapPin,
  Radio,
  Route,
} from "lucide-react";
import type { Account } from "@/api/contracts";
import { useDashboard } from "../_hooks/use-dashboard";
import { Button } from "./ui/button";
import { Card } from "./ui/card";

export function Dashboard({ account }: { account: Account }) {
  const { t: tr, locale: uiLocale } = useStrings();

  const { coverage, queue } = useDashboard(account);
  const rows = coverage.data?.items ?? [];
  const review = account.permissions.includes("routes.review");
  const stats = [
    {
      title: "Published routes",
      key: "published",
      Icon: Route,
      href: "/admin/submissions?status=approved",
    },
    {
      title: "Routes awaiting review",
      key: "pending",
      Icon: ClipboardList,
      href: "/admin/submissions",
    },
    {
      title: "Registered terminals",
      key: "registered_terminals",
      Icon: MapPin,
      href: "/admin/manage/terminals",
    },
    {
      title: "Terminal reviews",
      key: "pending_terminals",
      Icon: Radio,
      href: "/admin/manage/terminals",
    },
  ] as const;
  const max = Math.max(1, ...rows.map((row) => row.published));
  return (
    <section className="grid gap-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-sm text-muted-foreground">
            {tr("Welcome back,")}
            {account.display_name}.
          </p>
          <h1 className="text-3xl font-semibold tracking-[-.045em]">
            {tr("Your city at a glance.")}
          </h1>
        </div>
        {review && (
          <Button asChild className="rounded-xl">
            <Link href="/admin/submissions">
              {tr("Review submissions")}
              <ArrowUpRight />
            </Link>
          </Button>
        )}
      </div>
      {coverage.error && (
        <p role="alert" className="text-sm text-destructive">
          {coverage.error.message}
        </p>
      )}
      {review && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map(({ title, key, Icon, href }) => (
            <Card key={title} className="lift gap-0 bg-background p-0">
              <Link href={href} className="block rounded-[18px] p-5">
                <div className="flex items-center justify-between">
                  <span className="grid size-10 place-items-center rounded-xl bg-card">
                    <Icon size={19} />
                  </span>
                  <ArrowUpRight size={16} className="text-muted-foreground" />
                </div>
                <p className="mt-5 text-3xl font-semibold tabular-nums tracking-tight">
                  {coverage.isPending
                    ? "…"
                    : coverage.error
                      ? "—"
                      : rows.reduce((sum, row) => sum + row[key], 0)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {tr(title)}
                </p>
              </Link>
            </Card>
          ))}
        </div>
      )}
      {review && (
        <div className="grid items-start gap-5 xl:grid-cols-[1.6fr_1fr]">
          <Card className="gap-0 overflow-hidden bg-background py-0">
            <div className="flex items-center justify-between gap-3 p-5">
              <div>
                <h2 className="font-semibold">{tr("Needs your attention")}</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {tr("Latest route submissions")}
                </p>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link href="/admin/submissions">
                  {tr("View all")}
                  <ArrowRight />
                </Link>
              </Button>
            </div>
            {queue.error && (
              <p role="alert" className="p-5 text-sm text-destructive">
                {queue.error.message}
              </p>
            )}
            {queue.isPending && (
              <p className="p-5 text-sm text-muted-foreground">
                {tr("Loading submissions…")}
              </p>
            )}
            {queue.data?.items.length === 0 && (
              <div className="flex min-h-52 flex-col items-center justify-center gap-3 px-5 text-center">
                <span className="grid size-12 place-items-center rounded-2xl bg-card">
                  <ClipboardList size={22} />
                </span>
                <p className="text-sm font-semibold">
                  {tr("You're all caught up.")}
                </p>
                <p className="text-xs text-muted-foreground">
                  {tr("New submissions will appear here.")}
                </p>
              </div>
            )}
            {queue.data?.items.map((item) => (
              <Link
                key={item.id}
                href={"/admin/submissions/" + item.id}
                className="flex items-center gap-3 border-t border-border px-5 py-4 hover:bg-card"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-card">
                  <Route size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {item.terminal_name} → {item.destination_name}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {item.subcity} ·{" "}
                    {item.transport_mode === "bus"
                      ? tr("Bus")
                      : tr("Minibus taxi")}
                  </p>
                </div>
                <ArrowUpRight size={17} className="text-muted-foreground" />
              </Link>
            ))}
          </Card>
          <Card className="gap-0 bg-background p-5">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="font-semibold">{tr("Coverage by subcity")}</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {tr("Published routes")}
                </p>
              </div>
              <Radio size={18} className="text-muted-foreground" />
            </div>
            <div className="grid gap-4">
              {rows.map((row) => (
                <div key={row.subcity}>
                  <div className="mb-2 flex justify-between gap-4 text-xs">
                    <span>{row.subcity}</span>
                    <span className="font-medium tabular-nums">
                      {row.published}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-card">
                    <div
                      className="h-full rounded-full bg-foreground"
                      style={{ width: (row.published / max) * 100 + "%" }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <Button
              asChild
              variant="ghost"
              className="mt-5 w-full justify-between"
              size="sm"
            >
              <Link href="/admin/manage/coverage">
                {tr("Open coverage dashboard")}
                <ArrowUpRight />
              </Link>
            </Button>
          </Card>
        </div>
      )}
      <Card className="bg-background py-0">
        <Link
          href="/admin/manage"
          className="flex items-center justify-between gap-4 p-5"
        >
          <div>
            <p className="font-semibold">{tr("Make Travide your own.")}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {tr("People, permissions, subscriptions, and appearance.")}
            </p>
          </div>
          <ArrowDownRight size={23} />
        </Link>
      </Card>
    </section>
  );
}
