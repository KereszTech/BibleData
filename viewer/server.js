import express from "express";
import { applyChange } from "./src/changes.js";
import { readFile, writeFile, rename } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import vm from "node:vm";
const root = path.dirname(fileURLToPath(import.meta.url));
const directory =
  process.env.BIBLE_DATA_DIR || path.resolve(root, "../encyclopedia/genealogy");
const files = {
  characters: "characters.json",
  connections: "connections.json",
  positions: "positions.json",
};
const app = express();
app.use(express.json({ limit: "10mb" }));
app.use("/api", (req, res, next) => {
  if (
    req.headers.origin &&
    new URL(req.headers.origin).host !== req.headers.host
  )
    return res.status(403).json({ error: "Cross-origin writes are disabled" });
  next();
});
async function load() {
  const entries = await Promise.all(
    Object.entries(files).map(async ([key, file]) => [
      key,
      JSON.parse(await readFile(path.join(directory, file), "utf8")),
    ]),
  );
  return Object.fromEntries(entries);
}
const schema = vm.runInNewContext(
  `(${await readFile(path.join(directory, "schema.js"), "utf8")})`,
);
app.get("/api/data", async (req, res, next) => {
  try {
    res.json({ ...(await load()), schema });
  } catch (e) {
    next(e);
  }
});
let queue = Promise.resolve();
app.post("/api/change", (req, res, next) => {
  const task = queue.then(async () => {
    const data = await load();
    const before = Object.fromEntries(
      Object.keys(files).map((key) => [key, JSON.stringify(data[key])]),
    );
    const changes = req.body.changes ?? [req.body];
    if (!Array.isArray(changes) || !changes.length)
      throw new Error("No changes to save");
    for (const change of changes) applyChange(data, change);
    for (const [key, file] of Object.entries(files)) {
      if (JSON.stringify(data[key]) === before[key]) continue;
      const target = path.join(directory, file);
      await writeFile(
        target + ".tmp",
        JSON.stringify(data[key], null, 2) + "\n",
      );
      await rename(target + ".tmp", target);
    }
    return { ...data, schema };
  });
  queue = task.catch(() => {});
  task
    .then((data) => res.json(data))
    .catch((e) => res.status(400).json({ error: e.message }));
});
if (process.env.NODE_ENV === "production")
  app.use(express.static(path.join(root, "dist")));
else {
  const { createServer } = await import("vite");
  const vite = await createServer({
    root,
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
}
app.use((err, req, res, next) => res.status(500).json({ error: err.message }));
const server = app.listen(Number(process.env.PORT || 5173), "127.0.0.1", () =>
  console.log(`Bible Atlas: http://localhost:${server.address().port}`),
);
