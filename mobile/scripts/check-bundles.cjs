// Local iOS/Android JavaScript bundling with no dotenv, credentials or network.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const app = path.resolve(__dirname, "..");
const tempRoot = path.resolve(os.tmpdir());
const directory = fs.mkdtempSync(
  path.join(tempRoot, "travide-mobile-bundles-"),
);
try {
  const guard = path.join(directory, "offline.cjs");
  fs.writeFileSync(
    guard,
    `
const fs=require('node:fs'),path=require('node:path');
function check(file){if((typeof file==='string'||file instanceof URL)&&path.basename(String(file)).toLowerCase().startsWith('.env'))throw new Error('Dotenv reads are forbidden.');}
for(const name of ['readFileSync','readFile','openSync','open','createReadStream']){const original=fs[name];fs[name]=function(file,...args){check(file);return original.call(this,file,...args);};}
for(const name of ['readFile','open']){const original=fs.promises[name];fs.promises[name]=function(file,...args){check(file);return original.call(this,file,...args);};}
const net=require('node:net'),connect=net.Socket.prototype.connect;
net.Socket.prototype.connect=function(...args){const arg=args[0];const host=typeof arg==='object'?arg.host:typeof args[1]==='string'?args[1]:undefined;if(host&&!['localhost','127.0.0.1','::1'].includes(host))throw new Error('External connections are forbidden.');return connect.apply(this,args);};
const dns=require('node:dns'),lookup=dns.lookup;dns.lookup=function(host,...args){if(!['localhost','127.0.0.1','::1'].includes(host))throw new Error('External DNS is forbidden.');return lookup.call(this,host,...args);};
`,
  );
  const env = {
    ...(process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {}),
    ...(process.env.WINDIR ? { WINDIR: process.env.WINDIR } : {}),
    PATH: [
      path.dirname(process.execPath),
      ...(process.env.SystemRoot
        ? [path.join(process.env.SystemRoot, "System32")]
        : []),
    ].join(path.delimiter),
    HOME: directory,
    USERPROFILE: directory,
    TEMP: directory,
    TMP: directory,
    APPDATA: path.join(directory, "appdata"),
    LOCALAPPDATA: path.join(directory, "localappdata"),
    CI: "1",
    EXPO_NO_DOTENV: "1",
    EXPO_NO_TELEMETRY: "1",
    EXPO_OFFLINE: "1",
    __UNSAFE_EXPO_HOME_DIRECTORY: path.join(directory, "expo-home"),
    NODE_OPTIONS: `--require "${guard.replaceAll("\\", "/")}"`,
    EXPO_PUBLIC_API_URL: "http://127.0.0.1:8000/api/v1",
  };
  const result = spawnSync(
    process.execPath,
    [
      path.join(app, "node_modules/expo/bin/cli"),
      "export",
      "--platform",
      "ios",
      "--platform",
      "android",
      "--no-bytecode",
      "--max-workers",
      "2",
      "--output-dir",
      path.join(directory, "bundles"),
    ],
    {
      cwd: app,
      env,
      encoding: "utf8",
      timeout: 180_000,
      maxBuffer: 5_000_000,
      windowsHide: true,
    },
  );
  console.log(
    ((result.stdout || "") + (result.stderr || ""))
      .split(/\r?\n/)
      .slice(-45)
      .join("\n"),
  );
  if (result.error)
    console.error("Bundle process could not complete:", result.error.code);
  console.log(
    "Native JavaScript bundle check:",
    result.status === 0 ? "PASS" : "FAIL",
  );
  process.exitCode = result.status === 0 ? 0 : 1;
} finally {
  // Verify the absolute recursive-delete target is exactly our own temp child.
  const resolved = path.resolve(directory);
  if (
    path.dirname(resolved) !== tempRoot ||
    !path.basename(resolved).startsWith("travide-mobile-bundles-")
  )
    throw new Error("Unsafe temporary cleanup target.");
  fs.rmSync(resolved, { recursive: true, force: true });
}
