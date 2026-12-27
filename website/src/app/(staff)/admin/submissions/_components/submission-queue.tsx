"use client";

import { ArrowRight, ChevronLeft, ChevronRight, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { useSubmissions } from "../_hooks/use-submissions";
import { Alert, AlertDescription } from "./ui/alert";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { NativeSelect, NativeSelectOption } from "./ui/native-select";
import { Skeleton } from "./ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";

const statusLabels = { pending: "Pending", approved: "Approved", changes_requested: "Changes requested" };
type QueueStatus = keyof typeof statusLabels;

export function SubmissionQueue() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const statusParam = params.get("status");
  const status = statusParam && Object.hasOwn(statusLabels, statusParam) ? statusParam as QueueStatus : "pending";
  const modeParam = params.get("mode");
  const mode = modeParam === "minibus" || modeParam === "bus" ? modeParam : "";
  const sort = params.get("sort") === "updated_at" ? "updated_at" : "-updated_at";
  const q = (params.get("q") ?? "").slice(0, 120);
  const [search, setSearch] = useState(q);
  const [cursorStack, setCursorStack] = useState<(string | null)[]>([null]);
  const cursor = cursorStack[cursorStack.length - 1];
  const query = useSubmissions({ status, mode, sort, q, cursor });

  useEffect(() => { setSearch(q); setCursorStack([null]); }, [status, mode, sort, q]);

  function changeFilter(name: string, value: string) {
    const updated = new URLSearchParams(params);
    if (value) updated.set(name, value);
    else updated.delete(name);
    setCursorStack([null]);
    router.replace(updated.size ? `${pathname}?${updated}` : pathname);
  }

  return (
    <section aria-label="Route submissions" className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Route submissions</h1>
      <div className="flex flex-wrap items-center gap-3">
        <form className="flex min-w-64 flex-1 gap-2" onSubmit={(event) => {
          event.preventDefault(); changeFilter("q", search.trim());
        }}>
          <Input aria-label="Search route submissions" placeholder="Search terminal or destination" className="bg-card"
            value={search} maxLength={120} onChange={(event) => setSearch(event.target.value)} />
          <Button type="submit" variant="outline" size="icon" aria-label="Search"><Search /></Button>
        </form>
        <NativeSelect aria-label="Status" value={status} onChange={(event) => changeFilter("status", event.target.value)}>
          {Object.entries(statusLabels).map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
        </NativeSelect>
        <NativeSelect aria-label="Transport type" value={mode} onChange={(event) => changeFilter("mode", event.target.value)}>
          <NativeSelectOption value="">All transport</NativeSelectOption><NativeSelectOption value="minibus">Minibus</NativeSelectOption>
          <NativeSelectOption value="bus">Bus</NativeSelectOption>
        </NativeSelect>
        <NativeSelect aria-label="Sort submissions" value={sort} onChange={(event) => changeFilter("sort", event.target.value)}>
          <NativeSelectOption value="-updated_at">Newest first</NativeSelectOption><NativeSelectOption value="updated_at">Oldest first</NativeSelectOption>
        </NativeSelect>
      </div>
      {query.isPending && <Skeleton className="h-40 rounded-xl" aria-label="Loading submissions" />}
      {query.isError && <Alert variant="destructive" role="alert"><AlertDescription>{query.error.message}</AlertDescription></Alert>}
      {query.data && <>
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <Table>
            <TableHeader className="bg-muted/60"><TableRow>
              <TableHead className="pl-5">Route</TableHead><TableHead>Type</TableHead><TableHead>Updated</TableHead><TableHead><span className="sr-only">Review</span></TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {!query.data.items.length && <TableRow><TableCell colSpan={4} className="h-28 text-center text-muted-foreground">No submissions found.</TableCell></TableRow>}
              {query.data.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="py-3 pl-5"><p className="font-medium">{item.terminal_name} → {item.destination_name}</p>
                    <p className="text-xs text-muted-foreground">{item.subcity}</p></TableCell>
                  <TableCell><Badge variant="secondary" className="capitalize">{item.transport_mode}</Badge></TableCell>
                  <TableCell>{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "Africa/Addis_Ababa" }).format(new Date(item.updated_at))}</TableCell>
                  <TableCell className="pr-4 text-right"><Button asChild variant="ghost" size="sm">
                    <Link href={`/admin/submissions/${item.id}`} aria-label={`Review ${item.terminal_name} to ${item.destination_name}`}><ArrowRight /></Link>
                  </Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" disabled={cursorStack.length < 2 || query.isPlaceholderData}
            onClick={() => setCursorStack((stack) => stack.slice(0, -1))}><ChevronLeft /> Previous</Button>
          <Button variant="outline" size="sm" disabled={!query.data.next_cursor || query.isPlaceholderData}
            onClick={() => { const next = query.data.next_cursor; if (next) setCursorStack((stack) => [...stack, next]); }}>
            Next <ChevronRight />
          </Button>
        </div>
      </>}
    </section>
  );
}
