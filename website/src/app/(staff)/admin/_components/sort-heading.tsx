"use client";
import { useStrings } from "@/i18n/locale-provider";

import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { Button } from "./ui/button";
export function SortHeading({
  field,
  label,
  sort,
  onSort,
}: {
  field: string;
  label: string;
  sort: string;
  onSort: (field: string) => void;
}) {
  const { t: tr, locale: uiLocale } = useStrings();

  const active = sort.replace(/^-/, "") === field;
  return (
    <Button
      variant="ghost"
      size="sm"
      className="-ms-2 h-8 text-xs"
      aria-label={`${label}: ${active ? (sort.startsWith("-") ? "descending" : "ascending") : "unsorted"}. Sort column`}
      onClick={() => onSort(field)}
    >
      {tr(label)}
      {active ? (
        sort.startsWith("-") ? (
          <ArrowDown size={13} />
        ) : (
          <ArrowUp size={13} />
        )
      ) : (
        <ArrowUpDown size={13} className="opacity-40" />
      )}
    </Button>
  );
}
