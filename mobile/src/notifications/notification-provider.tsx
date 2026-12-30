import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AppState, Linking, Platform } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { requireOptionalNativeModule } from "expo";
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import { useSession } from "../session/session-provider";
import { notificationPage } from "../api/notifications";
import { request } from "../api/client";
type NotificationsModule = typeof import("expo-notifications");
// Keep native push code unloaded in Expo Go and builds that predate this module.
const native: NotificationsModule | null =
  Constants.executionEnvironment !== ExecutionEnvironment.StoreClient &&
  requireOptionalNativeModule("ExpoNotificationPresenter")
    ? require("expo-notifications")
    : null;
if (native)
  native.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
type State = {
  unreadCount: number;
  revision: number;
  pendingId: string | null;
  consumePending: () => void;
  openNotification: (id: string) => void;
  refresh: () => Promise<void>;
  enablePush: () => Promise<void>;
  pushStatus: string;
  error: string;
};
const Context = createContext<State | null>(null);
export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { session } = useSession();
  const token = session?.token;
  const activeToken = useRef(token);
  activeToken.current = token;
  const [unreadCount, setUnreadCount] = useState(0);
  const [revision, setRevision] = useState(0);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [pushStatus, setPushStatus] = useState(native ? "unknown" : "preview");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const open = (url: string | null | undefined) => {
      const match = url?.match(
        /^travide:\/\/notifications\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\/?$/i,
      );
      if (active && match) setPendingId(match[1]);
    };
    void Linking.getInitialURL()
      .then(open)
      .catch(() => undefined);
    const listener = Linking.addEventListener("url", ({ url }) => open(url));
    return () => {
      active = false;
      listener.remove();
    };
  }, []);
  const refresh = useCallback(async () => {
    if (!token) return;
    try {
      const page = await notificationPage(token);
      if (activeToken.current !== token) return;
      setUnreadCount(page.unread_count);
      if (native) await native.setBadgeCountAsync(page.unread_count);
    } catch {
      /* The inbox displays request errors and provides retry. */
    }
  }, [token]);
  const register = useCallback(
    async (prompt: boolean) => {
      if (!native || !token) return;
      const projectId =
        Constants.easConfig?.projectId ??
        Constants.expoConfig?.extra?.eas?.projectId;
      if (!projectId) {
        setPushStatus("not_configured");
        return;
      }
      try {
        setError("");
        if (Platform.OS === "android")
          await native.setNotificationChannelAsync("travide-updates", {
            name: "Travide updates",
            importance: native.AndroidImportance.DEFAULT,
          });
        let permissions = await native.getPermissionsAsync();
        if (prompt && !permissions.granted)
          permissions = await native.requestPermissionsAsync();
        setPushStatus(
          permissions.granted
            ? "registering"
            : permissions.canAskAgain
              ? "undetermined"
              : "denied",
        );
        if (!permissions.granted) return;
        let installation = await SecureStore.getItemAsync(
          "travide.installation",
        );
        if (!installation) {
          installation = Crypto.randomUUID();
          await SecureStore.setItemAsync("travide.installation", installation);
        }
        const pushToken = (await native.getExpoPushTokenAsync({ projectId }))
          .data;
        if (activeToken.current !== token) return;
        const device = await request<{ id: string }>("/notifications/devices", {
          token,
          method: "POST",
          body: {
            installation_id: installation,
            token: pushToken,
            platform: Platform.OS,
          },
        });
        if (activeToken.current === token) {
          await SecureStore.setItemAsync("travide.push-device", device.id);
          setPushStatus("granted");
        }
      } catch (failure) {
        if (activeToken.current === token) {
          setPushStatus("error");
          setError(
            failure instanceof Error
              ? failure.message
              : "Could not enable push notifications.",
          );
        }
      }
    },
    [token],
  );
  useEffect(() => {
    if (!token) {
      setUnreadCount(0);
      setPushStatus(native ? "unknown" : "preview");
      if (native) {
        void native.setBadgeCountAsync(0).catch(() => undefined);
        void native.dismissAllNotificationsAsync().catch(() => undefined);
      }
      return;
    }
    let cancelled = false;
    void refresh();
    void register(false);
    const open = (id: unknown) => {
      if (typeof id === "string" && /^[a-f0-9-]{36}$/i.test(id))
        setPendingId(id);
    };
    const response = native?.addNotificationResponseReceivedListener((value) =>
      open(value.notification.request.content.data?.notification_id),
    );
    const received = native?.addNotificationReceivedListener(() => {
      setRevision((value) => value + 1);
      void refresh();
    });
    const rotation = native?.addPushTokenListener(() => {
      void register(false);
    });
    void native
      ?.getLastNotificationResponseAsync()
      .then((value) => {
        if (!cancelled && value) {
          open(value.notification.request.content.data?.notification_id);
          void native?.clearLastNotificationResponseAsync();
        }
      })
      .catch(() => undefined);
    const foreground = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void refresh();
        void register(false);
      }
    });
    const timer = setInterval(() => {
      if (AppState.currentState === "active") void refresh();
    }, 60000);
    return () => {
      cancelled = true;
      clearInterval(timer);
      foreground.remove();
      response?.remove();
      received?.remove();
      rotation?.remove();
    };
  }, [token, refresh, register]);
  return (
    <Context.Provider
      value={{
        unreadCount,
        revision,
        pendingId,
        consumePending: () => setPendingId(null),
        openNotification: setPendingId,
        refresh,
        enablePush: () => register(true),
        pushStatus,
        error,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useNotifications() {
  const context = useContext(Context);
  if (!context) throw new Error("NotificationProvider is missing.");
  return context;
}
