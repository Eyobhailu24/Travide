// Executes actual TypeScript modules with explicit native/provider stand-ins.
// This checks hook and transport behavior; it is not a native UI renderer.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("../node_modules/typescript");
const root = path.resolve(__dirname, "..");
const jsx = (type, props, key) => ({ type, props: props || {}, key });

function loader(mocks = {}, globals = {}) {
  const cache = new Map();
  function load(relative) {
    let file = path.resolve(root, relative);
    if (!file.startsWith(root + path.sep))
      throw new Error("Only mobile sources are allowed.");
    if (!path.extname(file))
      file = [file + ".ts", file + ".tsx", file + ".json"].find(fs.existsSync);
    if (!file || path.basename(file).startsWith(".env"))
      throw new Error("Unexpected source path.");
    if (cache.has(file)) return cache.get(file).exports;
    const module = { exports: {} };
    cache.set(file, module);
    if (file.endsWith(".json"))
      return (module.exports = JSON.parse(fs.readFileSync(file, "utf8")));
    const compiled = ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
        resolveJsonModule: true,
      },
    }).outputText;
    const context = vm.createContext({
      AbortController,
      AbortSignal,
      Headers,
      URL,
      URLSearchParams,
      Error,
      TypeError,
      Uint8Array,
      setTimeout,
      clearTimeout,
      setInterval: () => 1,
      clearInterval: () => {},
      process: { env: { EXPO_PUBLIC_API_URL: "http://127.0.0.1:8000/api/v1" } },
      fetch: () => {
        throw new Error("Network is forbidden in offline mobile checks.");
      },
      console,
      ...globals,
    });
    const requireMock = (name) => {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      if (name === "react/jsx-runtime")
        return { jsx, jsxs: jsx, Fragment: "Fragment" };
      if (name.startsWith("."))
        return load(
          path.relative(root, path.resolve(path.dirname(file), name)),
        );
      throw new Error("Unmocked dependency: " + name);
    };
    vm.runInContext(
      "(function(require,module,exports){" + compiled + "\n})",
      context,
      { filename: file },
    )(requireMock, module, module.exports);
    return module.exports;
  }
  return load;
}

function hooks() {
  const slots = [];
  let index = 0;
  let pendingEffects = [];
  let hook;
  let dirty = false;
  let mounted = true;
  const equal = (a, b) =>
    a &&
    b &&
    a.length === b.length &&
    a.every((item, i) => Object.is(item, b[i]));
  const memo = (factory, deps) => {
    const slot = index++;
    if (!slots[slot] || !equal(slots[slot].deps, deps))
      slots[slot] = { value: factory(), deps };
    return slots[slot].value;
  };
  const react = {
    memo: (component) => component,
    useState(initial) {
      const slot = index++;
      if (!slots[slot])
        slots[slot] = {
          value: typeof initial === "function" ? initial() : initial,
        };
      return [
        slots[slot].value,
        (next) => {
          if (!mounted) return;
          const value =
            typeof next === "function" ? next(slots[slot].value) : next;
          if (!Object.is(value, slots[slot].value)) {
            slots[slot].value = value;
            dirty = true;
          }
        },
      ];
    },
    useRef(initial) {
      return memo(() => ({ current: initial }), []);
    },
    useMemo: memo,
    useCallback: (callback, deps) => memo(() => callback, deps),
    useEffect(effect, deps) {
      const slot = index++;
      const previous = slots[slot];
      if (!previous || !equal(previous.deps, deps)) {
        slots[slot] = { deps, cleanup: previous?.cleanup };
        pendingEffects.push(() => {
          slots[slot].cleanup?.();
          slots[slot].cleanup = effect();
        });
      }
    },
    createContext: (value) => ({ Provider: "Provider", value }),
    useContext: (context) => context.value,
  };
  const runner = {
    react,
    value: undefined,
    mount(next) {
      hook = next;
      return this.render();
    },
    render() {
      index = 0;
      dirty = false;
      this.value = hook();
      const effects = pendingEffects;
      pendingEffects = [];
      effects.forEach((effect) => effect());
      return this.value;
    },
    async settle() {
      for (let i = 0; i < 20; i++) {
        await new Promise(setImmediate);
        if (dirty) this.render();
      }
      return this.value;
    },
    unmount() {
      mounted = false;
      slots.forEach((slot) => slot?.cleanup?.());
    },
  };
  return runner;
}

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
module.exports = { loader, hooks, deferred, jsx };
