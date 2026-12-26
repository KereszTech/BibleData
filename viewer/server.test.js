import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, copyFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
const root = path.dirname(fileURLToPath(import.meta.url));
test("API persists creation, position and both kinds of links, rejects bad references", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "bible-viewer-"));
  await Promise.all(
    ["characters.json", "connections.json", "positions.json", "schema.js"].map(
      (file) =>
        copyFile(
          path.join(root, "../encyclopedia/genealogy", file),
          path.join(dir, file),
        ),
    ),
  );
  const child = spawn(process.execPath, ["server.js"], {
    cwd: root,
    env: {
      ...process.env,
      NODE_ENV: "production",
      BIBLE_DATA_DIR: dir,
      PORT: "0",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  try {
    const url = await new Promise((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(Error("Server startup timed out")),
        10000,
      );
      child.stdout.on("data", (chunk) => {
        const match = String(chunk).match(/http:\/\/localhost:\d+/);
        if (match) {
          clearTimeout(timeout);
          resolve(match[0]);
        }
      });
      child.once("error", reject);
      child.stderr.on("data", (chunk) => console.error(String(chunk)));
    });
    const initial = await (await fetch(url + "/api/data")).json();
    const post = async (change) => {
      const response = await fetch(url + "/api/change", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(change),
      });
      return { status: response.status, data: await response.json() };
    };
    const created = await post({
      character: {
        name: { default: "Test person" },
        sex: "female",
        father: { id: 1 },
      },
      position: { x: 123, y: 456 },
    });
    assert.equal(created.status, 200);
    const id = created.data.characters.at(-1).id;
    assert.equal(created.data.characters.length, initial.characters.length + 1);
    await post({ position: { id, x: 789, y: 456 } });
    assert.equal(
      (await post({ connection: { from: 2, to: id, type: "friend" } })).status,
      200,
    );
    assert.equal(
      (await post({ connection: { from: 1, to: id, type: "allies" } })).status,
      200,
    );
    assert.equal(
      (await post({ position: { id: "1-2", x: 42, y: 24 } })).status,
      200,
    );
    const saved = JSON.parse(
      await readFile(path.join(dir, "characters.json"), "utf8"),
    );
    assert.equal(saved.at(-1).father.id, 1);
    assert.ok(
      saved.find((c) => c.id === 2).connections.some((c) => c.id === id),
    );
    assert.equal(
      JSON.parse(await readFile(path.join(dir, "positions.json"), "utf8")).find(
        (p) => p.id === id,
      ).x,
      789,
    );
    assert.equal(
      JSON.parse(await readFile(path.join(dir, "connections.json"), "utf8")).at(
        -1,
      ).members[1],
      id,
    );
    assert.equal(
      (await post({ connection: { from: 1, to: 9999999, type: "father" } }))
        .status,
      400,
    );
    const beforeBatch = await Promise.all(
      ["characters.json", "connections.json", "positions.json"].map((file) =>
        readFile(path.join(dir, file), "utf8"),
      ),
    );
    const badBatch = await post({
      changes: [
        { position: { id: 1, x: 999, y: 999 } },
        { connection: { from: 1, to: 999999, type: "friend" } },
      ],
    });
    assert.equal(badBatch.status, 400);
    assert.deepEqual(
      await Promise.all(
        ["characters.json", "connections.json", "positions.json"].map((file) =>
          readFile(path.join(dir, file), "utf8"),
        ),
      ),
      beforeBatch,
    );
    assert.equal(
      (
        await post({
          changes: [
            { position: { id: 1, x: 1000, y: 1000 } },
            { connection: { from: 1, to: id, type: "friends" } },
          ],
        })
      ).status,
      200,
    );
    assert.equal(
      await readFile(path.join(dir, "characters.json"), "utf8"),
      beforeBatch[0],
    );
    assert.equal(
      JSON.parse(await readFile(path.join(dir, "positions.json"), "utf8")).find(
        (p) => p.id === 1,
      ).x,
      1000,
    );
    const blocked = await fetch(url + "/api/change", {
      method: "POST",
      headers: {
        Origin: "https://example.com",
        "Content-Type": "application/json",
      },
      body: "{}",
    });
    assert.equal(blocked.status, 403);
  } finally {
    child.kill();
    await new Promise((resolve) => child.once("exit", resolve));
    await rm(dir, { recursive: true, force: true });
  }
});
