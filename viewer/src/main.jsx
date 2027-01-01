import React, { useState, useEffect, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import Map from "./Map";
import { Fields, PersonSelect } from "./Fields";
import { makeGraph } from "./graph";
import { applyChanges } from "./changes";
import "./style.css";
function App() {
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [searchOpen, setSearchOpen] = useState(false),
    [editing, setEditing] = useState(false),
    [selected, setSelected] = useState(null),
    [query, setQuery] = useState(""),
    [focus, setFocus] = useState({}),
    [panel, setPanel] = useState(""),
    [draft, setDraft] = useState({ sex: "male", name: {} }),
    [link, setLink] = useState({ type: "father" }),
    [picking, setPicking] = useState(false),
    [busy, setBusy] = useState(false),
    [changes, setChanges] = useState([]);
  const view = useRef({});
  useEffect(() => {
    if (!changes.length) return;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changes.length]);
  useEffect(() => {
    fetch("/api/data")
      .then((r) => {
        if (!r.ok) throw Error("Could not load archive");
        return r.json();
      })
      .then((d) => {
        setData(d);
      })
      .catch((e) => setError(e.message));
  }, []);
  const graph = useMemo(() => (data ? makeGraph(data) : null), [data]);
  function stage(change) {
    if (busy) return false;
    try {
      const next = structuredClone(data);
      const staged = structuredClone(Array.isArray(change) ? change : [change]);
      applyChanges(next, staged);
      setData(next);
      setChanges([...changes, ...staged]);
      setError("");
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  }
  async function save() {
    if (
      busy ||
      !changes.length ||
      !window.confirm("Save all pending map changes to the archive JSON files?")
    )
      return;
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/change", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ changes }),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      setData(d);
      setChanges([]);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function choose(n) {
    if (n.kind === "junction") return;
    setSelected(n.id);
    if (picking) {
      setLink((l) =>
        l.from == null ? { ...l, from: n.id } : { ...l, to: n.id },
      );
      if (link.from != null) setPicking(false);
    }
  }
  const person = data?.characters.find((p) => p.id === selected);
  const results =
    data?.characters
      .filter((p) =>
        `${p.name.default} ${p.name.defaultEN || ""} ${p.id}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      )
      .slice(0, 25) || [];
  return (
    <div className="app">
      <div className="map-controls">
        <div className={`search ${searchOpen ? "expanded" : ""}`}>
          {searchOpen && (
            <input
              autoFocus
              id="archive-search"
              aria-label="Search the archive"
              placeholder="Search a person or ID…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setSearchOpen(false);
                  setQuery("");
                }
              }}
            />
          )}
          <button
            className="icon-button"
            aria-label="Search"
            title="Search"
            aria-expanded={searchOpen}
            aria-controls="archive-search"
            onClick={() => {
              setSearchOpen(!searchOpen);
              setQuery("");
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m16 16 4 4" />
            </svg>
          </button>
          {searchOpen && query && (
            <div className="results">
              {results.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    setSelected(p.id);
                    setFocus({ id: p.id });
                    setQuery("");
                    setSearchOpen(false);
                  }}
                >
                  {p.name.default}
                  <small>
                    #{p.id} · {p.name.defaultEN}
                  </small>
                </button>
              ))}
              {!results.length && <p>No people found</p>}
            </div>
          )}
        </div>
        <button
          className={`icon-button ${editing ? "active" : ""}`}
          disabled={busy}
          aria-label="Edit archive"
          title="Edit archive"
          aria-pressed={editing}
          onClick={() => {
            setEditing(!editing);
            setPanel("");
            setPicking(false);
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m15 5 4 4M4 20l5-1L20 8a2.8 2.8 0 0 0-4-4L5 15z" />
          </svg>
        </button>
        {(editing || changes.length > 0) && (
          <button
            className="primary save-button"
            disabled={busy || !changes.length}
            onClick={save}
          >
            {busy ? "Saving…" : `Save${changes.length ? " •" : ""}`}
          </button>
        )}
      </div>
      <main>
        {graph && (
          <Map
            graph={graph}
            selected={selected}
            onSelect={choose}
            editing={editing && !picking && !busy}
            onMove={(positions) =>
              stage(positions.map((position) => ({ position })))
            }
            focus={focus}
            viewRef={view}
          />
        )}
        {editing && (
          <div className="edit-tools">
            <button
              className="primary"
              onClick={() => {
                setPanel("create");
                setPicking(false);
              }}
            >
              + Add person
            </button>
            <button
              onClick={() => {
                setPanel("connect");
                setPicking(false);
              }}
            >
              ↗ Connect people
            </button>
          </div>
        )}
        {picking && (
          <div className="hint">
            {link.from == null
              ? "Select the first person on the map"
              : "Select the second person on the map"}
            <button onClick={() => setPicking(false)}>Cancel</button>
          </div>
        )}
        {(panel || person) && (
          <aside>
            <button
              className="close"
              aria-label="Close panel"
              onClick={() => {
                setPanel("");
                setSelected(null);
                setPicking(false);
              }}
            >
              ×
            </button>
            {panel === "create" ? (
              <>
                <div className="eyebrow">GROW THE ARCHIVE</div>
                <h2>Add a person</h2>
                <p>
                  Placed at the center of your current view. Drag to refine the
                  position.
                </p>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const v = view.current;
                    if (
                      stage({
                        character: draft,
                        position: {
                          x: (v.width / 2 - v.x) / v.k,
                          y: (v.height / 2 - v.y) / v.k,
                        },
                      })
                    ) {
                      setDraft({ sex: "male", name: {} });
                      setPanel("");
                    }
                  }}
                >
                  <Fields
                    schema={data.schema}
                    value={draft}
                    onChange={setDraft}
                    people={data.characters}
                  />
                  <button className="primary" disabled={busy}>
                    Add to map
                  </button>
                </form>
              </>
            ) : panel === "connect" ? (
              <>
                <div className="eyebrow">ADD A RELATIONSHIP</div>
                <h2>Connect people</h2>
                <p>
                  For parent links, the first person is the parent and the
                  second is the child. Other links point from the first to the
                  second.
                </p>
                <PersonSelect
                  label="First person"
                  value={link.from}
                  people={data.characters}
                  onChange={(from) => setLink({ ...link, from })}
                />
                <PersonSelect
                  label="Second person"
                  value={link.to}
                  people={data.characters}
                  onChange={(to) => setLink({ ...link, to })}
                />
                <label>
                  Relationship
                  <select
                    value={link.type}
                    onChange={(e) => setLink({ ...link, type: e.target.value })}
                  >
                    {[
                      "father",
                      "mother",
                      "marriage",
                      "concubine",
                      "fornication",
                      "adultery",
                      "rape",
                      "brother(?)",
                      "ally",
                      "friend",
                      "servant",
                      "master",
                      "killed",
                      "allies",
                      "friends",
                    ].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Scripture sources (one per line)
                  <textarea
                    value={link.sourceText || ""}
                    onChange={(e) =>
                      setLink({ ...link, sourceText: e.target.value })
                    }
                  />
                </label>
                <button
                  onClick={() => {
                    setLink({ ...link, from: undefined, to: undefined });
                    setPicking(true);
                  }}
                >
                  Select two people on map
                </button>
                <button
                  className="primary"
                  disabled={busy || link.from == null || link.to == null}
                  onClick={async () => {
                    if (
                      stage({
                        connection: {
                          ...link,
                          sources: (link.sourceText || "")
                            .split("\n")
                            .filter(Boolean),
                        },
                      })
                    ) {
                      setPanel("");
                      setPicking(false);
                      setLink({ type: "father" });
                    }
                  }}
                >
                  Add relationship
                </button>
              </>
            ) : (
              person && (
                <>
                  <div className="eyebrow">PERSON #{person.id}</div>
                  <h2>{person.name.default}</h2>
                  <p>
                    {person.name.defaultEN} · {person.sex}
                  </p>
                  <button onClick={() => setFocus({ id: person.id })}>
                    Locate on map
                  </button>
                  {graph.personEdges
                    .filter(
                      (e) => e.from.id === person.id || e.to.id === person.id,
                    )
                    .map((e, i) => {
                      const other = e.from.id === person.id ? e.to : e.from;
                      return (
                        <button
                          className="relative"
                          key={i}
                          onClick={() => {
                            setSelected(other.id);
                            setFocus({ id: other.id });
                          }}
                        >
                          <span>{e.type}</span>
                          {other.name.default} →
                        </button>
                      );
                    })}
                  <details>
                    <summary>Full record & scripture references</summary>
                    <pre>{JSON.stringify(person, null, 2)}</pre>
                  </details>
                </>
              )
            )}
          </aside>
        )}
        <div className="zoom">
          <button
            aria-label="Zoom in"
            onClick={() => setFocus({ zoom: 1.5, at: Date.now() })}
          >
            +
          </button>
          <button
            aria-label="Zoom out"
            onClick={() => setFocus({ zoom: 1 / 1.5, at: Date.now() })}
          >
            −
          </button>
          <button aria-label="Fit all people" onClick={() => setFocus({})}>
            ⛶
          </button>
        </div>
        <div className="legend">
          <span className="male" /> Male <span className="female" /> Female{" "}
          <i /> Parent / child <i className="dashed" /> Other relationship
        </div>
        {error && (
          <div className="error" role="alert">
            {error}
            <button onClick={() => setError("")}>×</button>
          </div>
        )}
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
