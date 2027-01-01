# Bible Atlas viewer

Use Node.js 22.12 or newer.

```sh
cd viewer
npm install
npm run dev
```

Open http://localhost:5173. For a production build, run `npm run build`, then `npm start`. The local Node server is required for saving; static hosting alone cannot write repository files.

Drag the background to pan, scroll or pinch to zoom, and use the fit button to see everyone. Search by Hungarian name, English name, or ID. Select a person to see their relationships and complete source record.

Enable **Edit archive** to add people, drag their positions, or connect people. In edit mode, Ctrl-click (or Command-click) toggles individual nodes. Shift-drag selects the nodes inside a rectangle, replacing the selection; Ctrl+Shift-drag adds to the selection. Drag a selected node to move the selection together. Escape clears the selection. People and relationship junctions can both be selected. The creation form is generated from `schema.js`, including nested fields and repeatable entries. Searchable parent and relationship selectors resolve IDs automatically. **Select two people on map** creates a directed link from the first selection to the second; for parent links, select parent then child. **Add to map** / **Add relationship** stages a completed form; moving a person or junction also stays in memory. Click **Save** and confirm to write all pending changes to JSON. Canceling keeps the pending edits; failed saves can be retried. Leaving with unsaved edits prompts a browser warning. Only changed JSON files are written. Save failures appear in the map.

The server updates `encyclopedia/genealogy/characters.json`, `connections.json`, and `positions.json`. Positions were seeded from `positions.js`, which is preserved for the legacy viewer. Person-level links are stored on characters; group allies/friends links are stored in connections. Missing positions receive a deterministic fallback location. Couple junctions reuse the legacy father-mother position keys. Children with two known parents share a junction; single known parents connect directly. Couples without saved positions start at the midpoint between their parents. Junctions show the legacy relationship icons: 💍 marriage, 🛏 concubine, 🔥 fornication, 💔 adultery, and 💥 rape. Parent pairs without a recorded relationship type use a neutral marker. Junctions can be dragged and their positions are staged like person positions.

Canvas rendering uses stored coordinates without a force simulation. Rendering is scheduled with animation frames, culls offscreen nodes and edges, and suppresses labels at low zoom. React does not create DOM elements per graph node. This targets thousands of people; load time still depends on device and file size.

Writes are serialized and each file is replaced atomically. This is a local, single-server editor; file replacement across all three files is not a database transaction, and simultaneous manual file edits are not coordinated. The server binds to loopback and rejects cross-origin API requests.

`npm test` checks graph construction, relationship semantics, and a 10,000-person graph. Set `BIBLE_DATA_DIR` to use a separate data directory and `PORT` to change the server port.
