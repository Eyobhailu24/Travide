const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { loader, hooks, deferred } = require("./harness.cjs");
const listener = () => ({ remove() {} });
const identity = { id: "test", permissions: ["routes.read"], locale: "en" };
const pass = { state: "trial", search_allowed: true, until: null };
const session = {
  session: { account: identity, token: "synthetic", access: pass },
  refresh: async () => {},
};

test("Theme palettes switch light/dark and reject unreadable remote accents", () => {
  let dark = false,
    primary;
  const { usePalette } = loader({
    "@react-navigation/native": {
      DarkTheme: { colors: {} },
      DefaultTheme: { colors: {} },
    },
    "./appearance": {
      useThemePreference: () => ({ dark }),
      useHomeContent: () => ({
        appearance: primary
          ? { palette: { light_primary: primary, dark_primary: primary } }
          : null,
      }),
    },
  })("src/styles/theme.ts");
  assert.equal(usePalette().background, "#ffffff");
  dark = true;
  assert.equal(usePalette().background, "#1b1b1b");
  dark = false;
  primary = "#f5f5f5";
  assert.equal(usePalette().primary, "#141414");
  primary = "#000000";
  assert.equal(usePalette().primary, "#000000");
  assert.equal(usePalette().onPrimary, "#ffffff");
});

test("Floating navbar hides for the keyboard and selects only another tab", async () => {
  const runner = hooks(),
    events = {},
    navigated = [];
  class Value {
    constructor(value) {
      this.value = value;
    }
    stopAnimation() {}
    setValue(value) {
      this.value = value;
    }
  }
  const { BottomNavigation } = loader({
    react: runner.react,
    "@expo/vector-icons/Ionicons": "Icon",
    "react-native": {
      View: "View",
      Text: "Text",
      Pressable: "Pressable",
      Platform: { OS: "ios" },
      Keyboard: {
        isVisible: () => false,
        addListener: (name, callback) => {
          events[name] = callback;
          return listener();
        },
      },
      Animated: {
        Value,
        View: "AnimatedView",
        spring: () => ({ start() {}, stop() {} }),
      },
    },
    "../styles/theme": {
      usePalette: () => ({
        background: "white",
        surface: "gray",
        foreground: "black",
        muted: "gray",
      }),
    },
    "../styles/appearance": { useThemePreference: () => ({ dark: false }) },
    "../i18n/strings": {
      useStrings: () => ({ locale: "en", t: (key) => key }),
    },
    "./floating-navigation-layout": {
      useFloatingNavigationLayout: () => ({
        width: 310,
        height: 72,
        bottom: 34,
        left: 0,
        right: 0,
      }),
    },
  })("src/navigation/bottom-navigation.tsx");
  runner.mount(() =>
    BottomNavigation({
      active: "JourneySearch",
      navigate: (name) => navigated.push(name),
      reducedMotion: false,
    }),
  );
  const tabs = [];
  walkTree(runner.value, (node) => {
    if (node.props?.accessibilityRole === "tab") tabs.push(node);
  });
  assert.equal(tabs.length, 4);
  tabs[0].props.onPress();
  tabs[1].props.onPress();
  assert.deepEqual(navigated, ["Routes"]);
  events.keyboardWillShow();
  await runner.settle();
  assert.equal(runner.value, null);
  events.keyboardDidHide();
  await runner.settle();
  assert.notEqual(runner.value, null);
  runner.unmount();
});

test("Checkout return links wait for navigation and contact verification", async () => {
  const runner = hooks(),
    navigated = [];
  let ready = false,
    canOpen = false;
  const navigation = { navigate: (...args) => navigated.push(args) };
  const { useCheckoutNavigation } = loader({
    react: runner.react,
    "react-native": {
      Linking: {
        getInitialURL: async () =>
          `travide://billing/return?reference=${"a".repeat(32)}`,
        addEventListener: listener,
      },
    },
    "expo-web-browser": { dismissBrowser: async () => {} },
  })("src/navigation/hooks/use-checkout-navigation.ts");
  runner.mount(() => useCheckoutNavigation(navigation, ready, canOpen));
  await runner.settle();
  assert.equal(navigated.length, 0);
  ready = true;
  runner.render();
  await runner.settle();
  assert.equal(navigated.length, 0);
  canOpen = true;
  runner.render();
  await runner.settle();
  assert.equal(navigated[0][0], "Subscription");
  assert.equal(navigated[0][1].checkoutReference, "a".repeat(32));
  runner.unmount();
});

