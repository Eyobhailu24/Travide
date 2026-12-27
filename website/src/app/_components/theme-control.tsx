"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useThemeMode } from "@/styles/theme";
import { Button } from "./ui/button";

export function ThemeControl({ am = false }: { am?: boolean }) {
  const { mode, setMode } = useThemeMode();
  const choices = [
    { value: "system", label: am ? "የመሣሪያው ገጽታ" : "System", Icon: Monitor },
    { value: "light", label: am ? "ብርሃን" : "Light", Icon: Sun },
    { value: "dark", label: am ? "ጨለማ" : "Dark", Icon: Moon },
  ] as const;
  return <div role="group" aria-label={am ? "ገጽታ" : "Appearance"} className="inline-flex rounded-lg border bg-background p-0.5">
    {choices.map(({ value, label, Icon }) => <Button key={value} type="button" size="icon" variant="ghost"
      aria-label={label} aria-pressed={mode === value} title={label}
      className="size-8 aria-pressed:bg-muted aria-pressed:text-primary"
      onClick={() => setMode(value)}><Icon /></Button>)}
  </div>;
}
