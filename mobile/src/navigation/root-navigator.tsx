import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { ActivityIndicator, StatusBar, View } from "react-native";

import { CaptureRoute } from "../screens/capture-route/CaptureRoute";
import { JourneySearch } from "../screens/journey-search/JourneySearch";
import { PassengerRoutes } from "../screens/passenger-routes/PassengerRoutes";
import { AccountEntry } from "../screens/sign-in/AccountEntry";
import { Profile } from "../screens/profile/Profile";
import { Subscription } from "../screens/subscription/Subscription";
import { Reviews } from "../screens/reviews/Reviews";
import { TerminalCapture } from "../screens/terminals/TerminalCapture";
import { Submissions } from "../screens/submissions/Submissions";
import { useSession } from "../session/session-provider";
import { useNavigationTheme, usePalette } from "../styles/theme";
import type { RootStack } from "./route-types";

const Stack = createNativeStackNavigator<RootStack>();

export function RootNavigator() {
  const { loading, session } = useSession();
  const theme = useNavigationTheme();
  const palette = usePalette();
  if (loading) return <View style={{ flex: 1, justifyContent: "center", backgroundColor: palette.background }}>
    <ActivityIndicator color={palette.primary} accessibilityLabel="Restoring session" /></View>;

  const guider = session?.account.permissions.includes("routes.submit");
  return <NavigationContainer theme={theme}><StatusBar barStyle={theme.dark ? "light-content" : "dark-content"} /><Stack.Navigator>
    {!session ? <Stack.Screen name="SignIn" component={AccountEntry} options={{ headerShown: false }} /> : <>
      {!session.access.search_allowed && session.access.state === "subscription_required" && <Stack.Screen name="Subscription" component={Subscription} />}
      {session.access.state === "verification_required" && <Stack.Screen name="Profile" component={Profile} options={{ title: "Verify your contacts" }} />}
      {session.access.search_allowed && <>
      {guider && <>
        <Stack.Screen name="Submissions" component={Submissions} options={{ title: "Travide Guider" }} />
        <Stack.Screen name="CaptureRoute" component={CaptureRoute} options={{ title: "Route submission" }} />
        <Stack.Screen name="TerminalCapture" component={TerminalCapture} options={{ title: "Terminals" }} />
      </>}
      <Stack.Screen name="JourneySearch" component={JourneySearch} options={{ title: "Travide", headerShown: false }} />
      <Stack.Screen name="Routes" component={PassengerRoutes} options={{ title: "Published routes" }} />
      <Stack.Screen name="Reviews" component={Reviews} />
      <Stack.Screen name="Subscription" component={Subscription} />
      </>}
      {session.access.state !== "verification_required" && <Stack.Screen name="Profile" component={Profile} />}
    </>}
  </Stack.Navigator></NavigationContainer>;
}
