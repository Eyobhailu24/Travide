import { SafeAreaProvider } from "react-native-safe-area-context";

import { LocaleProvider } from "./i18n/locale-provider";
import { RootNavigator } from "./navigation/root-navigator";
import { NotificationProvider } from "./notifications/notification-provider";
import { SessionProvider } from "./session/session-provider";
import { AppearanceProvider } from "./styles/appearance";

export default function App() {
  return (
    <SafeAreaProvider>
      <AppearanceProvider>
        <SessionProvider>
          <LocaleProvider>
            <NotificationProvider>
              <RootNavigator />
            </NotificationProvider>
          </LocaleProvider>
        </SessionProvider>
      </AppearanceProvider>
    </SafeAreaProvider>
  );
}
