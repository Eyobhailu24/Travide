"use client";
import { useStrings } from "@/i18n/locale-provider";
import { LocateFixed, Search } from "lucide-react";
import type { CSSProperties } from "react";
import { themeAccent } from "@/styles/theme";
import { Button } from "./ui/button";

export function AppearancePreview({
  light,
  dark,
  effect,
}: {
  light: string;
  dark: string;
  effect: string;
}) {
  const { t: tr, locale: uiLocale } = useStrings();

  return (
    <div className="col-span-full grid gap-2 sm:grid-cols-2">
      {([false, true] as const).map((night) => {
        const accent = themeAccent(night ? dark : light, night);
        const style = {
          "--dark": night ? 1 : 0,
          "--light-primary": accent.background,
          "--light-primary-foreground": accent.foreground,
          "--dark-primary": accent.background,
          "--dark-primary-foreground": accent.foreground,
        } as CSSProperties;
        return (
          <div
            key={String(night)}
            style={style}
            className="theme-preview grid gap-2 rounded-xl border border-border bg-background p-3 text-foreground"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-muted-foreground">
                {night ? tr("Dark preview") : tr("Light preview")}
              </p>
              {effect !== "none" && (
                <span className="seasonal-mark text-primary" aria-hidden="true">
                  {effect === "snow" ? "❄" : "◆"}
                </span>
              )}
            </div>
            <p className="flex items-center gap-2 text-sm">
              <LocateFixed size={15} className="text-[var(--location)]" />{" "}
              {tr("Current location")}
            </p>
            <Button
              type="button"
              size="sm"
              className="w-fit"
              tabIndex={-1}
              aria-hidden="true"
            >
              <Search /> {tr("Where to?")}
            </Button>
            {!accent.accepted && (
              <p className="text-xs text-muted-foreground">
                {tr(
                  "The default theme color is used when the accent has insufficient contrast.",
                )}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