function chapa(overrides = {}) {
  const runner = hooks();
  const saved = new Map();
  let refreshes = 0,
    opens = 0,
    creates = 0;
  const row = {
    reference: "a".repeat(32),
    status: "pending",
    url: "https://checkout.chapa.co/test",
    amount_minor: 10000,
  };
  const billing = {
    planPage: async () => ({
      items: [{ id: "test-plan", version: 1, web_enabled: true }],
      page: 1,
      page_count: 1,
    }),
    pendingCheckout: async () => ({ checkout: null }),
    createCheckout: async () => {
      creates++;
      return row;
    },
    checkCheckout: async () => ({
      checkout: { ...row, status: "active" },
      access: { state: "active" },
    }),
    closeCheckout: async () => ({ ...row, status: "cancelled" }),
    ...overrides,
  };
  const module = loader({
    react: runner.react,
    "react-native": { AppState: { addEventListener: listener } },
    "@react-navigation/native": { useIsFocused: () => true },
    "expo-secure-store": {
      getItemAsync: async (key) => saved.get(key) ?? null,
      setItemAsync: async (key, value) => saved.set(key, value),
      deleteItemAsync: async (key) => saved.delete(key),
    },
    "expo-web-browser": {
      openBrowserAsync: async () => {
        opens++;
      },
    },
    "expo-crypto": { randomUUID: () => "synthetic-key" },
    "../../../api/billing": billing,
    "../../../api/client": { ApiError: class extends Error {} },
    "../../../session/session-provider": {
      useSession: () => ({
        ...session,
        refresh: async () => {
          refreshes++;
        },
      }),
    },
  })("src/screens/subscription/hooks/use-chapa-checkout.ts");
  runner.mount(module.useChapaCheckout);
  return { runner, row, saved, counts: () => ({ refreshes, opens, creates }) };
}

test("Chapa purchase saves the pending reference, verifies it, and refreshes the pass", async () => {
  const { runner, saved, counts } = chapa();
  await runner.settle();
  assert.equal(runner.value.selected, "test-plan");
  await runner.value.buy();
  await runner.settle();
  assert.equal(counts().creates, 1);
  assert.equal(counts().opens, 1);
  assert.equal(counts().refreshes, 1);
  assert.equal(runner.value.pending, null);
  assert.match(runner.value.message, /Payment confirmed/);
  assert.equal(saved.size, 0);
  runner.unmount();
});
test("Chapa restores a server-side pending checkout after a restart", async () => {
  const row = {
    reference: "b".repeat(32),
    status: "pending",
    url: "https://checkout.chapa.co/test",
  };
  const { runner } = chapa({
    pendingCheckout: async () => ({ checkout: row }),
    checkCheckout: async () => ({ checkout: row, access: pass }),
  });
  await runner.settle();
  assert.equal(runner.value.pending.reference, row.reference);
  assert.match(runner.value.message, /pending/);
  runner.unmount();
});
test("Chapa cancellation clears pending state without granting access", async () => {
  const row = {
    reference: "b".repeat(32),
    status: "pending",
    url: "https://checkout.chapa.co/test",
  };
  const { runner, counts } = chapa({
    pendingCheckout: async () => ({ checkout: row }),
    checkCheckout: async () => ({ checkout: row, access: pass }),
  });
  await runner.settle();
  await runner.value.cancel();
  await runner.settle();
  assert.equal(runner.value.pending, null);
  assert.equal(counts().refreshes, 0);
  assert.match(runner.value.message, /Checkout closed/);
  runner.unmount();
});
test("Chapa verification failure keeps checkout recoverable", async () => {
  const { runner } = chapa({
    checkCheckout: async () => {
      throw new Error("[TEST] provider unavailable");
    },
  });
  await runner.settle();
  await runner.value.buy();
  await runner.settle();
  assert.ok(runner.value.pending);
  assert.match(runner.value.error, /provider unavailable/);
  assert.equal(runner.value.busy, false);
  runner.unmount();
});
test("Chapa rapid purchase taps create one checkout", async () => {
  const delayed = deferred();
  let creates = 0;
  const { runner, row } = chapa({
    createCheckout: async () => {
      creates++;
      return delayed.promise;
    },
  });
  await runner.settle();
  const first = runner.value.buy(),
    second = runner.value.buy();
  assert.equal(creates, 1);
  delayed.resolve(row);
  await Promise.all([first, second]);
  await runner.settle();
  runner.unmount();
});

