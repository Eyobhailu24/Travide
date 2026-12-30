import * as SecureStore from "expo-secure-store";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AppState } from "react-native";

import { readAccess, type Access } from "../api/account";
import { ApiError, request } from "../api/client";
import type { Account, Credentials, Login } from "../api/contracts";

const storageKey = "travide.session";
type Session = { account: Account; token: string; access: Access };
type SessionContext = {
  session: Session | null;
  loading: boolean;
  signInSequence: number;
  signIn: (credentials: Credentials) => Promise<void>;
  signOut: () => Promise<void>;
  accept: (result: Login) => Promise<void>;
  refresh: () => Promise<void>;
};
const Context = createContext<SessionContext | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [signInSequence, setSignInSequence] = useState(0);
  const activeToken = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        const token = await SecureStore.getItemAsync(storageKey);
        if (!token) return;
        const [account, access] = await Promise.all([
          request<Account>("/auth/me", { token }),
          readAccess(token),
        ]);
        if (active) {
          activeToken.current = token;
          setSession({ account, token, access });
        }
      } catch (error) {
        if (error instanceof ApiError && error.status === 401)
          await SecureStore.deleteItemAsync(storageKey);
      } finally {
        if (active) setLoading(false);
      }
    }
    void restore();
    return () => {
      active = false;
    };
  }, []);

  async function signIn(credentials: Credentials) {
    await accept(
      await request<Login>("/auth/login", {
        method: "POST",
        body: credentials,
      }),
    );
  }

  async function accept(result: Login) {
    const access = await readAccess(result.access_token);
    await SecureStore.setItemAsync(storageKey, result.access_token);
    activeToken.current = result.access_token;
    if (!session || session.account.id !== result.account.id)
      setSignInSequence((value) => value + 1);
    setSession({ account: result.account, token: result.access_token, access });
  }

  const token = session?.token;
  const refresh = useCallback(async () => {
    if (!token) return;
    try {
      const [account, access] = await Promise.all([
        request<Account>("/auth/me", { token }),
        readAccess(token),
      ]);
      setSession((previous) =>
        previous?.token === token ? { account, access, token } : previous,
      );
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 401 &&
        activeToken.current === token
      ) {
        activeToken.current = null;
        setSession((previous) => (previous?.token === token ? null : previous));
        await SecureStore.deleteItemAsync(storageKey).catch(() => undefined);
      }
      throw error;
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh().catch(() => undefined);
    });
    const end = session?.access.until;
    const until = end ? new Date(end).valueOf() - Date.now() : -1;
    const timer =
      until > 0 && until < 2_147_483_647
        ? setTimeout(() => void refresh().catch(() => undefined), until + 500)
        : null;
    return () => {
      listener.remove();
      if (timer) clearTimeout(timer);
    };
  }, [token, refresh, session?.access.until]);

  async function signOut() {
    const token = session?.token;
    activeToken.current = null;
    setSession(null);
    await SecureStore.deleteItemAsync(storageKey);
    if (token) {
      const device = await SecureStore.getItemAsync(
        "travide.push-device",
      ).catch(() => null);
      if (device)
        await request<void>(`/notifications/devices/${device}`, {
          method: "DELETE",
          token,
        }).catch(() => undefined);
      await SecureStore.deleteItemAsync("travide.push-device").catch(
        () => undefined,
      );
      await request<void>("/auth/logout", { method: "POST", token }).catch(
        () => undefined,
      );
    }
  }

  return (
    <Context.Provider
      value={{
        session,
        loading,
        signInSequence,
        signIn,
        signOut,
        accept,
        refresh,
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function useSession() {
  const context = useContext(Context);
  if (!context) throw new Error("SessionProvider is missing.");
  return context;
}
