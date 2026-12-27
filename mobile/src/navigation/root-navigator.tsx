import {
  NavigationContainer,
  useNavigationContainerRef,
} from "@react-navigation/native";
import { useEffect, useState } from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import {
  AccessibilityInfo,
  ActivityIndicator,
  StatusBar,
  View,
} from "react-native";

import { Notifications } from "../screens/notifications/Notifications";
import { NotificationDetail } from "../screens/notification-detail/NotificationDetail";
import { NotificationSettings } from "../screens/notification-settings/NotificationSettings";
import { RouteDetails } from "../screens/route-details/RouteDetails";
import { TerminalDetails } from "../screens/terminal-details/TerminalDetails";
import { useNotifications } from "../notifications/notification-provider";
import { CaptureRoute } from "../screens/capture-route/CaptureRoute";
import { JourneySearch } from "../screens/journey-search/JourneySearch";
import { DestinationSearch } from "../screens/journey-search/DestinationSearch";
import { JourneyResults } from "../screens/journey-search/JourneyResults";
import { BottomNavigation } from "./bottom-navigation";
import { FloatingNavigationProvider } from "./floating-navigation-layout";
import { ProfileBackButton } from "./profile-back-button";
import { PersonalDetails } from "../screens/personal-details/PersonalDetails";
import { ContactVerification } from "../screens/contact-verification/ContactVerification";
import { AppearanceSettings } from "../screens/appearance-settings/AppearanceSettings";
import { ChangePassword } from "../screens/change-password/ChangePassword";
import { LinkedAccounts } from "../screens/linked-accounts/LinkedAccounts";
import { AccountSettings } from "../screens/account-settings/AccountSettings";
import { PassengerRoutes } from "../screens/passenger-routes/PassengerRoutes";
import { AccountEntry } from "../screens/sign-in/AccountEntry";
import { Profile } from "../screens/profile/Profile";
import { Subscription } from "../screens/subscription/Subscription";
import { Reviews } from "../screens/reviews/Reviews";
import { TerminalCapture } from "../screens/terminals/TerminalCapture";
import { Submissions } from "../screens/submissions/Submissions";
import { useSession } from "../session/session-provider";
import { useStrings } from "../i18n/strings";
import { useNavigationTheme, usePalette } from "../styles/theme";
import type { RootStack } from "./route-types";

const Stack = createNativeStackNavigator<RootStack>();

