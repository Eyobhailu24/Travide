const test = require("node:test");
const assert = require("node:assert/strict");
const { loader, hooks, deferred } = require("./harness.cjs");
const eventListener = () => ({ remove() {} });
const palette = {
  background: "#fff",
  foreground: "#141414",
  surface: "#f5f5f5",
  primary: "#141414",
  onPrimary: "#fff",
  muted: "#676767",
  border: "#e5e5e5",
};
const strings = {
  useStrings: () => ({
    locale: "en",
    copy: { sponsored: "Sponsored" },
    t: (key, params) =>
      params ? key.replace("{index}", String(params.index)) : key,
  }),
};
const fill = { position: "absolute", top: 0, bottom: 0, left: 0, right: 0 };
function walk(node, callback) {
  if (Array.isArray(node)) return node.forEach((item) => walk(item, callback));
  if (!node || typeof node !== "object") return;
  callback(node);
  walk(node.props?.children, callback);
}
function find(node, predicate) {
  const rows = [];
  walk(node, (item) => {
    if (predicate(item)) rows.push(item);
  });
  return rows;
}
function ad(id) {
  return {
    id,
    title: "Sponsor " + id,
    title_am: "Sponsor " + id,
    image: "/api/v1/content/sponsor-ads/" + id + "/photo",
    url: "https://example.invalid",
  };
}

test("Maps distinguish missing native views, missing key configuration, and supported builds", () => {
  const names = [];
  const module = loader({
    "expo-constants": {
      __esModule: true,
      default: { expoConfig: { extra: { iosMapConfigured: true } } },
    },
    "react-native": {
      Platform: { OS: "ios" },
      UIManager: {
        hasViewManagerConfig: (name) => {
          names.push(name);
          return false;
        },
      },
    },
  })("src/config/maps.ts");
  assert.equal(names[0], "RNMapsGoogleMapView");
  assert.equal(module.mapAvailable, false);
  assert.equal(module.mapPickerAvailable, true);
  assert.equal(module.mapIssue, "native_missing");
  assert.equal(module.mapIssueFor("ios", true, true), null);
  assert.equal(module.mapIssueFor("ios", false, true), "key_missing");
  assert.equal(module.mapIssueFor("web", true, true), "unsupported");
  assert.match(
    module.mapIssueMessage("native_missing"),
    /updated Travide build/,
  );
});
test("Android checks its required Fabric map view", () => {
  const module = loader({
    "expo-constants": {
      __esModule: true,
      default: { expoConfig: { extra: { androidMapConfigured: true } } },
    },
    "react-native": {
      Platform: { OS: "android" },
      UIManager: { hasViewManagerConfig: (name) => name === "RNMapsMapView" },
    },
  })("src/config/maps.ts");
  assert.equal(module.mapAvailable, true);
});

test("Pin picker mounts only after modal presentation and nonzero layout; tiles gate selection", async () => {
  const runner = hooks();
  const timers = new Map();
  let next = 0;
  const module = loader(
    { react: runner.react, "../../../config/maps": { mapAvailable: true } },
    {
      setTimeout: (fn) => {
        timers.set(++next, fn);
        return next;
      },
      clearTimeout: (id) => timers.delete(id),
    },
  )("src/screens/journey-search/hooks/use-pin-picker.ts");
  runner.mount(module.usePinPicker);
  assert.equal(runner.value.canMount, false);
  runner.value.measured(390, 600);
  runner.render();
  assert.equal(runner.value.canMount, false);
  runner.value.presented();
  runner.render();
  assert.equal(runner.value.canMount, true);
  runner.value.place({ latitude: 9.03, longitude: 38.74 });
  runner.render();
  assert.equal(runner.value.canSelect, false);
  runner.value.mapLoaded();
  await runner.settle();
  assert.equal(runner.value.canSelect, true);
  assert.equal(timers.size, 0);
  runner.value.place({ latitude: NaN, longitude: 181 });
  runner.render();
  assert.equal(runner.value.pin.latitude, 9.03);
  runner.unmount();
});
test("Pin picker timeout is retryable and timers are cleaned up", async () => {
  const runner = hooks(),
    timers = new Map();
  let next = 0;
  const module = loader(
    { react: runner.react, "../../../config/maps": { mapAvailable: true } },
    {
      setTimeout: (fn) => {
        timers.set(++next, fn);
        return next;
      },
      clearTimeout: (id) => timers.delete(id),
    },
  )("src/screens/journey-search/hooks/use-pin-picker.ts");
  runner.mount(module.usePinPicker);
  runner.value.presented();
  runner.render();
  [...timers.values()][0]();
  runner.render();
  assert.equal(runner.value.timedOut, true);
  runner.value.retry();
  runner.render();
  assert.equal(runner.value.timedOut, false);
  assert.equal(runner.value.attempt, 1);
  runner.unmount();
  assert.equal(timers.size, 0);
});
test("Unsupported builds do not start map loading or enable selection", () => {
  const runner = hooks();
  let timers = 0;
  const module = loader(
    { react: runner.react, "../../../config/maps": { mapAvailable: false } },
    { setTimeout: () => timers++ },
  )("src/screens/journey-search/hooks/use-pin-picker.ts");
  runner.mount(module.usePinPicker);
  runner.value.presented();
  runner.value.measured(390, 600);
  runner.render();
  assert.equal(runner.value.canMount, false);
  assert.equal(timers, 0);
  runner.unmount();
});

