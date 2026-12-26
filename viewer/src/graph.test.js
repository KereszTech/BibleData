import { test } from "node:test";
import assert from "node:assert/strict";
import { makeGraph } from "./graph.js";
test("parent, symmetric marriage, directed personal, group links and missing references", () => {
  const graph = makeGraph({
    characters: [
      {
        id: 1,
        name: { default: "A" },
        relationships: [{ id: 2, type: "marriage" }],
        connections: [{ id: 2, type: "servant" }],
      },
      {
        id: 2,
        name: { default: "B" },
        father: { id: 1 },
        mother: { id: 999 },
        relationships: [{ id: 1, type: "marriage" }],
      },
    ],
    positions: [
      { id: 1, x: 10, y: 20 },
      { id: "1-2", x: 0, y: 0 },
    ],
    connections: [{ type: "allies", members: [1, 2, 999] }],
  });
  assert.equal(graph.nodes.length, 3);
  assert.equal(graph.byId.get(1).x, 10);
  assert.ok(Number.isFinite(graph.byId.get(2).x));
  assert.equal(graph.edges.length, 5);
  assert.equal(graph.edges.find((e) => e.type === "father").from.id, 1);
});
test("constructs 10,000 positioned people without layout or lost nodes", () => {
  const characters = Array.from({ length: 10000 }, (_, id) => ({
    id,
    name: { default: `Person ${id}` },
    ...(id ? { father: { id: id - 1 } } : {}),
  }));
  const positions = characters.map(({ id }) => ({
    id,
    x: (id % 100) * 100,
    y: Math.floor(id / 100) * 100,
  }));
  const start = performance.now(),
    graph = makeGraph({ characters, positions, connections: [] });
  assert.equal(graph.nodes.length, 10000);
  assert.equal(graph.edges.length, 9999);
  assert.equal(graph.byId.get(9999).y, 9900);
  console.log(
    `10,000-person graph prepared in ${(performance.now() - start).toFixed(1)} ms`,
  );
});

test("siblings share a positioned parent junction and have no direct parent edges", () => {
  const graph = makeGraph({
    characters: [
      {
        id: 1,
        name: { default: "Father" },
        sex: "male",
        relationships: [{ id: 2, type: "marriage" }],
      },
      {
        id: 2,
        name: { default: "Mother" },
        sex: "female",
        relationships: [{ id: 1, type: "marriage" }],
      },
      {
        id: 3,
        name: { default: "Child" },
        father: { id: 1 },
        mother: { id: 2 },
      },
      {
        id: 4,
        name: { default: "Sibling" },
        father: { id: 1 },
        mother: { id: 2 },
      },
    ],
    positions: [
      { id: 1, x: 0, y: 0 },
      { id: 2, x: 100, y: 0 },
      { id: "1-2", x: 60, y: 10 },
    ],
    connections: [],
  });
  const junctions = graph.nodes.filter((n) => n.kind === "junction");
  assert.equal(junctions.length, 1);
  assert.equal(junctions[0].x, 60);
  assert.equal(junctions[0].y, 10);
  assert.equal(graph.edges.filter((e) => e.to.id === "1-2").length, 2);
  assert.deepEqual(
    graph.edges
      .filter((e) => e.type === "child")
      .map((e) => [e.from.id, e.to.id]),
    [
      ["1-2", 3],
      ["1-2", 4],
    ],
  );
  assert.ok(!graph.edges.some((e) => ["father", "mother"].includes(e.type)));
  assert.equal(
    graph.personEdges.filter((e) => ["father", "mother"].includes(e.type))
      .length,
    4,
  );
});
test("unrecorded couples get midpoint junctions; different partners stay separate", () => {
  const graph = makeGraph({
    characters: [
      { id: 1 },
      { id: 2 },
      { id: 3 },
      { id: 4, father: { id: 1 }, mother: { id: 2 } },
      { id: 5, father: { id: 1 }, mother: { id: 3 } },
    ],
    positions: [
      { id: 1, x: 0, y: 0 },
      { id: 2, x: 100, y: 20 },
      { id: 3, x: -100, y: 40 },
    ],
    connections: [],
  });
  assert.equal(graph.nodes.filter((n) => n.kind === "junction").length, 2);
  assert.equal(graph.byId.get("1-2").x, 50);
  assert.equal(graph.byId.get("1-2").y, 10);
  assert.equal(graph.byId.get("1-3").x, -50);
  assert.equal(graph.byId.get("1-3").y, 20);
});

test("relationship icons survive parent-pair registration and reciprocal records", () => {
  for (const [type, icon] of Object.entries({
    marriage: "💍",
    concubine: "🛏",
    fornication: "🔥",
    adultery: "💔",
    rape: "💥",
  })) {
    const graph = makeGraph({
      characters: [
        { id: 1, sex: "male", relationships: [{ id: 2, type }] },
        { id: 2, sex: "female", relationships: [{ id: 1, type }] },
        { id: 3, father: { id: 1 }, mother: { id: 2 } },
      ],
      positions: [],
      connections: [],
    });
    assert.equal(graph.byId.get("1-2").icon, icon);
    assert.deepEqual(graph.byId.get("1-2").relationshipTypes, [type]);
  }
});
