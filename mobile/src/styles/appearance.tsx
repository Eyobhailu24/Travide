import { createContext, useContext, useEffect, useRef, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { AppState, useColorScheme } from "react-native";

import { request } from "../api/client";

type HomeContent = {
  appearance: {
    palette: { light_primary: string; dark_primary: string };
    effect: "none" | "snow" | "leaves";
  } | null;
  ads: {
    id: string;
    title: string;
    title_am: string;
    title_om?: string | null;
    url: string | null;
    image: string | null;
  }[];
};
const Context = createContext<HomeContent>({ appearance: null, ads: [] });
export type ThemeMode = "system" | "light" | "dark";
const key = "travide.theme";
const ThemeContext = createContext<{
  mode: ThemeMode;
  dark: boolean;
  setMode: (mode: ThemeMode) => void;
}>({
  mode: "system",
  dark: false,
  setMode: () => undefined,
});

export function AppearanceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [content, setContent] = useState<HomeContent>({
    appearance: null,
    ads: [],
  });
  const [mode, setMode] = useState<ThemeMode>("system");
  const changed = useRef(false);
  const pendingWrite = useRef(Promise.resolve());
  const system = useColorScheme();
  useEffect(() => {
    let active = true;
    void SecureStore.getItemAsync(key)
      .then((saved) => {
        if (
          active &&
          !changed.current &&
          (saved === "light" || saved === "dark" || saved === "system")
        ) {
          setMode(saved);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    let active = true;
    const load = () => {
      void request<HomeContent>("/content/home")
        .then((value) => {
          if (active) setContent(value);
        })
        .catch(() => undefined);
    };
    load();
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") load();
    });
    const timer = setInterval(load, 60_000);
    return () => {
      active = false;
      listener.remove();
      clearInterval(timer);
    };
  }, []);
  return (
    <ThemeContext.Provider
      value={{
        mode,
        dark: mode === "system" ? system === "dark" : mode === "dark",
        setMode: (value) => {
          changed.current = true;
          setMode(value);
          pendingWrite.current = pendingWrite.current
            .then(() => SecureStore.setItemAsync(key, value))
            .catch(() => undefined);
        },
      }}
    >
      <Context.Provider value={content}>{children}</Context.Provider>
    </ThemeContext.Provider>
  );
}

export function useHomeContent() {
  return useContext(Context);
}
export function useThemePreference() {
  return useContext(ThemeContext);
}
