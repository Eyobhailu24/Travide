const test = require("node:test");
const assert = require("node:assert/strict");
const { loader, hooks, deferred } = require("./harness.cjs");

class ApiError extends Error {
  constructor(status, message, code) {
    super(message);
    Object.assign(this, { status, code });
  }
}
const removeListener = () => ({ remove() {} });
const storage = () => {
  const values = new Map();
  return {
    values,
    async getItemAsync(key) {
      return values.get(key) ?? null;
    },
    async setItemAsync(key, value) {
      values.set(key, value);
    },
    async deleteItemAsync(key) {
      values.delete(key);
    },
  };
};
const account = {
  id: "test-account",
  email: "qa@travide.invalid",
  display_name: "[TEST] Passenger",
  permissions: ["routes.read"],
};
const access = {
  state: "trial",
  search_allowed: true,
  until: new Date(Date.now() + 86_400_000).toISOString(),
};
const strings = { useStrings: () => ({ locale: "en", t: (key) => key }) };
function transport(fetch, globals = {}) {
  return loader(
    {
      "expo-file-system": {
        File: class {
          size = 100;
        },
      },
      "expo/fetch": { fetch },
    },
    { fetch, ...globals },
  )("src/api/client.ts");
}

test("API sends JSON and authorization to the configured backend", async () => {
  let sent;
  const client = transport(async (url, options) => {
    sent = { url, ...options };
    return { status: 200, ok: true, json: async () => ({ id: "created" }) };
  });
  assert.equal(
    (
      await client.request("/accounts", {
        token: "synthetic",
        method: "POST",
        body: { locale: "om" },
      })
    ).id,
    "created",
  );
  assert.equal(sent.url, "http://127.0.0.1:8000/api/v1/accounts");
  assert.equal(sent.headers.get("Authorization"), "Bearer synthetic");
  assert.equal(sent.headers.get("Content-Type"), "application/json");
  assert.equal(JSON.parse(sent.body).locale, "om");
});
test("API accepts empty 204 responses", async () => {
  const client = transport(async () => ({
    ok: true,
    status: 204,
    json: async () => {
      throw new Error("not JSON");
    },
  }));
  assert.equal(await client.request("/auth/logout"), undefined);
});
for (const [label, json] of [
  [
    "malformed JSON",
    async () => {
      throw new SyntaxError("bad");
    },
  ],
  ["null JSON", async () => null],
  ["primitive JSON", async () => "bad"],
]) {
  test(`API rejects successful ${label} instead of passing undefined into screens`, async () => {
    const client = transport(async () => ({ ok: true, status: 200, json }));
    await assert.rejects(
      client.request("/routes"),
      (error) => error.code === "invalid_response",
    );
  });
}
test("API preserves structured validation errors and non-JSON server failures", async () => {
  const client = transport(async () => ({
    ok: false,
    status: 422,
    json: async () => ({
      code: "invalid_request",
      errors: [{ message: "Value error, Invalid number." }],
    }),
  }));
  await assert.rejects(
    client.request("/accounts"),
    (error) => error.status === 422 && error.message === "Invalid number.",
  );
  const invalid = transport(async () => ({
    ok: false,
    status: 500,
    json: async () => {
      throw new SyntaxError();
    },
  }));
  await assert.rejects(
    invalid.request("/routes"),
    (error) =>
      error.status === 500 && error.message === "Try again in a moment.",
  );
});
test("API timeout includes reading a stalled response body", async () => {
  const client = transport(
    async (_url, { signal }) => ({
      ok: true,
      status: 200,
      json: () =>
        new Promise((_resolve, reject) =>
          signal.addEventListener("abort", () => reject(new Error("aborted"))),
        ),
    }),
    { setTimeout: (fn) => setTimeout(fn, 5) },
  );
  await assert.rejects(client.request("/routes"), /Couldn't reach Travide/);
});
test("API caller cancellation reaches the transport", async () => {
  const cancel = new AbortController();
  const client = transport(async (_url, { signal }) => {
    assert.equal(signal.aborted, true);
    throw new Error("cancelled");
  });
  cancel.abort();
  await assert.rejects(
    client.request("/routes", { signal: cancel.signal }),
    /cancelled/,
  );
});
test("Image upload uses the binary Expo transport and JPEG content type", async () => {
  let sent;
  const client = transport(async (url, options) => {
    sent = { url, ...options };
    return {
      ok: true,
      status: 201,
      json: async () => ({ id: "photo", size_bytes: 100 }),
    };
  });
  assert.equal(
    (await client.uploadTerminalPhoto("file:///synthetic.jpg", "synthetic")).id,
    "photo",
  );
  assert.equal(sent.headers["Content-Type"], "image/jpeg");
  assert.equal(sent.url.endsWith("/terminal-photos"), true);
});

function formFixture() {
  const module = loader()("src/screens/capture-route/form-data.ts");
  const form = module.formFromRevision();
  Object.assign(form, {
    terminal: "[TEST] Tulu Dimtu",
    destination: "[TEST] Lebu",
    subcity: "[TEST] Akaki",
    fareMin: "40",
    fareMax: "45",
    opens: "06:00",
    closes: "22:00",
    days: ["mon"],
  });
  Object.assign(form.points[0], { latitude: "8.88", longitude: "38.80" });
  Object.assign(form.points[1], { latitude: "8.94", longitude: "38.73" });
  return { ...module, form };
}
test("Guider form converts ETB to minor units and preserves additional service windows", () => {
  const { form, draftFromForm } = formFixture();
  const second = { days: ["sat"], opens: "07:00", closes: "18:00" };
  const value = draftFromForm(form, null, { service_windows: [{}, second] });
  assert.equal(value.fare_min_minor, 4000);
  assert.equal(value.points[0].name, "[TEST] Tulu Dimtu");
  assert.equal(value.service_windows.length, 2);
  assert.equal(value.service_windows[1], second);
});
for (const [name, change] of [
  ["blank coordinates", (form) => (form.points[0].latitude = "")],
  ["out-of-range coordinates", (form) => (form.points[1].longitude = "181")],
  ["inverted fare range", (form) => (form.fareMax = "1")],
  ["too many fare decimals", (form) => (form.fareMin = "2.001")],
  ["invalid service hours", (form) => (form.closes = "25:00")],
  [
    "duplicate segment fares",
    (form) =>
      (form.segmentFares = [
        { board: "1", exit: "2", minimum: "20", maximum: "" },
        { board: "1", exit: "2", minimum: "20", maximum: "" },
      ]),
  ],
])
  test(`Guider form rejects ${name}`, () => {
    const { form, draftFromForm } = formFixture();
    change(form);
    assert.throws(() => draftFromForm(form, null));
  });

test("Password change accepts a legacy current password and requires a matching strong new password", () => {
  const runner = hooks();
  let submitted;
  const module = loader({
    react: runner.react,
    "../../profile/hooks/use-profile": {
      useProfile: () => ({
        password: async (...args) => {
          submitted = args;
          return true;
        },
      }),
    },
  })("src/screens/change-password/hooks/use-change-password.ts");
  runner.mount(module.useChangePassword);
  runner.value.setCurrent("11111111");
  runner.value.setPassword("NewPassword2026");
  runner.value.setConfirmation("NewPassword2026");
  runner.render();
  assert.equal(runner.value.ready, true);
  runner.value.submit();
  assert.deepEqual(submitted, ["11111111", "NewPassword2026"]);
  runner.value.setConfirmation("wrong");
  runner.render();
  assert.equal(runner.value.ready, false);
  assert.equal(runner.value.mismatch, true);
  runner.unmount();
});

test("Session accepts login, refreshes entitlements, and clears a revoked session", async () => {
  const runner = hooks(),
    store = storage();
  let revoked = false;
  const module = loader({
    react: runner.react,
    "expo-secure-store": store,
    "react-native": { AppState: { addEventListener: removeListener } },
    "../api/account": { readAccess: async () => access },
    "../api/client": {
      ApiError,
      request: async (path) => {
        if (revoked && path === "/auth/me") throw new ApiError(401, "expired");
        return account;
      },
    },
  })("src/session/session-provider.tsx");
  runner.mount(() => module.SessionProvider({ children: null }));
  await runner.settle();
  assert.equal(runner.value.props.value.loading, false);
  await runner.value.props.value.accept({ account, access_token: "synthetic" });
  await runner.settle();
  assert.equal(runner.value.props.value.session.account.id, account.id);
  assert.equal(runner.value.props.value.signInSequence, 1);
  revoked = true;
  await assert.rejects(runner.value.props.value.refresh());
  await runner.settle();
  assert.equal(runner.value.props.value.session, null);
  assert.equal(store.values.has("travide.session"), false);
  runner.unmount();
});

test("Session keeps a valid account during a temporary connection failure", async () => {
  const runner = hooks(),
    store = storage();
  store.values.set("travide.session", "synthetic");
  let offline = false;
  const module = loader({
    react: runner.react,
    "expo-secure-store": store,
    "react-native": { AppState: { addEventListener: removeListener } },
    "../api/account": { readAccess: async () => access },
    "../api/client": {
      ApiError,
      request: async () => {
        if (offline) throw new Error("offline");
        return account;
      },
    },
  })("src/session/session-provider.tsx");
  runner.mount(() => module.SessionProvider({ children: null }));
  await runner.settle();
  offline = true;
  await assert.rejects(runner.value.props.value.refresh());
  await runner.settle();
  assert.equal(runner.value.props.value.session.account.id, account.id);
  assert.equal(store.values.get("travide.session"), "synthetic");
  runner.unmount();
});

test("Cancelled social linking does not report success", async () => {
  const runner = hooks();
  let accepted = 0;
  const module = loader({
    react: runner.react,
    "../../../api/account": {
      readProfile: async () => ({ ...account, locale: "en" }),
    },
    "../../../api/client": { request: async () => ({}) },
    "../../../api/social": {
      openSocial: async () => null,
      exchangeSocial: async () => {
        throw new Error("must not exchange");
      },
    },
    "../../../session/session-provider": {
      useSession: () => ({
        session: { account, token: "synthetic" },
        accept: async () => accepted++,
        refresh: async () => {},
      }),
    },
  })("src/screens/profile/hooks/use-profile.ts");
  runner.mount(module.useProfile);
  await runner.settle();
  assert.equal(await runner.value.link("google"), false);
  await runner.settle();
  assert.equal(runner.value.message, "");
  assert.equal(accepted, 0);
  runner.unmount();
});

test("Sign-in ignores rapid duplicate taps", async () => {
  const runner = hooks(),
    pending = deferred();
  let calls = 0;
  const module = loader({
    react: runner.react,
    "../../../i18n/strings": strings,
    "../../../api/account": {},
    "../../../api/client": {},
    "../../../api/social": {},
    "../../../session/session-provider": {
      useSession: () => ({
        signIn: () => {
          calls++;
          return pending.promise;
        },
      }),
    },
  })("src/screens/sign-in/hooks/use-account-entry.ts");
  runner.mount(() => module.useAccountEntry("en"));
  const first = runner.value.submit();
  const second = runner.value.submit();
  assert.equal(calls, 1);
  pending.resolve();
  await Promise.all([first, second]);
  await runner.settle();
  assert.equal(runner.value.busy, false);
  runner.unmount();
});

test("Journey search cancels old results when an endpoint changes", async () => {
  const runner = hooks(),
    pending = deferred();
  let signal;
  const module = loader({
    react: runner.react,
    "../../../api/journeys": {
      searchJourneys: async (_token, _from, _to, cancel) => {
        signal = cancel;
        return pending.promise;
      },
    },
    "../../../api/client": { ApiError },
    "../../../session/session-provider": {
      useSession: () => ({ refresh: async () => {} }),
    },
  })("src/screens/journey-search/hooks/use-journey-search.ts");
  runner.mount(() => module.useJourneySearch("synthetic"));
  runner.value.change("origin", { label: "A", endpoint: { location_id: "a" } });
  runner.value.change("destination", {
    label: "B",
    endpoint: { location_id: "b" },
  });
  runner.render();
  const first = runner.value.search();
  runner.value.change("destination", {
    label: "C",
    endpoint: { location_id: "c" },
  });
  runner.render();
  assert.equal(signal.aborted, true);
  pending.resolve({ items: ["old"] });
  await first;
  await runner.settle();
  assert.equal(runner.value.result, undefined);
  assert.equal(runner.value.busy, false);
  runner.unmount();
});

test("Journey subscription errors refresh the entitlement gate", async () => {
  const runner = hooks();
  let refreshes = 0;
  const module = loader({
    react: runner.react,
    "../../../api/journeys": {
      searchJourneys: async () => {
        throw new ApiError(403, "Subscribe", "subscription_required");
      },
    },
    "../../../api/client": { ApiError },
    "../../../session/session-provider": {
      useSession: () => ({
        refresh: async () => {
          refreshes++;
        },
      }),
    },
  })("src/screens/journey-search/hooks/use-journey-search.ts");
  runner.mount(() => module.useJourneySearch("synthetic"));
  runner.value.change("origin", { endpoint: {} });
  runner.value.change("destination", { endpoint: {} });
  runner.render();
  await runner.value.search();
  await runner.settle();
  assert.equal(refreshes, 1);
  assert.equal(runner.value.error, "Subscribe");
  runner.unmount();
});

test("Location lookup survives Google failure when local boarding matches exist", async () => {
  const runner = hooks();
  const module = loader(
    {
      react: runner.react,
      "../../../api/journeys": {
        lookupBoardingLocations: async () => ({ items: [{ id: "test-lebu" }] }),
        lookupPlaces: async () => {
          throw new Error("provider unavailable");
        },
      },
    },
    { setTimeout: (fn) => setTimeout(fn, 1) },
  )("src/screens/journey-search/hooks/use-location-lookup.ts");
  runner.mount(() =>
    module.useLocationLookup(
      "synthetic",
      "Lebu",
      true,
      "synthetic-session",
      "en",
    ),
  );
  await new Promise((resolve) => setTimeout(resolve, 5));
  await runner.settle();
  assert.equal(runner.value.items[0].id, "test-lebu");
  assert.equal(runner.value.error, undefined);
  assert.equal(runner.value.loading, false);
  runner.unmount();
});

test("Published routes paginate without duplicates and ignore stale searches", async () => {
  const runner = hooks();
  let search = "",
    slow = deferred();
  const module = loader({
    react: runner.react,
    "@react-navigation/native": {
      useFocusEffect: (effect) => runner.react.useEffect(effect, [effect]),
    },
    "../../../api/routes": {
      publishedRoutes: async (_token, cursor, query) =>
        query === "old"
          ? slow.promise
          : {
              items: cursor
                ? [{ route_id: "a" }, { route_id: "b" }]
                : [{ route_id: "a" }],
              next_cursor: cursor ? null : "next",
              has_more: !cursor,
            },
    },
  })("src/screens/passenger-routes/hooks/use-published-routes.ts");
  runner.mount(() => module.usePublishedRoutes("synthetic", search));
  await runner.settle();
  await runner.value.load("next");
  await runner.settle();
  assert.equal(runner.value.page.items.length, 2);
  search = "old";
  runner.render();
  search = "new";
  runner.render();
  await runner.settle();
  slow.resolve({ items: [{ route_id: "old" }] });
  await runner.settle();
  assert.equal(runner.value.page.items[0].route_id, "a");
  runner.unmount();
});

test("Recent destinations recover corrupt storage and stay scoped to the account", async () => {
  const runner = hooks(),
    store = storage();
  store.values.set("travide.recent.test-account", "broken-json");
  const module = loader({
    react: runner.react,
    "expo-secure-store": store,
    "@react-navigation/native": {
      useFocusEffect: (effect) => runner.react.useEffect(effect, [effect]),
    },
    "../../../session/session-provider": {
      useSession: () => ({ session: { account } }),
    },
  })("src/screens/journey-search/hooks/use-recent-locations.ts");
  runner.mount(module.useRecentLocations);
  await runner.settle();
  assert.equal(runner.value.locations.length, 0);
  await runner.value.remember({
    label: "[TEST] Lebu",
    endpoint: { coordinates: { latitude: 8.94, longitude: 38.73 } },
  });
  await runner.settle();
  assert.equal(runner.value.locations[0].label, "[TEST] Lebu");
  assert.equal(store.values.has("travide.recent.guest"), false);
  runner.unmount();
});

test("Subscription prompt opens once per unpaid sign-in and skips paid accounts", async () => {
  const runner = hooks();
  let current = { session: { account, access }, signInSequence: 1 };
  const module = loader({
    react: runner.react,
    "../../session/session-provider": { useSession: () => current },
    "../../api/billing": {
      defaultPlan: async () => ({ default_minor: 10000 }),
    },
  })("src/navigation/hooks/use-subscription-prompt.ts");
  runner.mount(module.useSubscriptionPrompt);
  await runner.settle();
  assert.equal(runner.value.open, true);
  runner.value.close();
  await runner.settle();
  runner.render();
  assert.equal(runner.value.open, false);
  current = { ...current, signInSequence: 2 };
  runner.render();
  await runner.settle();
  assert.equal(runner.value.open, true);
  current = {
    ...current,
    session: { account, access: { ...access, state: "active" } },
  };
  runner.render();
  await runner.settle();
  assert.equal(runner.value.open, false);
  runner.unmount();
});

test("Payment links accept only the application callback and Chapa HTTPS domains", () => {
  const { checkoutReference, validCheckoutUrl } = loader()(
    "src/billing/checkout-link.ts",
  );
  const ref = "a".repeat(32);
  assert.equal(
    checkoutReference(`travide://billing/return?reference=${ref}`),
    ref,
  );
  for (const url of [
    `https://example.invalid/return?reference=${ref}`,
    `travide://billing/return?reference=bad`,
    `travide://wrong/return?reference=${ref}`,
  ])
    assert.equal(checkoutReference(url), null);
  for (const url of ["https://checkout.chapa.co/pay", "https://chapa.co/pay"])
    assert.equal(validCheckoutUrl(url), true);
  for (const url of [
    "http://checkout.chapa.co/pay",
    "https://chapa.co.evil.invalid/pay",
    "https://user:password@chapa.co/pay",
    "javascript:alert(1)",
  ])
    assert.equal(validCheckoutUrl(url), false);
});

test("Expo preview does not load unavailable native purchases", () => {
  const module = loader({
    expo: { requireOptionalNativeModule: () => null },
    "../../../i18n/strings": strings,
  })("src/screens/subscription/hooks/use-store-subscription.ts");
  assert.equal(module.useStoreSubscription().available, false);
  assert.equal(module.useStoreSubscription().canRestore, false);
});

test("Seasonal animation respects background, reduced motion, and listener cleanup", async () => {
  let appListener,
    motionListener,
    removed = 0,
    stopped = 0,
    running = false,
    visible;
  const module = loader({
    "react-native": {
      AppState: {
        currentState: "active",
        addEventListener: (_name, callback) => {
          appListener = callback;
          return {
            remove() {
              removed++;
            },
          };
        },
      },
      AccessibilityInfo: {
        isReduceMotionEnabled: async () => false,
        addEventListener: (_name, callback) => {
          motionListener = callback;
          return {
            remove() {
              removed++;
            },
          };
        },
      },
    },
  })("src/styles/seasonal-motion.ts");
  assert.equal(module.particleSpecs("none", 400, 800).length, 0);
  assert.ok(module.particleSpecs("snow", 400, 800).length <= 12);
  assert.ok(
    module.particleSpecs("leaves", 400, 800).every((item) => item.size < 31),
  );
  const cleanup = module.bindSeasonalMotion(
    {
      particles: [1],
      setRunning: (next) => (running = next),
      stop: () => stopped++,
    },
    true,
    (next) => (visible = next),
  );
  await new Promise(setImmediate);
  assert.equal(running, true);
  appListener("background");
  assert.equal(running, false);
  appListener("active");
  assert.equal(visible, true);
  motionListener(true);
  assert.equal(running, false);
  cleanup();
  assert.equal(removed, 2);
  assert.equal(stopped, 1);
});
