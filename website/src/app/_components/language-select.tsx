"use client";
import { useEffect, useRef } from "react";
import { useLocale, useStrings } from "@/i18n/locale-provider";
import { languages, type Locale } from "@/i18n/catalog";
import { SelectField, SelectOption } from "./ui/select";
export function LanguageSelect({
  value,
  onValueChange,
  disabled,
}: {
  value?: Locale;
  onValueChange?: (locale: Locale) => void;
  disabled?: boolean;
}) {
  const { locale, setLocale } = useLocale();
  const { t } = useStrings();
  const synchronized = useRef<Locale | undefined>(undefined);
  useEffect(() => {
    if (!value || synchronized.current === value) return;
    synchronized.current = value;
    if (value !== locale) setLocale(value);
  }, [value, locale, setLocale]);
  return (
    <SelectField
      aria-label={t("Language")}
      size="sm"
      className="min-w-28"
      value={value ?? locale}
      disabled={disabled}
      onValueChange={(value) => (onValueChange ?? setLocale)(value as Locale)}
    >
      {languages.map((language) => (
        <SelectOption key={language.value} value={language.value}>
          {language.label}
        </SelectOption>
      ))}
    </SelectField>
  );
}