test("Guest language choice survives a late saved-language read", async () => {
  const runner = hooks(),
    old = deferred();
  let saved;
  const module = loader({
    react: runner.react,
    "expo-secure-store": {
      getItemAsync: () => old.promise,
      setItemAsync: async (_key, value) => (saved = value),
    },
    "../session/session-provider": { useSession: () => ({ session: null }) },
  })("src/i18n/locale-provider.tsx");
  runner.mount(() => module.LocaleProvider({ children: null }));
  runner.value.props.value.setGuestLocale("om");
  runner.render();
  old.resolve("en");
  await runner.settle();
  assert.equal(runner.value.props.value.locale, "om");
  assert.equal(saved, "om");
  runner.unmount();
});
test("Amharic and Oromo catalogs preserve interpolation and notification fallback", () => {
  const { translate, eventText, languages } = loader()("src/i18n/catalog.ts");
  assert.equal(languages.length, 3);
  for (const locale of ["am", "om"]) {
    assert.notEqual(translate(locale, "Home"), "Home");
    assert.equal(
      translate(locale, "{price} birr / month", { price: 100 }).includes("100"),
      true,
    );
    assert.equal(
      eventText(
        {
          title: "English",
          body: "Body",
          title_am: "Amharic",
          body_am: "AM",
          title_om: null,
        },
        locale,
      ).title,
      locale === "am" ? "Amharic" : "English",
    );
  }
});

function walkTree(value, callback) {
  if (Array.isArray(value)) {
    value.forEach((item) => walkTree(item, callback));
    return;
  }
  if (!value || typeof value !== "object") return;
  callback(value);
  walkTree(value.props?.children, callback);
}
for (const [state, allowed, first] of [
  ["verification_required", false, "ContactVerification"],
  ["subscription_required", false, "Subscription"],
  ["trial", true, "JourneySearch"],
  ["active", true, "JourneySearch"],
  ["staff", true, "JourneySearch"],
]) {
  test(`Navigation starts ${state} accounts on ${first}`, async () => {
    const runner = hooks();
    const source = fs.readFileSync(
      path.resolve(__dirname, "../src/navigation/root-navigator.tsx"),
      "utf8",
    );
    const mocks = {
      react: runner.react,
      "@react-navigation/native": {
        NavigationContainer: "NavigationContainer",
        useNavigationContainerRef: () => navigation,
      },
      "@react-navigation/native-stack": {
        createNativeStackNavigator: () => ({
          Navigator: "Navigator",
          Screen: "Screen",
          Group: "Group",
        }),
      },
      "react-native": {
        AccessibilityInfo: {
          isReduceMotionEnabled: async () => false,
          addEventListener: listener,
        },
        ActivityIndicator: "Spinner",
        StatusBar: "StatusBar",
        View: "View",
      },
      "../session/session-provider": {
        useSession: () => ({
          loading: false,
          session: {
            account: identity,
            access: { state, search_allowed: allowed },
          },
        }),
      },
      "../i18n/strings": {
        useStrings: () => ({ locale: "en", t: (key) => key }),
      },
      "../styles/theme": {
        useNavigationTheme: () => ({ dark: false }),
        usePalette: () => ({ background: "white" }),
      },
      "../notifications/notification-provider": {
        useNotifications: () => ({ pendingId: null, consumePending: () => {} }),
      },
      "./hooks/use-checkout-navigation": { useCheckoutNavigation: () => {} },
      "./hooks/use-subscription-prompt": {
        useSubscriptionPrompt: () => ({ open: false }),
      },
    };
    const navigation = {
      getCurrentRoute: () => ({ name: first }),
      canGoBack: () => false,
      reset: (value) => (navigation.resetValue = value),
    };
    for (const match of source.matchAll(
      /import\s*\{\s*(\w+)\s*\}\s*from\s*"([^"]+)"/g,
    )) {
      if (
        !Object.hasOwn(mocks, match[2]) &&
        (match[2].includes("screens/") ||
          match[2].startsWith("./components/") ||
          [
            "./bottom-navigation",
            "./floating-navigation-layout",
            "./profile-back-button",
          ].includes(match[2]))
      )
        mocks[match[2]] = { [match[1]]: match[1] };
    }
    const { RootNavigator } = loader(mocks)(
      "src/navigation/root-navigator.tsx",
    );
    runner.mount(RootNavigator);
    await runner.settle();
    const screens = [];
    walkTree(runner.value, (node) => {
      if (node.type === "Screen") screens.push(node.props);
    });
    assert.equal(screens[0].name, first);
    assert.equal(
      screens.some((screen) => screen.name === "DestinationSearch"),
      allowed,
    );
    const back = screens
      .find((screen) => screen.name === "Profile")
      .options.headerLeft();
    back.props.onPress();
    assert.equal(navigation.resetValue.routes[0].name, first);
    runner.unmount();
  });
}

