"use client";
import { useStrings } from "@/i18n/locale-provider";

import { Moon, Sun } from "lucide-react";
import { useThemeMode } from "@/styles/theme";
import { Button } from "./ui/button";
export function ThemeControl({ am = false }: { am?: boolean }) {
  const { t: tr, locale: uiLocale } = useStrings();

  const { dark, setMode } = useThemeMode();
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="relative size-10 rounded-xl"
      aria-label={tr(label)}
      title={tr(label)}
      onClick={() => setMode(dark ? "light" : "dark")}
    >
      <Sun
        className={`absolute transition-all duration-200 ${dark ? "rotate-90 scale-0" : "rotate-0 scale-100"}`}
      />
      <Moon
        className={`transition-all duration-200 ${dark ? "rotate-0 scale-100" : "-rotate-90 scale-0"}`}
      />
    </Button>
  );
}
