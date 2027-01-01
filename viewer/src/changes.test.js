import { test } from "node:test";
import assert from "node:assert/strict";
import { applyChanges } from "./changes.js";

test("a large group move updates existing positions and adds missing positions", () => {
  const characters = Array.from({ length: 10000 }, (_, id) => ({ id }));
  const data = {
    characters,
    positions: [{ id: 0, x: 0, y: 0 }],
    connections: [],
  };
  const changes = characters.map(({ id }) => ({
    position: { id, x: id + 10, y: 20 },
  }));
  applyChanges(data, changes);
  assert.equal(data.positions.length, 10000);
  assert.deepEqual(data.positions[0], { id: 0, x: 10, y: 20 });
  assert.deepEqual(data.positions.at(-1), { id: 9999, x: 10009, y: 20 });
});