function pickerScreen(issue = null) {
  const runner = hooks();
  let picked,
    closed = 0,
    loaded = 0;
  const state = {
    pin: { latitude: 9.03, longitude: 38.74 },
    loaded: true,
    canMount: !issue,
    canSelect: !issue,
    attempt: 0,
    place: (point) => (picked = point),
    mapLoaded: () => loaded++,
    presented: () => {},
    measured: () => {},
    retry: () => {},
  };
  const module = loader({
    react: runner.react,
    "react-native": {
      ActivityIndicator: "Spinner",
      Modal: "Modal",
      Pressable: "Pressable",
      Text: "Text",
      View: "View",
      StyleSheet: { absoluteFill: fill },
    },
    "react-native-maps": {
      __esModule: true,
      default: "GoogleMap",
      Marker: "Marker",
      PROVIDER_GOOGLE: "google",
    },
    "react-native-safe-area-context": { SafeAreaView: "SafeAreaView" },
    "../../../config/maps": {
      mapIssue: issue,
      mapIssueMessage: () => "Install an updated Travide build.",
      addisMapRegion: { latitude: 9.031, longitude: 38.74 },
    },
    "../../../i18n/strings": strings,
    "../../../styles/appearance": {
      useThemePreference: () => ({ dark: false }),
    },
    "../../../styles/theme": { usePalette: () => palette },
    "../hooks/use-pin-picker": { usePinPicker: () => state },
  })("src/screens/journey-search/components/pin-picker.tsx");
  runner.mount(() =>
    module.PinPicker({
      close: () => closed++,
      select: (point) => (picked = point),
    }),
  );
  return { runner, state, counts: () => ({ picked, closed, loaded }) };
}
test("Pin map fills its measured parent, uses Google, and returns coordinates", () => {
  const { runner, counts } = pickerScreen();
  const map = find(runner.value, (node) => node.type === "GoogleMap")[0];
  assert.equal(map.props.provider, "google");
  assert.equal(map.props.style, fill);
  map.props.onMapLoaded();
  map.props.onPress({
    nativeEvent: { coordinate: { latitude: 9.1, longitude: 38.8 } },
  });
  assert.equal(counts().loaded, 1);
  assert.equal(counts().picked.latitude, 9.1);
  const buttons = find(runner.value, (node) => node.type === "Pressable");
  buttons.at(-1).props.onPress();
  assert.equal(counts().picked.latitude, 9.03);
  runner.unmount();
});
test("Missing SDK shows useful guidance instead of a blank native map", () => {
  const { runner, counts } = pickerScreen("native_missing");
  assert.equal(
    find(runner.value, (node) => node.type === "GoogleMap").length,
    0,
  );
  assert.ok(
    find(runner.value, (node) => node.props?.accessibilityRole === "alert")
      .length,
  );
  const buttons = find(runner.value, (node) => node.type === "Pressable");
  assert.equal(buttons.at(-1).props.disabled, true);
  buttons[0].props.onPress();
  assert.equal(counts().closed, 1);
  runner.unmount();
});

test("Sponsor paging calculations clamp positions and bound dots to seven", () => {
  const { pageAtOffset, sponsorDots } = loader()(
    "src/screens/journey-search/sponsor-pagination.ts",
  );
  assert.equal(pageAtOffset(724, 362, 9), 2);
  assert.equal(pageAtOffset(-20, 362, 9), 0);
  assert.equal(pageAtOffset(999999, 362, 9), 8);
  assert.equal(sponsorDots(0, 1).length, 0);
  assert.equal(sponsorDots(18, 100).length, 7);
  assert.equal(sponsorDots(18, 100).filter((dot) => dot.selected).length, 1);
});

