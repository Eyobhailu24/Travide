import "server-only";
import { cookies } from "next/headers";
import { resolveLocale, translate } from "./catalog";
export async function getServerStrings(requested?: string) {
  const locale = resolveLocale(
    requested ?? (await cookies()).get("travide.locale")?.value,
  );
  return {
    locale,
    t: (key: string, params?: Record<string, string | number>) =>
      translate(locale, key, params),
  };
}
