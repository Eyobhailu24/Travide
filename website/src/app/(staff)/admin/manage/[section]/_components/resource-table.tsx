"use client";
import { useStrings } from "@/i18n/locale-provider";

import { ArrowDown, ArrowUp, ArrowUpDown, MoreHorizontal } from "lucide-react";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../../_components/ui/dropdown-menu";
import { columns } from "./resource-columns";
import type { Row } from "../_hooks/use-management";
export function resourceId(row: Row) {
  return String(row.id ?? row.code ?? row.subcity);
}
export function resourceLabel(row: Row) {
  return String(
    row.display_name ??
      row.label ??
      row.title ??
      row.name ??
      row.subcity ??
      row.action ??
      row.provider ??
      row.reason ??
      row.id,
  );
}
function cell(
  key: string,
  value: unknown,
  tr: (key: string, params?: Record<string, string | number>) => string,
  locale: string,
) {
  if (value === null || value === undefined) return "?";
  if (key.endsWith("_at") || key === "valid_until")
    return new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeZone: "Africa/Addis_Ababa",
    }).format(new Date(String(value)));
  if (key === "active") return tr(value ? "Active" : "Suspended");
  if (key === "permissions")
    return tr("{count} permissions", {
      count: Array.isArray(value) ? value.length : 0,
    });
  if (key === "amount_minor") return `${Number(value) / 100} ETB`;
  return Array.isArray(value)
    ? value.join(", ")
    : ["status", "transport_mode", "provider"].includes(key)
      ? tr(String(value).replaceAll("_", " "))
      : String(value).replaceAll("_", " ");
}
export type RowAction = {
  label: string;
  run: () => void;
  danger?: boolean;
  disabled?: boolean;
};
export function ResourceTable({
  section,
  rows,
  sort,
  onSort,
  pending,
  actions,
}: {
  section: string;
  rows: Row[];
  sort: string;
  onSort: (field: string) => void;
  pending?: boolean;
  actions: (row: Row) => RowAction[];
}) {
  const { t: tr, locale: uiLocale } = useStrings();

  const cols = columns[section] ?? [
    { key: "subcity", label: "Subcity" },
    { key: "published", label: "Routes" },
    { key: "pending", label: "Pending" },
    { key: "registered_terminals", label: "Terminals" },
  ];
  return (
    <div
      className="overflow-x-auto rounded-[22px] bg-background shadow-[var(--panel-shadow)]"
      aria-busy={pending}
    >
      <table className="w-full text-left text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr>
            {cols.map((col) => (
              <th
                key={col.key}
                scope="col"
                aria-sort={
                  col.sort && sort.replace(/^-/, "") === col.sort
                    ? sort.startsWith("-")
                      ? "descending"
                      : "ascending"
                    : col.sort
                      ? "none"
                      : undefined
                }
                className="whitespace-nowrap px-5 py-4 font-medium"
              >
                {col.sort ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="-ms-2 h-8 text-xs"
                    onClick={() => onSort(col.sort!)}
                  >
                    {tr(col.label)}
                    {sort.replace(/^-/, "") === col.sort ? (
                      sort.startsWith("-") ? (
                        <ArrowDown size={13} />
                      ) : (
                        <ArrowUp size={13} />
                      )
                    ) : (
                      <ArrowUpDown size={13} className="opacity-40" />
                    )}
                  </Button>
                ) : (
                  col.label
                )}
              </th>
            ))}
            <th className="w-16 px-5">
              <span className="sr-only">{tr("Actions")}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {pending &&
            !rows.length &&
            Array.from({ length: 5 }, (_, n) => (
              <tr key={n}>
                {cols.map((col) => (
                  <td key={col.key} className="px-5 py-5">
                    <div className="h-4 animate-pulse rounded bg-card" />
                  </td>
                ))}
                <td />
              </tr>
            ))}
          {!pending && !rows.length && (
            <tr>
              <td
                colSpan={cols.length + 1}
                className="h-40 text-center text-sm text-muted-foreground"
              >
                {tr("No records match your filters.")}
              </td>
            </tr>
          )}
          {rows.map((row) => (
            <tr
              key={resourceId(row)}
              className="border-t border-border/25 hover:bg-card/40"
            >
              {cols.map((col, i) => (
                <td
                  key={col.key}
                  className={`max-w-sm px-5 py-4 ${i === 0 ? "font-medium" : "text-muted-foreground"}`}
                >
                  <span className="line-clamp-2">
                    {cell(col.key, row[col.key], tr, uiLocale)}
                  </span>
                </td>
              ))}
              <td className="px-4 text-end">
                {actions(row).length > 0 && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Actions for ${resourceLabel(row)}`}
                      >
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {actions(row).map((action) => (
                        <DropdownMenuItem
                          key={tr(action.label)}
                          disabled={action.disabled}
                          onSelect={action.run}
                          className={
                            action.danger ? "text-destructive" : undefined
                          }
                        >
                          {tr(action.label)}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
