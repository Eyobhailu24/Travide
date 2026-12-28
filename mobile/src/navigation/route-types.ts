import type { JourneyResult } from "../api/journeys";
import type { ResolvedLocation } from "../screens/journey-search/hooks/use-journey-search";

export type RootStack = {
  SignIn: undefined;
  Notifications: undefined;
  NotificationDetail: { id: string };
  NotificationSettings: undefined;
  RouteDetails: { id: string };
  TerminalDetails: { id: string };
  Submissions: undefined;
  CaptureRoute: { revisionId?: string } | undefined;
  TerminalCapture: undefined;
  JourneySearch: undefined;
  DestinationSearch: { destination?: ResolvedLocation } | undefined;
  JourneyResults: {
    result: JourneyResult;
    origin: ResolvedLocation;
    destination: ResolvedLocation;
  };
  Routes: undefined;
  Profile: undefined;
  PersonalDetails: undefined;
  ContactVerification: undefined;
  AppearanceSettings: undefined;
  ChangePassword: undefined;
  LinkedAccounts: undefined;
  AccountSettings: undefined;
  Subscription: { checkoutReference?: string } | undefined;
  Reviews: { target: "route" | "terminal"; id: string; title: string };
};
