"use client";

import { ClipboardList, Footprints, LogOut, Route, Settings2 } from "lucide-react";
import Link from "next/link";

import { useSignOut } from "../_hooks/use-sign-out";
import { ThemeControl } from "@/app/_components/theme-control";
import { Button } from "./ui/button";

export function StaffHeader({ name }: { name: string }) {
  const signOut = useSignOut();
  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-5">
        <div className="flex flex-wrap items-center gap-1 py-2 sm:gap-3">
          <Link href="/admin" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground"><Route size={18} /></span>
            Travide
          </Link>
          <Button asChild variant="ghost" size="sm"><Link href="/admin/submissions"><ClipboardList /> Submissions</Link></Button>
          <Button asChild variant="ghost" size="sm"><Link href="/admin/transfers"><Footprints /> Transfers</Link></Button>
          <Button asChild variant="ghost" size="sm"><Link href="/admin/manage"><Settings2 /> Manage</Link></Button>
        </div>
        <div className="flex items-center gap-3">
          <ThemeControl />
          <span className="hidden text-sm text-muted-foreground sm:block">{name}</span>
          <Button type="button" variant="ghost" size="icon" aria-label="Sign out" title="Sign out"
            disabled={signOut.isPending} onClick={() => signOut.mutate()}><LogOut /></Button>
          {signOut.isError && <span role="alert" className="text-sm text-destructive">Try signing out again.</span>}
        </div>
      </div>
    </header>
  );
}
