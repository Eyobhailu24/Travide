// Offline checks: compile only the selected source and inject every integration.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("../node_modules/typescript");

function source(file, dependencies = {}) {
  const code = ts.transpileModule(
    fs.readFileSync(path.join(__dirname, "../src", file), "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  const module = { exports: {} };
  vm.runInNewContext(
    code,
    {
      module,
      exports: module.exports,
      URL,
      AbortController,
      require(name) {
        if (!(name in dependencies))
          throw Error(`Unexpected dependency: ${name}`);
        return dependencies[name];
      },
    },
    { filename: file },
  );
  return module.exports;
}

const links = source("billing/checkout-link.ts");
test("payment return links and checkout hosts are validated", () => {
  const ref = "a".repeat(32);
  assert.equal(
    links.checkoutReference(`travide://billing/return?reference=${ref}`),
    ref,
  );
  for (const url of [
    null,
    "bad",
    `https://billing/return?reference=${ref}`,
    "travide://billing/return?reference=bad",
    `travide://auth/return?reference=${ref}`,
  ])
    assert.equal(links.checkoutReference(url), null);
  assert.equal(links.validCheckoutUrl("https://checkout.chapa.co/pay"), true);
  for (const url of [
    null,
    "https://chapa.co.evil.invalid",
    "http://chapa.co",
    "https://user:password@chapa.co",
  ])
    assert.equal(links.validCheckoutUrl(url), false);
});

function nativeMotion() {
  const timings = [],
    loops = [],
    listeners = {};
  const reactNative = {
    Easing: { linear: (value) => value },
    Animated: {
      add(value, offset) {
        return { value, offset };
      },
      modulo(value, divisor) {
        return { value, divisor, interpolate: (config) => config };
      },
      Value: class {
        constructor(value) {
          this.value = value;
        }
        setValue(value) {
          this.value = value;
        }
        interpolate(value) {
          return value;
        }
      },
      timing(value, config) {
        timings.push(config);
        return config;
      },
      sequence(items) {
        return items;
      },
      loop(sequence, config) {
        const loop = {
          sequence,
          config,
          starts: 0,
          stops: 0,
          resets: 0,
          finished: false,
          start() {
            if (!this.finished) this.starts++;
          },
          stop() {
            this.finished = true;
            this.stops++;
          },
          reset() {
            this.finished = false;
            this.resets++;
          },
        };
        loops.push(loop);
        return loop;
      },
    },
    AppState: {
      currentState: "active",
      addEventListener(_, fn) {
        listeners.state = fn;
        return {
          remove() {
            delete listeners.state;
          },
        };
      },
    },
    AccessibilityInfo: {
      isReduceMotionEnabled: async () => false,
      addEventListener(_, fn) {
        listeners.motion = fn;
        return {
          remove() {
            delete listeners.motion;
          },
        };
      },
    },
  };
  return {
    ...source("styles/seasonal-motion.ts", { "react-native": reactNative }),
    timings,
    loops,
    listeners,
  };
}
test("seasonal particles stay bounded and animate without blocking interactions", () => {
  const m = nativeMotion();
  assert.equal(m.particleSpecs("none", 390, 844).length, 0);
  for (const width of [320, 390, 1024, 2000]) {
    const snow = m.particleSpecs("snow", width, 844),
      leaves = m.particleSpecs("leaves", width, 844);
    assert.ok(snow.length === leaves.length && snow.length <= 12);
    assert.ok(
      leaves.every(
        (item) => item.left >= 0 && item.left < width && item.duration >= 14500,
      ),
    );
  }
  const c = m.createSeasonalMotion("leaves", 390, 844);
  assert.ok(
    c.particles.every(
      (item) => item.size >= 22 * 0.82 && item.size < 37 * 0.82,
    ),
  );
  c.setRunning(true);
  c.setRunning(true);
  assert.ok(m.loops.every((item) => item.starts === 1));
  assert.ok(
    m.timings.every(
      (item) => item.useNativeDriver && item.isInteraction === false,
    ),
  );
  assert.ok(
    m.loops.every(
      (item) => item.config.iterations === -1 && item.sequence.useNativeDriver,
    ),
  );
  c.stop();
  assert.ok(m.loops.every((item) => item.stops === 1));
});
test("stopped seasonal loops reset and restart on repeated page focus", async () => {
  const m = nativeMotion();
  const c = m.createSeasonalMotion("snow", 390, 844);
  for (let visit = 1; visit <= 4; visit++) {
    const unbind = m.bindSeasonalMotion(c, true, () => {});
    await Promise.resolve();
    assert.ok(
      m.loops.every((item) => item.starts === visit && item.resets === visit),
    );
    assert.ok(c.particles.every((item) => item.motion.value === 0));
    unbind();
  }
});
test("seasonal animation pauses in background, honors Reduce Motion, and cleans up", async () => {
  const m = nativeMotion(),
    c = m.createSeasonalMotion("snow", 390, 844);
  let visible;
  const unbind = m.bindSeasonalMotion(c, true, (value) => {
    visible = value;
  });
  await Promise.resolve();
  assert.equal(visible, true);
  m.listeners.state("background");
  assert.equal(visible, false);
  m.listeners.state("active");
  assert.equal(visible, true);
  m.listeners.motion(true);
  assert.equal(visible, false);
  m.listeners.motion(false);
  assert.equal(visible, true);
  unbind();
  assert.equal(Object.keys(m.listeners).length, 0);
  const starts = m.loops[0].starts;
  const unfocused = m.bindSeasonalMotion(c, false, (value) => {
    visible = value;
  });
  await Promise.resolve();
  assert.equal(visible, false);
  assert.equal(m.loops[0].starts, starts);
  unfocused();
});

// Minimal hook runner for state/effect behavior; native rendering stays a device check.
function hooks() {
  const slots = [];
  let cursor = 0,
    effects = [],
    dirty = false,
    render;
  const changed = (a, b) =>
    !a ||
    !b ||
    a.length !== b.length ||
    a.some((value, i) => !Object.is(value, b[i]));
  const react = {
    useState(initial) {
      const i = cursor++;
      if (!slots[i])
        slots[i] = {
          value: typeof initial === "function" ? initial() : initial,
        };
      return [
        slots[i].value,
        (next) => {
          const value =
            typeof next === "function" ? next(slots[i].value) : next;
          if (!Object.is(value, slots[i].value)) {
            slots[i].value = value;
            dirty = true;
          }
        },
      ];
    },
    useRef(initial) {
      const i = cursor++;
      if (!slots[i]) slots[i] = { current: initial };
      return slots[i];
    },
    useCallback(fn, deps) {
      const i = cursor++;
      if (!slots[i] || changed(slots[i].deps, deps)) slots[i] = { deps, fn };
      return slots[i].fn;
    },
    useEffect(fn, deps) {
      const i = cursor++;
      if (!slots[i] || changed(slots[i].deps, deps))
        effects.push(() => {
          slots[i]?.cleanup?.();
          slots[i] = { deps, cleanup: fn() };
        });
    },
  };
  return {
    react,
    result: undefined,
    mount(fn) {
      render = fn;
      this.render();
    },
    render() {
      cursor = 0;
      dirty = false;
      this.result = render();
      const pending = effects;
      effects = [];
      pending.forEach((run) => run());
    },
    async flush() {
      for (let i = 0; i < 12; i++) {
        await new Promise((resolve) => setImmediate(resolve));
        if (dirty) this.render();
      }
    },
    unmount() {
      slots.forEach((slot) => slot?.cleanup?.());
    },
  };
}
function deferred() {
  let resolve;
  const promise = new Promise((r) => {
    resolve = r;
  });
  return { promise, resolve };
}
function checkoutFixture(options = {}) {
  const runner = hooks(),
    calls = { create: 0, verify: 0, refresh: 0, browser: 0 };
  const checkout = {
    reference: "a".repeat(32),
    status: "pending",
    url: "https://checkout.chapa.co/offline",
    amount_minor: 10000,
  };
  const plan = {
    id: "monthly",
    version: 1,
    default_minor: 10000,
    web_enabled: true,
  };
  let serverPending = options.pending ?? null,
    verified = false;
  const browser = options.browser ?? Promise.resolve();
  const { useChapaCheckout } = source(
    "screens/subscription/hooks/use-chapa-checkout.ts",
    {
      react: runner.react,
      "react-native": {
        AppState: {
          addEventListener() {
            return { remove() {} };
          },
        },
      },
      "@react-navigation/native": { useIsFocused: () => true },
      "expo-secure-store": {
        setItemAsync: async () => {
          if (options.storageFails) throw Error("Storage unavailable");
        },
        deleteItemAsync: async () => {},
        getItemAsync: async () => null,
      },
      "expo-web-browser": {
        openBrowserAsync: async () => {
          calls.browser++;
          await browser;
        },
      },
      "expo-crypto": { randomUUID: () => "offline-key" },
      "../../../api/client": { ApiError: class ApiError extends Error {} },
      "../../../api/billing": {
        planPage: async () => ({ items: [plan], page: 1, page_count: 1 }),
        pendingCheckout: async () => ({ checkout: serverPending }),
        createCheckout: async () => {
          calls.create++;
          serverPending = checkout;
          return checkout;
        },
        checkCheckout: async () => {
          calls.verify++;
          return {
            checkout: {
              ...checkout,
              status: options.expired
                ? "expired"
                : verified
                  ? "active"
                  : "pending",
            },
            access: {
              state: options.expired
                ? "subscription_required"
                : verified
                  ? "active"
                  : "trial",
            },
          };
        },
        closeCheckout: async () => {
          serverPending = null;
        },
      },
      "../../../session/session-provider": {
        useSession: () => ({
          session: { token: "offline", account: { id: "buyer" } },
          refresh: async () => {
            calls.refresh++;
          },
        }),
      },
      "../../../billing/checkout-link": links,
    },
  );
  runner.mount(() => useChapaCheckout());
  return {
    runner,
    calls,
    checkout,
    markPaid() {
      verified = true;
    },
  };
}
test("double taps create one checkout and pending payment does not grant access", async () => {
  const gate = deferred(),
    f = checkoutFixture({ browser: gate.promise });
  await f.runner.flush();
  const first = f.runner.result.buy(),
    second = f.runner.result.buy();
  await f.runner.flush();
  assert.equal(f.calls.create, 1);
  assert.equal(f.calls.browser, 1);
  gate.resolve();
  await Promise.all([first, second]);
  await f.runner.flush();
  assert.equal(f.runner.result.pending.reference, f.checkout.reference);
  assert.equal(f.calls.refresh, 0);
  f.markPaid();
  await f.runner.result.check();
  await f.runner.flush();
  assert.equal(f.runner.result.pending, null);
  assert.equal(f.calls.refresh, 1);
  f.runner.unmount();
});
test("reopening My Pass recovers server checkout without creating another", async () => {
  const existing = {
    reference: "a".repeat(32),
    status: "pending",
    url: "https://checkout.chapa.co/offline",
  };
  const f = checkoutFixture({ pending: existing });
  await f.runner.flush();
  await f.runner.result.buy();
  assert.equal(f.calls.create, 0);
  assert.equal(f.runner.result.pending.reference, existing.reference);
  assert.equal(f.calls.verify, 1);
  f.runner.unmount();
});
test("secure storage failure cannot prevent verified access refresh", async () => {
  const f = checkoutFixture({ storageFails: true });
  await f.runner.flush();
  await f.runner.result.buy();
  await f.runner.flush();
  f.markPaid();
  await f.runner.result.check();
  await f.runner.flush();
  assert.equal(f.calls.refresh, 1);
  assert.equal(f.runner.result.pending, null);
  f.runner.unmount();
});
test("an old expired receipt is cleared instead of blocking another checkout", async () => {
  const existing = {
    reference: "a".repeat(32),
    status: "pending",
    url: "https://checkout.chapa.co/offline",
  };
  const f = checkoutFixture({ pending: existing, expired: true });
  await f.runner.flush();
  assert.equal(f.runner.result.pending, null);
  assert.match(f.runner.result.message, /pass has ended/);
  assert.equal(f.calls.refresh, 1);
  f.runner.unmount();
});
test("subscription prompt appears once per fresh unpaid sign-in and skips paid/staff accounts", async () => {
  const runner = hooks();
  let sequence = 0;
  let state = "trial";
  const { useSubscriptionPrompt } = source(
    "navigation/hooks/use-subscription-prompt.ts",
    {
      react: runner.react,
      "../../api/billing": {
        defaultPlan: async () => ({ default_minor: 10000 }),
      },
      "../../session/session-provider": {
        useSession: () => ({
          signInSequence: sequence,
          session: {
            account: { id: "buyer", permissions: ["routes.read"] },
            access: { state },
          },
        }),
      },
    },
  );
  runner.mount(useSubscriptionPrompt);
  await runner.flush();
  assert.equal(runner.result.open, false);
  sequence = 1;
  runner.render();
  await runner.flush();
  assert.equal(runner.result.open, true);
  runner.result.close();
  await runner.flush();
  runner.render();
  await runner.flush();
  assert.equal(runner.result.open, false);
  sequence = 2;
  runner.render();
  await runner.flush();
  assert.equal(runner.result.open, true);
  state = "active";
  runner.render();
  await runner.flush();
  assert.equal(runner.result.open, false);
  state = "staff";
  sequence = 3;
  runner.render();
  await runner.flush();
  assert.equal(runner.result.open, false);
  state = "verification_required";
  sequence = 4;
  runner.render();
  await runner.flush();
  assert.equal(runner.result.open, false);
  state = "trial";
  runner.render();
  await runner.flush();
  assert.equal(runner.result.open, true);
  runner.unmount();
});
