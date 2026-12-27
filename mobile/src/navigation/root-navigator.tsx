import { NavigationContainer, useNavigationContainerRef } from "@react-navigation/native";
import { useEffect, useState } from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { AccessibilityInfo, ActivityIndicator, StatusBar, View } from "react-native";

import { CaptureRoute } from "../screens/capture-route/CaptureRoute";
import { JourneySearch } from "../screens/journey-search/JourneySearch";
import { DestinationSearch } from "../screens/journey-search/DestinationSearch";
import { JourneyResults } from "../screens/journey-search/JourneyResults";
import { BottomNavigation } from "./bottom-navigation";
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
  const navigation = useNavigationContainerRef<RootStack>();
  const [active, setActive] = useState("JourneySearch");
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReducedMotion);
    const listener = AccessibilityInfo.addEventListener("reduceMotionChanged", setReducedMotion);
    return () => listener.remove();
  }, []);
  if (loading) return <View style={{ flex: 1, justifyContent: "center", backgroundColor: palette.background }}>
    <ActivityIndicator color={palette.primary} accessibilityLabel="Restoring session" /></View>;

  const guider = session?.account.permissions.includes("routes.submit");
  const updateActive = () => setActive(navigation.getCurrentRoute()?.name ?? "JourneySearch");
  const bottomVisible = Boolean(session?.access.search_allowed) && ["JourneySearch", "Routes", "Subscription", "Profile"].includes(active);
  return <NavigationContainer ref={navigation} onReady={updateActive} onStateChange={updateActive} theme={theme}>
    <StatusBar barStyle={theme.dark ? "light-content" : "dark-content"} />
    <View style={{ flex: 1 }}><Stack.Navigator screenOptions={{ headerShadowVisible: false, headerBackButtonDisplayMode: "minimal", animation: reducedMotion ? "none" : "slide_from_right", headerStyle: { backgroundColor: palette.background }, headerTintColor: palette.foreground }}>
    {!session ? <Stack.Screen name="SignIn" component={AccountEntry} options={{ headerShown: false }} /> : <>
      {!session.access.search_allowed && session.access.state === "subscription_required" && <Stack.Screen name="Subscription" component={Subscription} />}
      {session.access.state === "verification_required" && <Stack.Screen name="Profile" component={Profile} options={{ title: "Verify your contacts" }} />}
      {session.access.search_allowed && <>
      <Stack.Screen name="JourneySearch" component={JourneySearch} options={{ title: "Travide", headerShown: false }} />
      <Stack.Screen name="DestinationSearch" component={DestinationSearch} options={{ headerShown: false, presentation: "modal" }} />
      <Stack.Screen name="JourneyResults" component={JourneyResults} options={{ headerShown: false }} />
      {guider && <>
        <Stack.Screen name="Submissions" component={Submissions} options={{ title: "Travide Guider" }} />
        <Stack.Screen name="CaptureRoute" component={CaptureRoute} options={{ title: "Route submission" }} />
        <Stack.Screen name="TerminalCapture" component={TerminalCapture} options={{ title: "Terminals" }} />
      </>}
      <Stack.Screen name="Routes" component={PassengerRoutes} options={{ title: "Published routes" }} />
      <Stack.Screen name="Reviews" component={Reviews} />
      <Stack.Screen name="Subscription" component={Subscription} />
      </>}
      {session.access.state !== "verification_required" && <Stack.Screen name="Profile" component={Profile} />}
    </>}
  </Stack.Navigator>
    {bottomVisible && <BottomNavigation active={active} navigate={(screen) => {
      if (screen === "JourneySearch" || screen === "Routes" || screen === "Subscription" || screen === "Profile") navigation.navigate(screen);
    }} />}
    </View>
  </NavigationContainer>;
}
