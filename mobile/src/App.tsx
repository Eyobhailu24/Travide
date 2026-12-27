import { SafeAreaProvider } from "react-native-safe-area-context";

import { RootNavigator } from "./navigation/root-navigator";
import { SessionProvider } from "./session/session-provider";
import { AppearanceProvider } from "./styles/appearance";

export default function App() {
  return <SafeAreaProvider><AppearanceProvider><SessionProvider><RootNavigator /></SessionProvider></AppearanceProvider></SafeAreaProvider>;
}
