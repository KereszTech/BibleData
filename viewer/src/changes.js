import { makeGraph } from "./graph.js";

export function applyChange(data, change, positionContext) {
  const { character, position, connection } = change;
  if (character) {
    if (
      !character.name?.default?.trim() ||
      !["male", "female"].includes(character.sex)
    )
      throw new Error("Name and sex are required");
    const nextId =
      Math.max(
        0,
        ...data.characters.map((c) => (typeof c.id === "number" ? c.id : 0)),
      ) + 1;
    if (character.id != null && character.id !== nextId)
      throw new Error("The archive changed. Reload before saving new people.");
    character.id = nextId;
    for (const key of ["father", "mother", "relationships", "connections"]) {
      const refs = Array.isArray(character[key])
        ? character[key]
        : character[key]
          ? [character[key]]
          : [];
      if (refs.some((ref) => !data.characters.some((c) => c.id === ref.id)))
        throw new Error("Unknown person reference");
    }
    data.characters.push(character);
    if (!position) throw new Error("A position is required");
    position.id = character.id;
  }
  if (position) {
    if (
      !Number.isFinite(position.x) ||
      !Number.isFinite(position.y) ||
      !(positionContext?.nodes ?? makeGraph(data).byId).has(position.id)
    )
      throw new Error("Invalid position");
    const existing = positionContext
      ? positionContext.positions.get(position.id)
      : data.positions.find((p) => p.id === position.id);
    if (existing) Object.assign(existing, position);
    else {
      data.positions.push(position);
      positionContext?.positions.set(position.id, position);
    }
  }
  if (connection) {
    const { from, to, type, sources = [] } = connection;
    const a = data.characters.find((c) => c.id === from),
      b = data.characters.find((c) => c.id === to);
    if (!a || !b || from === to || !Array.isArray(sources))
      throw new Error("Choose two different people");
    if (["father", "mother"].includes(type)) b[type] = { id: from, sources };
    else if (
      [
        "marriage",
        "concubine",
        "fornication",
        "adultery",
        "rape",
        "brother(?)",
      ].includes(type)
    ) {
      a.relationships ??= [];
      if (!a.relationships.some((r) => r.id === to && r.type === type))
        a.relationships.push({ id: to, type, sources });
    } else if (
      ["ally", "friend", "servant", "master", "killed"].includes(type)
    ) {
      a.connections ??= [];
      if (!a.connections.some((r) => r.id === to && r.type === type))
        a.connections.push({ id: to, type, sources });
    } else if (["allies", "friends"].includes(type))
      data.connections.push({ type, members: [from, to], source: sources });
    else throw new Error("Invalid relationship type");
  }

  return data;
}

// Group moves validate node IDs and index positions once for the entire batch.
export function applyChanges(data, changes) {
  const context = changes.every(
    (change) => change.position && !change.character && !change.connection,
  )
    ? {
        nodes: makeGraph(data).byId,
        positions: new Map(data.positions.map((p) => [p.id, p])),
      }
    : undefined;
  for (const change of changes) applyChange(data, change, context);
  return data;
}
