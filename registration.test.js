import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("Registration validation, persistence and per-event duplicate checks", async (t) => {
  const folder = await mkdtemp(join(tmpdir(), "ecell-test-"));
  let server;
  async function start() {
    server = spawn(process.execPath, ["server.js"], {
      env: { ...process.env, PORT: "0", DB_FILE: join(folder, "test.sqlite") },
    });
    const [line] = await once(server.stdout, "data");
    return "http://127.0.0.1:" + String(line).trim().split(" ").pop();
  }
  async function stop() {
    if (server && server.exitCode === null && !server.signalCode) {
      const done = once(server, "exit");
      server.kill();
      await done;
    }
  }
  t.after(async () => {
    await stop();
    await rm(folder, { recursive: true, force: true });
  });
  let url = await start();
  const submit = async (overrides = {}) =>
    (
      await fetch(url + "/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Example Student",
          email: "test@example.com",
          roll: "A123",
          event: "boardroom",
          ...overrides,
        }),
      })
    ).status;
  assert.equal(await submit({ email: "bad" }), 400);
  assert.equal(await submit({ event: "missing" }), 400);
  assert.equal(await submit(), 201);
  await stop();
  url = await start();
  assert.equal(await submit({ roll: "B456", email: "TEST@example.com" }), 409);
  assert.equal(await submit({ roll: "a123", email: "other@example.com" }), 409);
  assert.equal(await submit({ event: "vibe" }), 201);
  assert.equal((await fetch(url + "/registrations.sqlite")).status, 404);
});
