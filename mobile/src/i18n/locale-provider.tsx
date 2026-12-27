import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import * as SecureStore from "expo-secure-store";
import { useSession } from "../session/session-provider";
import { resolveLocale, type Locale } from "./catalog";
const Context = createContext<{
  locale: Locale;
  setGuestLocale: (locale: Locale) => void;
}>({ locale: "en", setGuestLocale: () => undefined });
export function LocaleProvider({ children }: { children: ReactNode }) {
  const { session } = useSession();
  const [guest, setGuest] = useState<Locale>("en");
  useEffect(() => {
    let live = true;
    void SecureStore.getItemAsync("travide.locale")
      .then((value) => {
        if (live) setGuest(resolveLocale(value));
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  function setGuestLocale(value: Locale) {
    setGuest(value);
    void SecureStore.setItemAsync("travide.locale", value).catch(
      () => undefined,
    );
  }
  return (
    <Context.Provider
      value={{
        locale: session ? resolveLocale(session.account.locale) : guest,
        setGuestLocale,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useLocale() {
  return useContext(Context);
}