test("Floating navigation reserves room for safe areas and large text", () => {
  const runner = hooks();
  const { FloatingNavigationProvider } = loader({
    react: runner.react,
    "react-native": {
      useWindowDimensions: () => ({ width: 390, fontScale: 1.8 }),
    },
    "react-native-safe-area-context": {
      useSafeAreaInsets: () => ({ bottom: 34, left: 0, right: 0 }),
    },
  })("src/navigation/floating-navigation-layout.tsx");
  runner.mount(() =>
    FloatingNavigationProvider({ enabled: true, children: null }),
  );
  const layout = runner.value.props.value;
  assert.ok(layout.width < 390);
  assert.equal(layout.bottom, 34);
  assert.ok(layout.height > 72);
  assert.ok(layout.contentInset > layout.height + 34);
  runner.unmount();
});

test("Guider GPS tracking is removed if recording is stopped while starting", async () => {
  const runner = hooks(),
    watch = deferred();
  let removed = 0;
  const { useCaptureRoute } = loader({
    react: runner.react,
    "expo-image-manipulator": {},
    "expo-image-picker": {},
    "expo-location": {
      Accuracy: { High: 1 },
      requestForegroundPermissionsAsync: async () => ({ granted: true }),
      watchPositionAsync: () => watch.promise,
    },
    "../../../api/client": {},
    "../../../api/routes": {},
  })("src/screens/capture-route/hooks/use-capture-route.ts");
  runner.mount(() => useCaptureRoute("synthetic"));
  const starting = runner.value.startRecording();
  await runner.settle();
  runner.value.stopRecording();
  watch.resolve({ remove: () => removed++ });
  await starting;
  await runner.settle();
  assert.equal(removed, 1);
  assert.equal(runner.value.recording, false);
  runner.unmount();
});

