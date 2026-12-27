"use client";

import { useSyncExternalStore } from "react";

export type ThemeMode = "system" | "light" | "dark";
const key = "travide.theme";
const change = "travide-theme";
const preference = "(prefers-color-scheme: dark)";

function readMode(): ThemeMode {
  let mode: string | null = null;
  try {
    mode = localStorage.getItem(key);
  } catch {}
  return mode === "light" || mode === "dark" ? mode : "system";
}

function applyMode(mode: ThemeMode) {
  document.documentElement.dataset.theme =
    mode === "system"
      ? window.matchMedia(preference).matches
        ? "dark"
        : "light"
      : mode;
}

function subscribe(listener: () => void) {
  const media = window.matchMedia(preference);
  const syncTabs = (event: StorageEvent) => {
    if (event.key !== key && event.key !== null) return;
    applyMode(
      event.newValue === "light" || event.newValue === "dark"
        ? event.newValue
        : "system",
    );
    listener();
  };
  window.addEventListener(change, listener);
  window.addEventListener("storage", syncTabs);
  const systemChanged = () => {
    if (readMode() === "system") applyMode("system");
    listener();
  };
  media.addEventListener("change", systemChanged);
  return () => {
    window.removeEventListener(change, listener);
    window.removeEventListener("storage", syncTabs);
    media.removeEventListener("change", systemChanged);
  };
}

function setMode(mode: ThemeMode) {
  applyMode(mode);
  try {
    localStorage.setItem(key, mode);
  } catch {}
  window.dispatchEvent(new Event(change));
}

function isDark() {
  const mode = readMode();
  return (
    mode === "dark" ||
    (mode === "system" && window.matchMedia(preference).matches)
  );
}

export function useThemeMode() {
  const mode = useSyncExternalStore(
    subscribe,
    readMode,
    (): ThemeMode => "system",
  );
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  return { mode, dark, setMode };
}

function luminance(hex: string) {
  const channels = hex
    .slice(1)
    .match(/../g)!
    .map((part) => {
      const channel = parseInt(part, 16) / 255;
      return channel <= 0.04045
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

export function themeAccent(color: string | undefined, dark: boolean) {
  const fallback = dark ? "#f5f5f5" : "#141414";
  const surface = luminance(dark ? "#262626" : "#f5f5f5");
  const value =
    color && /^#[a-f0-9]{6}$/i.test(color) ? luminance(color) : surface;
  const accepted =
    Boolean(color) &&
    (Math.max(value, surface) + 0.05) / (Math.min(value, surface) + 0.05) >=
      4.5;
  const background = accepted ? color! : fallback;
  return {
    background,
    foreground: luminance(background) > 0.179 ? "#000000" : "#ffffff",
    accepted,
  };
}
