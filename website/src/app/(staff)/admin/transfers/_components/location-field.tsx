"use client";
import { useStrings } from "@/i18n/locale-provider";

import { useState } from "react";

import type { BoardingLocation } from "@/api/contracts";
import { useBoardingLocations } from "../_hooks/use-transfer-links";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

export function LocationField({
  name,
  value,
  change,
}: {
  name: string;
  value: BoardingLocation | null;
  change: (location: BoardingLocation | null) => void;
}) {
  const { t: tr, locale: uiLocale } = useStrings();

  const [input, setInput] = useState("");
  const result = useBoardingLocations(value ? "" : input);
  return (
    <div className="grid gap-2">
      <Label htmlFor={name}>
        {name === "from" ? tr("Get off at") : tr("Board again at")}
      </Label>
      {value ? (
        <div className="flex items-center justify-between gap-2 rounded-md border px-3 py-1.5">
          <span className="text-sm font-medium">{value.name}</span>
          <Button
            id={name}
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              change(null);
              setInput("");
            }}
          >
            {tr("Change")}
          </Button>
        </div>
      ) : (
        <>
          <Input
            id={name}
            autoComplete="off"
            value={input}
            maxLength={120}
            placeholder={tr("Search published stops")}
            onChange={(event) => setInput(event.target.value)}
          />
          {result.isError && (
            <p className="text-sm text-destructive" role="alert">
              {result.error.message}
            </p>
          )}
          {result.data?.items.map((item) => (
            <Button
              key={item.id}
              className="justify-start text-left"
              type="button"
              variant="outline"
              onClick={() => change(item)}
            >
              <span className="truncate">
                {item.name}
                {item.landmark ? ` · ${item.landmark}` : ""}
              </span>
            </Button>
          ))}
        </>
      )}
    </div>
  );
}
