"use client";
import { useStrings } from "@/i18n/locale-provider";

import { useTableSearch } from "../../_hooks/use-table-search";

import { ArrowRight, ArrowUpDown, Search } from "lucide-react";
import Link from "next/link";
import { useTableState } from "../../_hooks/use-table-state";
import { TablePagination } from "../../_components/table-pagination";
import { useEffect, useState } from "react";

import { SortHeading } from "../../_components/sort-heading";
import { useSubmissions } from "../_hooks/use-submissions";
import { Alert, AlertDescription } from "./ui/alert";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { SelectField, SelectOption } from "./ui/select";
import { Skeleton } from "./ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./ui/table";

const statusLabels = {
  pending: "Pending",
  approved: "Approved",
  changes_requested: "Changes requested",
};
type QueueStatus = keyof typeof statusLabels;

export function SubmissionQueue() {
  const { t: tr, locale: uiLocale } = useStrings();

  const {
    state,
    change,
    sort: sortColumn,
  } = useTableState("-updated_at", "pending");
  const { status, mode, sort, q } = state;
  const [search, setSearch] = useState(q);
  useEffect(() => setSearch(q), [q]);
  useTableSearch(search, q, change);
  const query = useSubmissions(state);
  function changeFilter(name: string, value: string) {
    change({ [name]: value });
  }
  return (
    <section aria-label={tr("Route submissions")} className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {tr("Route submissions")}
      </h1>
      <div className="flex flex-wrap items-center gap-3">
        <form
          className="flex min-w-64 flex-1 gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            changeFilter("q", search.trim());
          }}
        >
          <Input
            aria-label={tr("Search route submissions")}
            placeholder={tr("Search terminal or destination")}
            className="bg-card"
            value={search}
            maxLength={120}
            onChange={(event) => setSearch(event.target.value)}
          />
          <Button
            type="submit"
            variant="outline"
            size="icon"
            aria-label={tr("Search")}
          >
            <Search />
          </Button>
        </form>
        <SelectField
          aria-label={tr("Status")}
          value={status}
          onValueChange={(value) => changeFilter("status", value)}
        >
          <SelectOption value="">{tr("All statuses")}</SelectOption>
          {Object.entries(statusLabels).map(([value, label]) => (
            <SelectOption key={value} value={value}>
              {tr(label)}
            </SelectOption>
          ))}
        </SelectField>
        <SelectField
          aria-label={tr("Transport type")}
          value={mode}
          onValueChange={(value) => changeFilter("mode", value)}
        >
          <SelectOption value="">{tr("All transport")}</SelectOption>
          <SelectOption value="minibus">{tr("Minibus")}</SelectOption>
          <SelectOption value="bus">{tr("Bus")}</SelectOption>
        </SelectField>
      </div>
      {query.isPending && (
        <Skeleton
          className="h-40 rounded-xl"
          aria-label={tr("Loading submissions")}
        />
      )}
      {query.isError && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{query.error.message}</AlertDescription>
        </Alert>
      )}
      {query.data && (
        <>
          <div className="overflow-hidden rounded-[22px] bg-background shadow-[var(--panel-shadow)]">
            <Table>
              <TableHeader className="bg-muted/60">
                <TableRow>
                  <TableHead className="pl-5">
                    <SortHeading
                      field="terminal_name"
                      label={tr("Route")}
                      sort={sort}
                      onSort={sortColumn}
                    />
                  </TableHead>
                  <TableHead>
                    <SortHeading
                      field="transport_mode"
                      label={tr("Type")}
                      sort={sort}
                      onSort={sortColumn}
                    />
                  </TableHead>
                  <TableHead>
                    <SortHeading
                      field="updated_at"
                      label={tr("Updated")}
                      sort={sort}
                      onSort={sortColumn}
                    />
                  </TableHead>
                  <TableHead>
                    <span className="sr-only">{tr("Review")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!query.data.items.length && (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="h-28 text-center text-muted-foreground"
                    >
                      {tr("No submissions found.")}
                    </TableCell>
                  </TableRow>
                )}
                {query.data.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="py-3 pl-5">
                      <p className="font-medium">
                        {item.terminal_name} → {item.destination_name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.subcity}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="capitalize">
                        {item.transport_mode}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {new Intl.DateTimeFormat("en", {
                        dateStyle: "medium",
                        timeZone: "Africa/Addis_Ababa",
                      }).format(new Date(item.updated_at))}
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link
                          href={`/admin/submissions/${item.id}`}
                          aria-label={`Review ${item.terminal_name} to ${item.destination_name}`}
                        >
                          <ArrowRight />
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <TablePagination
            page={query.data.page}
            pageCount={query.data.page_count}
            total={query.data.total}
            pageSize={query.data.page_size}
            pending={query.isFetching}
            change={change}
          />
        </>
      )}
    </section>
  );
}
