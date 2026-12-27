"use client";
import { Moon, Sun } from "lucide-react";
import { useThemeMode } from "@/styles/theme";
import { Button } from "./ui/button";
export function ThemeControl({ am = false }: { am?: boolean }) {
  const { dark, setMode } = useThemeMode();
  const label = am
    ? "ገጽታ ቀይር"
    : dark
      ? "Switch to light mode"
      : "Switch to dark mode";
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="relative size-10 rounded-xl"
      aria-label={label}
      title={label}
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
