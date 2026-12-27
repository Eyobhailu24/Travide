"use client";
import { useStrings } from "@/i18n/locale-provider";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { SelectField, SelectOption } from "./ui/select";
import { Button } from "./ui/button";
export function TablePagination({
  page,
  pageCount,
  total,
  pageSize,
  pending,
  change,
}: {
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
  pending?: boolean;
  change: (values: Record<string, string | number>) => void;
}) {
  const { t: tr, locale: uiLocale } = useStrings();

  const pages = Array.from(
    new Set(
      [1, page - 1, page, page + 1, pageCount].filter(
        (n) => n > 0 && n <= pageCount,
      ),
    ),
  ).sort((a, b) => a - b);
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 pt-2 text-xs text-muted-foreground">
      <div className="flex items-center gap-3">
        <span>
          {total
            ? tr("{start}–{end} of {total}", {
                start: (page - 1) * pageSize + 1,
                end: Math.min(page * pageSize, total),
                total,
              })
            : tr("0 records")}
        </span>
        <label className="flex items-center gap-2">
          <span className="sr-only">{tr("Rows per page")}</span>
          <SelectField
            aria-label={tr("Rows per page")}
            className="rounded-lg border-0 bg-background px-2 text-xs outline-none"
            value={pageSize}
            onValueChange={(value) => change({ page_size: value })}
          >
            {[10, 25, 50, 100].map((n) => (
              <SelectOption key={n}>{n}</SelectOption>
            ))}
          </SelectField>
          <span>{tr("per page")}</span>
        </label>
      </div>
      <nav aria-label={tr("Pagination")} className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={tr("Previous page")}
          disabled={page <= 1 || pending}
          onClick={() => change({ page: page - 1 })}
        >
          <ChevronLeft />
        </Button>
        {pages.map((n, index) => (
          <span key={n} className="flex items-center gap-1">
            {index > 0 && n - pages[index - 1] > 1 && (
              <span className="px-1">…</span>
            )}
            <Button
              variant={n === page ? "default" : "ghost"}
              size="icon-sm"
              aria-current={n === page ? "page" : undefined}
              aria-label={tr("Page {page}", { page: n })}
              disabled={pending}
              onClick={() => change({ page: n })}
            >
              {n}
            </Button>
          </span>
        ))}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={tr("Next page")}
          disabled={page >= pageCount || pending}
          onClick={() => change({ page: page + 1 })}
        >
          <ChevronRight />
        </Button>
      </nav>
    </div>
  );
}
