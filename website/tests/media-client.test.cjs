// Offline transport regressions for sponsor uploads. Fetch is always injected.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("../node_modules/typescript");

function client(fetch) {
  const code = ts.transpileModule(
    fs.readFileSync(path.join(__dirname, "../src/api/client.ts"), "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  const module = { exports: {} };
  vm.runInNewContext(code, { module, exports: module.exports, Headers, fetch });
  return module.exports;
}

test("plain-text server failures become API errors instead of JSON parsing errors", async () => {
  const api = client(
    async () => new Response("Internal Server Error", { status: 500 }),
  );
  await assert.rejects(
    api.request("/api/staff/admin/sponsor-photos"),
    (error) => error instanceof api.ApiError && error.status === 500,
  );
});

test("an explicit image content type survives HTTP transport", async () => {
  let init;
  const api = client(async (_, options) => {
    init = options;
    return Response.json({ id: "offline-photo" });
  });
  const bytes = new Uint8Array([1, 2, 3]);
  await api.request("/api/staff/admin/sponsor-photos", {
    method: "POST",
    body: bytes,
    headers: { "Content-Type": "image/png" },
  });
  assert.equal(init.headers.get("Content-Type"), "image/png");
  assert.equal(init.body, bytes);
});

test("safe structured storage errors reach the sponsor form", async () => {
  const api = client(async () =>
    Response.json({ detail: "R2 denied image access." }, { status: 503 }),
  );
  await assert.rejects(
    api.request("/api/staff/admin/sponsor-photos"),
    (error) => error.message === "R2 denied image access.",
  );
});