export function RootNavigator() {
  const { loading, session } = useSession();
  const theme = useNavigationTheme();
  const palette = usePalette();
  const am = useStrings().locale === "am";
  const navigation = useNavigationContainerRef<RootStack>();
  const { pendingId, consumePending } = useNotifications();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!loading && ready && session && pendingId) {
      navigation.navigate("NotificationDetail", { id: pendingId });
      consumePending();
    }
  }, [
    loading,
    ready,
    session?.account.id,
    session?.access.state,
    pendingId,
    navigation,
    consumePending,
  ]);
  const [active, setActive] = useState("JourneySearch");
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReducedMotion);
    const listener = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReducedMotion,
    );
    return () => listener.remove();
  }, []);
  if (loading)
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          backgroundColor: palette.background,
        }}
      >
        <ActivityIndicator
          color={palette.primary}
          accessibilityLabel="Restoring session"
        />
      </View>
    );

  const guider = session?.account.permissions.includes("routes.submit");
  const verificationRequired =
    session?.access.state === "verification_required";
  const entryScreen = session?.access.search_allowed
    ? "JourneySearch"
    : verificationRequired
      ? "ContactVerification"
      : "Subscription";
  const updateActive = () =>
    setActive(navigation.getCurrentRoute()?.name ?? "JourneySearch");
  const bottomVisible =
    Boolean(session?.access.search_allowed) &&
    ["JourneySearch", "Routes", "Subscription", "Profile"].includes(active);
  const profileOptions = {
    title: am ? "መለያ" : "Account",
    headerLeft: () => (
      <ProfileBackButton
        onPress={() => {
          if (navigation.canGoBack()) navigation.goBack();
          else navigation.reset({ index: 0, routes: [{ name: entryScreen }] });
        }}
      />
    ),
  };
  return (
    <NavigationContainer
      ref={navigation}
      onReady={() => {
        updateActive();
        setReady(true);
      }}
      onStateChange={updateActive}
      theme={theme}
    >
      <StatusBar barStyle={theme.dark ? "light-content" : "dark-content"} />
      <View style={{ flex: 1 }}>
        <FloatingNavigationProvider
          enabled={Boolean(session?.access.search_allowed)}
        >
          <Stack.Navigator
            screenOptions={{
              headerShadowVisible: false,
              headerBackButtonDisplayMode: "minimal",
              animation: reducedMotion ? "none" : "slide_from_right",
              headerStyle: { backgroundColor: palette.background },
              headerTintColor: palette.foreground,
            }}
          >
            {!session ? (
              <Stack.Screen
                name="SignIn"
                component={AccountEntry}
                options={{ headerShown: false }}
              />
            ) : (
              <Stack.Group
                navigationKey={`${session.account.id}:${entryScreen}`}
              >
                {!session.access.search_allowed &&
                  session.access.state === "subscription_required" && (
                    <Stack.Screen
                      name="Subscription"
                      component={Subscription}
                    />
                  )}
                {verificationRequired && (
                  <Stack.Screen
                    name="ContactVerification"
                    component={ContactVerification}
                    options={{ title: am ? "የመለያ ማረጋገጫ" : "Email & phone" }}
                  />
                )}
                {session.access.search_allowed && (
                  <>
                    <Stack.Screen
                      name="JourneySearch"
                      component={JourneySearch}
                      options={{ title: "Travide", headerShown: false }}
                    />
                    <Stack.Screen
                      name="DestinationSearch"
                      component={DestinationSearch}
                      options={{ headerShown: false, presentation: "card" }}
                    />
                    <Stack.Screen
                      name="JourneyResults"
                      component={JourneyResults}
                      options={{ headerShown: false }}
                    />
                    {guider && (
                      <>
                        <Stack.Screen
                          name="Submissions"
                          component={Submissions}
                          options={{ title: "Travide Guider" }}
                        />
                        <Stack.Screen
                          name="CaptureRoute"
                          component={CaptureRoute}
                          options={{ title: "Route submission" }}
                        />
                        <Stack.Screen
                          name="TerminalCapture"
                          component={TerminalCapture}
                          options={{ title: "Terminals" }}
                        />
                      </>
                    )}
                    <Stack.Screen
                      name="RouteDetails"
                      component={RouteDetails}
                      options={{ title: am ? "የመስመር ዝርዝር" : "Route details" }}
                    />
                    <Stack.Screen
                      name="TerminalDetails"
                      component={TerminalDetails}
                      options={{ title: am ? "ተርሚናል" : "Terminal" }}
                    />
                    <Stack.Screen
                      name="Routes"
                      component={PassengerRoutes}
                      options={{ title: "Published routes" }}
                    />
                    <Stack.Screen name="Reviews" component={Reviews} />
                    <Stack.Screen
                      name="Subscription"
                      component={Subscription}
                    />
                  </>
                )}
                <Stack.Screen
                  name="Notifications"
                  component={Notifications}
                  options={{ title: am ? "ማሳወቂያዎች" : "Notifications" }}
                />
                <Stack.Screen
                  name="NotificationDetail"
                  component={NotificationDetail}
                  options={{ title: am ? "ማሳወቂያ" : "Update" }}
                />
                <Stack.Screen
                  name="NotificationSettings"
                  component={NotificationSettings}
                  options={{
                    title: am ? "የማሳወቂያ ቅንብሮች" : "Notification settings",
                  }}
                />
                <Stack.Screen
                  name="Profile"
                  component={Profile}
                  options={profileOptions}
                />
                <Stack.Screen
                  name="PersonalDetails"
                  component={PersonalDetails}
                  options={{ title: am ? "የግል መረጃ" : "Personal details" }}
                />
                {!verificationRequired && (
                  <Stack.Screen
                    name="ContactVerification"
                    component={ContactVerification}
                    options={{ title: am ? "የመለያ ማረጋገጫ" : "Email & phone" }}
                  />
                )}
                <Stack.Screen
                  name="AppearanceSettings"
                  component={AppearanceSettings}
                  options={{
                    title: am ? "ገጽታ እና ቋንቋ" : "Appearance & language",
                  }}
                />
                <Stack.Screen
                  name="ChangePassword"
                  component={ChangePassword}
                  options={{ title: am ? "የይለፍ ቃል ቀይር" : "Change password" }}
                />
                <Stack.Screen
                  name="LinkedAccounts"
                  component={LinkedAccounts}
                  options={{ title: am ? "የተገናኙ መለያዎች" : "Sign-in methods" }}
                />
                <Stack.Screen
                  name="AccountSettings"
                  component={AccountSettings}
                  options={{ title: am ? "የመለያ ቅንብሮች" : "Manage account" }}
                />
              </Stack.Group>
            )}
          </Stack.Navigator>
          {bottomVisible && (
            <BottomNavigation
              active={active}
              reducedMotion={reducedMotion}
              navigate={(screen) => {
                if (
                  screen === "JourneySearch" ||
                  screen === "Routes" ||
                  screen === "Subscription" ||
                  screen === "Profile"
                )
                  navigation.navigate(screen);
              }}
            />
          )}
        </FloatingNavigationProvider>
      </View>
    </NavigationContainer>
  );
}