function feedHarness(fetch) {
  const runner = hooks();
  const module = loader({
    react: runner.react,
    "@react-navigation/native": {
      useFocusEffect: (effect) => runner.react.useEffect(effect, [effect]),
    },
    "react-native": { AppState: { addEventListener: eventListener } },
    "../../../api/content": { sponsorPage: fetch },
    "../../../api/client": { ApiError },
  })("src/screens/journey-search/hooks/use-sponsor-feed.ts");
  runner.mount(() => module.useSponsorFeed([ad("seed")]));
  return runner;
}
class ApiError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}
test("Sponsor feed goes beyond three, deduplicates pages, and ignores duplicate load taps", async () => {
  const next = deferred();
  let calls = 0;
  const runner = feedHarness(async (cursor) => {
    calls++;
    return cursor
      ? next.promise
      : {
          items: [ad("a"), ad("b"), ad("c"), ad("d")],
          next_cursor: "next",
          has_more: true,
        };
  });
  await runner.settle();
  assert.equal(runner.value.items.length, 4);
  runner.value.loadMore();
  runner.value.loadMore();
  assert.equal(calls, 2);
  next.resolve({
    items: [ad("d"), ad("e")],
    next_cursor: null,
    has_more: false,
  });
  await runner.settle();
  assert.equal(runner.value.items.length, 5);
  assert.equal(runner.value.items[4].id, "e");
  runner.unmount();
});
test("Sponsor errors retain existing cards and can be retried", async () => {
  let fails = true;
  const runner = feedHarness(async () => {
    if (fails) throw new Error("offline");
    return { items: [ad("new")], next_cursor: null, has_more: false };
  });
  await runner.settle();
  assert.equal(runner.value.items[0].id, "seed");
  assert.equal(runner.value.error, true);
  fails = false;
  runner.value.retry();
  await runner.settle();
  assert.equal(runner.value.items[0].id, "new");
  assert.equal(runner.value.error, false);
  runner.unmount();
});
test("A stale sponsor cursor restarts the feed rather than retrying it forever", async () => {
  const cursors = [];
  const runner = feedHarness(async (cursor) => {
    cursors.push(cursor);
    if (cursor) throw new ApiError("invalid_cursor");
    return { items: [ad("a")], next_cursor: "bad", has_more: true };
  });
  await runner.settle();
  runner.value.loadMore();
  await runner.settle();
  assert.equal(runner.value.error, true);
  runner.value.retry();
  await runner.settle();
  assert.equal(cursors.at(-1), undefined);
  runner.unmount();
});
test("Sponsor fetches are aborted when the home screen loses focus", async () => {
  const pending = deferred();
  let signal;
  const runner = feedHarness(async (_cursor, cancel) => {
    signal = cancel;
    return pending.promise;
  });
  runner.unmount();
  assert.equal(signal.aborted, true);
  pending.resolve({ items: [ad("late")], has_more: false, next_cursor: null });
  await runner.settle();
});

test("Sponsor cards use full-card images, overlaid copy, and an image-error fallback", async () => {
  const runner = hooks();
  let opened;
  const module = loader({
    react: runner.react,
    "react-native": {
      ImageBackground: "Image",
      Linking: { openURL: async (url) => (opened = url) },
      Pressable: "Pressable",
      StyleSheet: { absoluteFill: fill },
      Text: "Text",
      View: "View",
    },
    "../../../api/client": { publicAssetUrl: (value) => value },
    "../../../i18n/strings": strings,
    "../../../styles/theme": { usePalette: () => palette },
  })("src/screens/journey-search/components/sponsor-card.tsx");
  const sponsor = ad("a");
  runner.mount(() =>
    module.SponsorCard({ ad: sponsor, width: 346, height: 220 }),
  );
  const image = find(runner.value, (node) => node.type === "Image")[0];
  assert.equal(image.props.resizeMode, "cover");
  assert.equal(image.props.style, fill);
  assert.equal(runner.value.props.style.borderRadius, 24);
  await runner.value.props.onPress();
  assert.equal(opened, "https://example.invalid");
  image.props.onError();
  await runner.settle();
  assert.equal(find(runner.value, (node) => node.type === "Image").length, 0);
  runner.unmount();
});
test("Sponsor carousel is horizontal and virtualized, with hidden scrollbars", async () => {
  const runner = hooks();
  const items = Array.from({ length: 12 }, (_, index) => ad(String(index)));
  let more = 0;
  const module = loader({
    react: runner.react,
    "react-native": {
      ActivityIndicator: "Spinner",
      FlatList: "List",
      Platform: { OS: "ios" },
      Pressable: "Pressable",
      Text: "Text",
      View: "View",
      useWindowDimensions: () => ({ width: 390, fontScale: 1 }),
    },
    "../../../i18n/strings": strings,
    "../../../styles/appearance": { useHomeContent: () => ({ ads: items }) },
    "../../../styles/theme": { usePalette: () => palette },
    "../hooks/use-sponsor-feed": {
      useSponsorFeed: () => ({
        items,
        loadMore: () => more++,
        loading: false,
        error: false,
      }),
    },
    "./sponsor-card": { SponsorCard: "SponsorCard" },
  })("src/screens/journey-search/components/home-extras.tsx");
  runner.mount(module.SponsorAds);
  await runner.settle();
  const list = find(runner.value, (node) => node.type === "List")[0];
  assert.equal(list.props.horizontal, true);
  assert.equal(list.props.showsHorizontalScrollIndicator, false);
  assert.equal(list.props.windowSize, 3);
  assert.equal(list.props.initialNumToRender, 2);
  list.props.onMomentumScrollEnd({
    nativeEvent: { contentOffset: { x: list.props.snapToInterval * 4 } },
  });
  await runner.settle();
  assert.equal(
    find(
      runner.value,
      (node) => node.props?.accessibilityLabel === "Current sponsor 5",
    ).length,
    1,
  );
  list.props.onEndReached();
  assert.equal(more, 1);
  runner.unmount();
});
