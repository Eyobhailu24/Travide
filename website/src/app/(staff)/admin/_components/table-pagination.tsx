"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { NativeSelect, NativeSelectOption } from "./ui/native-select";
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
            ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}`
            : "0 records"}
        </span>
        <label className="flex items-center gap-2">
          <span className="sr-only">Rows per page</span>
          <NativeSelect
            aria-label="Rows per page"
            className="rounded-lg border-0 bg-background px-2 text-xs outline-none"
            value={pageSize}
            onChange={(e) => change({ page_size: e.target.value })}
          >
            {[10, 25, 50, 100].map((n) => (
              <NativeSelectOption key={n}>{n}</NativeSelectOption>
            ))}
          </NativeSelect>
          <span>per page</span>
        </label>
      </div>
      <nav aria-label="Pagination" className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Previous page"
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
              aria-label={`Page ${n}`}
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
          aria-label="Next page"
          disabled={page >= pageCount || pending}
          onClick={() => change({ page: page + 1 })}
        >
          <ChevronRight />
        </Button>
      </nav>
    </div>
  );
}
