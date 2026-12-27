"use client";
export function getPortalContainer() {
  return typeof document === "undefined"
    ? undefined
    : (document.querySelector<HTMLElement>(".site-theme") ?? undefined);
}