test("Inbox pagination deduplicates events and refreshes unread count after actions", async () => {
  const runner = hooks();
  let refreshed = 0,
    marked = 0;
  const { useInbox } = loader({
    react: runner.react,
    "@react-navigation/native": {
      useFocusEffect: (effect) => runner.react.useEffect(effect, [effect]),
    },
    "../../../session/session-provider": { useSession: () => session },
    "../../../notifications/notification-provider": {
      useNotifications: () => ({
        revision: 0,
        refresh: async () => refreshed++,
      }),
    },
    "../../../api/notifications": {
      notificationPage: async (_token, page) => ({
        items: page === 1 ? [{ id: "a" }] : [{ id: "a" }, { id: "b" }],
        page,
        page_count: 2,
        unread_count: 2,
      }),
      markNotification: async () => marked++,
      readAllNotifications: async () => {},
      dismissNotification: async () => {},
    },
  })("src/screens/notifications/hooks/use-inbox.ts");
  runner.mount(() => useInbox(false));
  await runner.settle();
  await runner.value.load(2);
  await runner.settle();
  assert.equal(runner.value.page.items.length, 2);
  await runner.value.mark("a", true);
  await runner.settle();
  assert.equal(marked, 1);
  assert.equal(refreshed, 1);
  runner.unmount();
});

test("Notification deep link waits for sign-in and Expo Go does not load native push", async () => {
  const runner = hooks();
  let loggedIn = false;
  const id = "12345678-1234-1234-1234-123456789012";
  const { NotificationProvider } = loader({
    react: runner.react,
    "react-native": {
      Platform: { OS: "ios" },
      AppState: { currentState: "active", addEventListener: listener },
      Linking: {
        getInitialURL: async () => `travide://notifications/${id}`,
        addEventListener: listener,
      },
    },
    "expo-constants": {
      __esModule: true,
      default: { executionEnvironment: "storeClient" },
      ExecutionEnvironment: { StoreClient: "storeClient" },
    },
    expo: {
      requireOptionalNativeModule: () => {
        throw new Error("Must not load native module in preview");
      },
    },
    "expo-secure-store": {},
    "expo-crypto": {},
    "../session/session-provider": {
      useSession: () => (loggedIn ? session : { session: null }),
    },
    "../api/notifications": {
      notificationPage: async () => ({ unread_count: 2 }),
    },
    "../api/client": {},
  })("src/notifications/notification-provider.tsx");
  runner.mount(() => NotificationProvider({ children: null }));
  await runner.settle();
  assert.equal(runner.value.props.value.pendingId, id);
  assert.equal(runner.value.props.value.pushStatus, "preview");
  loggedIn = true;
  runner.render();
  await runner.settle();
  assert.equal(runner.value.props.value.unreadCount, 2);
  runner.unmount();
});

test("Native notification SDK failures do not create unhandled rejections", async () => {
  const runner = hooks();
  let loggedIn = true;
  const unavailable = async () => {
    throw new Error("[TEST] Native SDK unavailable");
  };
  const native = {
    setNotificationHandler: () => {},
    setBadgeCountAsync: unavailable,
    dismissAllNotificationsAsync: unavailable,
    getPermissionsAsync: async () => ({ granted: false, canAskAgain: true }),
    getLastNotificationResponseAsync: unavailable,
    addNotificationResponseReceivedListener: listener,
    addNotificationReceivedListener: listener,
    addPushTokenListener: listener,
  };
  const { NotificationProvider } = loader({
    react: runner.react,
    "react-native": {
      Platform: { OS: "ios" },
      AppState: { currentState: "active", addEventListener: listener },
      Linking: { getInitialURL: async () => null, addEventListener: listener },
    },
    "expo-constants": {
      __esModule: true,
      default: {
        executionEnvironment: "bare",
        easConfig: { projectId: "synthetic" },
      },
      ExecutionEnvironment: { StoreClient: "storeClient" },
    },
    expo: { requireOptionalNativeModule: () => ({}) },
    "expo-notifications": native,
    "expo-secure-store": {},
    "expo-crypto": {},
    "../session/session-provider": {
      useSession: () => (loggedIn ? session : { session: null }),
    },
    "../api/notifications": {
      notificationPage: async () => ({ unread_count: 2 }),
    },
    "../api/client": {},
  })("src/notifications/notification-provider.tsx");
  runner.mount(() => NotificationProvider({ children: null }));
  await runner.settle();
  assert.equal(runner.value.props.value.pushStatus, "undetermined");
  loggedIn = false;
  runner.render();
  await runner.settle();
  assert.equal(runner.value.props.value.unreadCount, 0);
  runner.unmount();
});
