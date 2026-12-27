"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { resolveLocale, translate, type Locale } from "./catalog";
const Context = createContext<{
  locale: Locale;
  setLocale: (locale: Locale) => void;
}>({ locale: "en", setLocale: () => undefined });
export function LocaleProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: ReactNode;
}) {
  const [locale, update] = useState(initialLocale);
  const router = useRouter();
  const previousServerLocale = useRef(initialLocale);
  useEffect(() => {
    if (previousServerLocale.current === initialLocale) return;
    previousServerLocale.current = initialLocale;
    update(initialLocale);
  }, [initialLocale]);
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  const setLocale = useCallback(
    (next: Locale) => {
      update(next);
      document.documentElement.lang = next;
      document.cookie = `travide.locale=${next}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
      try {
        localStorage.setItem("travide.locale", next);
      } catch {}
      if (location.pathname === "/") {
        const query = new URLSearchParams(location.search);
        query.set("lang", next);
        router.replace(`/?${query}${location.hash}`, { scroll: false });
      } else router.refresh();
    },
    [router],
  );
  return (
    <Context.Provider value={{ locale, setLocale }}>
      {children}
    </Context.Provider>
  );
}
export function useLocale() {
  return useContext(Context);
}
export function useStrings() {
  const { locale } = useLocale();
  return {
    locale,
    t: useCallback(
      (key: string, params?: Record<string, string | number>) =>
        translate(locale, key, params),
      [locale],
    ),
  };
}
