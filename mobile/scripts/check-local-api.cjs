// Opt-in mobile API smoke check. Creates only labelled, unverified test accounts.
// No dotenv, existing credentials, provider requests, or shared records are used.
const http = require("node:http");
const { randomBytes, randomUUID } = require("node:crypto");

const base = new URL(process.argv[2] || "http://127.0.0.1:8000");
if (
  base.protocol !== "http:" ||
  !["127.0.0.1", "localhost", "[::1]"].includes(base.hostname) ||
  base.username ||
  base.password ||
  base.pathname !== "/"
) {
  throw new Error(
    "Use a plain loopback backend origin without credentials or a path.",
  );
}
const results = [];
function record(name, passed, status) {
  results.push({ name, passed, ...(status === undefined ? {} : { status }) });
}
async function api(path, { method = "GET", body, token } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const request = http.request(
      new URL(path, base),
      {
        method,
        headers: {
          Accept: "application/json",
          ...(payload
            ? {
                "Content-Type": "application/json",
                "Content-Length": Buffer.byteLength(payload),
              }
            : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
      (response) => {
        let raw = "";
        response.setEncoding("utf8");
        response.on("data", (chunk) => {
          if (raw.length < 1_000_000) raw += chunk;
        });
        response.on("end", () => {
          let data;
          try {
            data = raw ? JSON.parse(raw) : undefined;
          } catch {
            /* Report status, never print server bodies. */
          }
          resolve({ status: response.statusCode, data });
        });
      },
    );
    request.setTimeout(15_000, () =>
      request.destroy(new Error("Local request timed out.")),
    );
    request.on("error", reject);
    request.end(payload);
  });
}

async function main() {
  const health = await api("/health");
  record(
    "Backend health",
    health.status === 200 && health.data?.status === "ok",
    health.status,
  );
  if (health.status !== 200) return;
  const home = await api("/api/v1/content/home");
  record(
    "Home theme and sponsor payload",
    home.status === 200 &&
      Array.isArray(home.data?.ads) &&
      (home.data.appearance === null ||
        ["none", "snow", "leaves"].includes(home.data.appearance?.effect)),
    home.status,
  );
  const plan = await api("/api/v1/billing/plan");
  record(
    "Published subscription offer",
    plan.status === 200 &&
      plan.data?.currency === "ETB" &&
      Number.isInteger(plan.data?.default_minor) &&
      plan.data.default_minor > 0,
    plan.status,
  );
  const suffix = randomUUID();
  const email = `mobile-qa-${suffix}@travide.invalid`;
  const password = randomBytes(24).toString("base64url");
  const replacement = randomBytes(24).toString("base64url");
  let token;
  let accountId;
  try {
    const signup = await api("/api/v1/accounts", {
      method: "POST",
      body: {
        display_name: `[TEST] Mobile QA ${suffix.slice(0, 8)}`,
        email,
        phone: "+12025550199",
        password,
        locale: "en",
      },
    });
    record(
      "Create labelled test account",
      signup.status === 201 && Boolean(signup.data?.access_token),
      signup.status,
    );
    if (signup.status !== 201 || !signup.data?.access_token) return;
    token = signup.data.access_token;
    accountId = signup.data.account.id;
    const access = await api("/api/v1/billing/access", { token });
    record(
      "Unverified account cannot search",
      access.status === 200 &&
        access.data?.state === "verification_required" &&
        access.data?.search_allowed === false,
      access.status,
    );
    const profile = await api("/api/v1/accounts/me", { token });
    record(
      "Read own profile",
      profile.status === 200 && profile.data?.id === accountId,
      profile.status,
    );
    record("Trial begins at signup", Boolean(profile.data?.trial_started_at));
    const preferences = await api("/api/v1/notifications/preferences", {
      token,
      method: "PUT",
      body: {
        routes: false,
        announcements: false,
        account: true,
        email_routes: false,
        email_announcements: false,
        email_account: false,
      },
    });
    record(
      "Save own notification preferences",
      preferences.status === 200 && preferences.data?.routes === false,
      preferences.status,
    );
    const savedPreferences = await api("/api/v1/notifications/preferences", {
      token,
    });
    record(
      "Notification preferences persist",
      savedPreferences.status === 200 &&
        savedPreferences.data?.email_routes === false,
      savedPreferences.status,
    );
    for (const locale of ["am", "om", "en"]) {
      const updated = await api("/api/v1/accounts/me", {
        token,
        method: "PATCH",
        body: {
          display_name: `[TEST] Mobile QA ${suffix.slice(0, 8)}`,
          locale,
        },
      });
      record(
        `Save ${locale} locale`,
        updated.status === 200 && updated.data?.locale === locale,
        updated.status,
      );
    }
    for (const [name, path, valid] of [
      [
        "Own session list",
        "/accounts/me/sessions",
        (data) => Array.isArray(data?.items),
      ],
      [
        "Linked sign-in methods",
        "/accounts/me/identities",
        (data) => Array.isArray(data?.items),
      ],
      [
        "Own notification inbox",
        "/notifications",
        (data) => Array.isArray(data?.items) && data.items.length === 0,
      ],
      [
        "Notification preferences",
        "/notifications/preferences",
        (data) => typeof data?.routes === "boolean",
      ],
    ]) {
      const response = await api("/api/v1" + path, { token });
      record(
        name,
        response.status === 200 && valid(response.data),
        response.status,
      );
    }
    const denied = await api("/api/v1/routes", { token });
    record(
      "Transport access gate enforced",
      denied.status === 403,
      denied.status,
    );
    const logout = await api("/api/v1/auth/logout", { method: "POST", token });
    record("Logout", logout.status === 204, logout.status);
    const revoked = await api("/api/v1/auth/me", { token });
    record(
      "Logged-out token is revoked",
      revoked.status === 401,
      revoked.status,
    );
    token = undefined;
    const login = await api("/api/v1/auth/login", {
      method: "POST",
      body: { email, password },
    });
    record(
      "Sign in again",
      login.status === 200 && Boolean(login.data?.access_token),
      login.status,
    );
    token = login.data?.access_token;
    if (!token) return;
    const changed = await api("/api/v1/accounts/me/password", {
      token,
      method: "POST",
      body: { current_password: password, password: replacement },
    });
    record("Change password", changed.status === 204, changed.status);
    const oldSession = await api("/api/v1/auth/me", { token });
    record(
      "Password change revokes old sessions",
      oldSession.status === 401,
      oldSession.status,
    );
    const nextLogin = await api("/api/v1/auth/login", {
      method: "POST",
      body: {
        email,
        password: changed.status === 204 ? replacement : password,
      },
    });
    token = nextLogin.data?.access_token;
    record(
      "Sign in with changed password",
      nextLogin.status === 200 && Boolean(token),
      nextLogin.status,
    );
  } finally {
    if (token && accountId) {
      const own = await api("/api/v1/accounts/me", { token });
      if (
        own.data?.id === accountId &&
        own.data?.email === email &&
        own.data?.display_name?.startsWith("[TEST] Mobile QA")
      ) {
        const deleted = await api("/api/v1/accounts/me", {
          method: "DELETE",
          token,
        });
        record(
          "Remove owned test account",
          deleted.status === 204,
          deleted.status,
        );
        const revoked = await api("/api/v1/auth/me", { token });
        record(
          "Deleted account cannot authenticate",
          revoked.status === 401,
          revoked.status,
        );
      } else record("Remove owned test account", false);
    }
  }
}

main()
  .catch(() => {
    record("Local API check completed without connection errors", false);
  })
  .finally(() => {
    console.log(
      JSON.stringify(
        {
          checks: results,
          passed: results.filter((row) => row.passed).length,
          failed: results.filter((row) => !row.passed).length,
        },
        null,
        2,
      ),
    );
    process.exitCode = results.some((row) => !row.passed) ? 1 : 0;
  });
