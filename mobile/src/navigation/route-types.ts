export type RootStack = {
  SignIn: undefined;
  Submissions: undefined;
  CaptureRoute: { revisionId?: string } | undefined;
  TerminalCapture: undefined;
  JourneySearch: undefined;
  Routes: undefined;
  Profile: undefined;
  Subscription: undefined;
  Reviews: { target: "route" | "terminal"; id: string; title: string };
};
