import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
const port = "3217";
const base = "http://127.0.0.1:" + port;
const env = {
  ...process.env,
  JWT_SECRET: randomBytes(48).toString("hex"),
  NEXT_PUBLIC_APP_URL: base,
  TEST_URL: base,
};
if (env.TEST_DATABASE_URL) env.DATABASE_URL = env.TEST_DATABASE_URL;
if (!env.DATABASE_URL) throw Error("Set a seeded database");
if (await fetch(base).catch(() => null)) throw Error("Port already in use");
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port],
  { env, stdio: "inherit" },
);
try {
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 500));
    if (await fetch(base).catch(() => null)) break;
  }
  const tests = spawn(
    process.execPath,
    ["node_modules/vitest/vitest.mjs", "run"],
    { env, stdio: "inherit" },
  );
  process.exitCode = await new Promise((r) =>
    tests.on("exit", (code) => r(code ?? 1)),
  );
} finally {
  server.kill();
}
