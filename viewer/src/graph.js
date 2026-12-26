export const relationshipIcons = {
  marriage: "💍",
  concubine: "🛏",
  fornication: "🔥",
  adultery: "💔",
  rape: "💥",
};

const unionTypes = new Set([
  "marriage",
  "concubine",
  "fornication",
  "adultery",
  "rape",
]);

export function makeGraph(data) {
  const positions = new Map(data.positions.map((p) => [p.id, p]));
  const people = data.characters.map((c, i) => ({
    ...c,
    ...(positions.get(c.id) || {
      x: 2800 + (i % 20) * 140,
      y: Math.floor(i / 20) * 110,
    }),
  }));
  const nodes = [...people];
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges = [],
    personEdges = [],
    seen = new Set(),
    unions = new Map();
  function add(from, to, type, target = edges) {
    if (!byId.has(from) || !byId.has(to)) return;
    const key = JSON.stringify([
      target === edges ? "visual" : "person",
      type,
      ...(["marriage", "allies", "friends"].includes(type)
        ? [String(from), String(to)].sort()
        : [from, to]),
    ]);
    if (seen.has(key)) return;
    seen.add(key);
    target.push({ from: byId.get(from), to: byId.get(to), type });
  }
  function union(first, second, type = "parents") {
    const a = byId.get(first),
      b = byId.get(second);
    if (!a || !b || a === b) return null;
    const pair = JSON.stringify([String(first), String(second)].sort());
    if (unions.has(pair)) {
      const existing = unions.get(pair);
      if (
        relationshipIcons[type] &&
        !existing.relationshipTypes.includes(type)
      ) {
        existing.relationshipTypes.push(type);
        existing.icon = existing.relationshipTypes
          .map((t) => relationshipIcons[t])
          .join(" ");
      }
      return existing;
    }
    // Use the legacy father-mother key so existing couple coordinates still apply.
    const id = `${first}-${second}`;
    const saved = positions.get(id) || positions.get(`${second}-${first}`);
    const junction = {
      id,
      kind: "junction",
      relationshipTypes: relationshipIcons[type] ? [type] : [],
      icon: relationshipIcons[type] || "",
      parents: [a, b],
      automatic: !saved,
      x: saved?.x ?? (a.x + b.x) / 2,
      y: saved?.y ?? (a.y + b.y) / 2,
    };
    nodes.push(junction);
    byId.set(id, junction);
    unions.set(pair, junction);
    add(first, id, type);
    add(second, id, type);
    return junction;
  }
  // Register parent pairs first, including those without a recorded marriage.
  for (const n of people) {
    if (n.father && n.mother) union(n.father.id, n.mother.id);
  }
  for (const n of people) {
    for (const r of n.relationships || []) {
      add(n.id, r.id, r.type, personEdges);
      if (unionTypes.has(r.type)) {
        const first = n.sex === "female" ? r.id : n.id;
        union(first, first === n.id ? r.id : n.id, r.type);
      } else add(n.id, r.id, r.type);
    }
    for (const r of n.connections || []) {
      add(n.id, r.id, r.type);
      add(n.id, r.id, r.type, personEdges);
    }
    const junction =
      n.father && n.mother ? union(n.father.id, n.mother.id) : null;
    if (junction) add(junction.id, n.id, "child");
    for (const key of ["father", "mother"])
      if (n[key]) {
        add(n[key].id, n.id, key, personEdges);
        if (!junction) add(n[key].id, n.id, key);
      }
  }
  for (const c of data.connections)
    for (let i = 1; i < c.members.length; i++) {
      add(c.members[0], c.members[i], c.type);
      add(c.members[0], c.members[i], c.type, personEdges);
    }
  return { nodes, edges, byId, personEdges };
}
