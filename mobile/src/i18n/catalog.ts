import am from "./am.json";
import om from "./om.json";
export type Locale = "en" | "am" | "om";
export const languages = [
  { value: "en", label: "English" },
  { value: "am", label: "አማርኛ" },
  { value: "om", label: "Afaan Oromoo" },
] as const;
export function resolveLocale(value: unknown): Locale {
  return value === "am" || value === "om" ? value : "en";
}
export function translate(
  locale: Locale,
  key: string,
  params?: Record<string, string | number>,
) {
  const normalized = key.trim().replace(/\s+/g, " ");
  const dictionary: Record<string, string> =
    locale === "am" ? am : locale === "om" ? om : {};
  const translated = dictionary[normalized];
  let result =
    translated === undefined
      ? key
      : (key.match(/^\s*/)?.[0] ?? "") +
        translated +
        (key.match(/\s*$/)?.[0] ?? "");
  if (params)
    for (const [name, value] of Object.entries(params))
      result = result.replaceAll("{" + name + "}", String(value));
  return result;
}
export function eventText<
  T extends {
    title: string;
    body: string;
    title_am?: string | null;
    body_am?: string | null;
    title_om?: string | null;
    body_om?: string | null;
  },
>(event: T, locale: Locale) {
  return {
    title:
      locale === "om"
        ? event.title_om || event.title
        : locale === "am"
          ? event.title_am || event.title
          : event.title,
    body:
      locale === "om"
        ? event.body_om || event.body
        : locale === "am"
          ? event.body_am || event.body
          : event.body,
  };
}

export function localize(record: object, key: string, locale: Locale) {
  const values = record as Record<string, unknown>;
  return String(
    values[locale === "en" ? key : key + "_" + locale] || values[key] || "",
  );
}
