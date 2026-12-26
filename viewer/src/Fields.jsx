import React from "react";
export function PersonSelect({ value, onChange, people, label }) {
  const [query, setQuery] = React.useState("");
  return (
    <label>
      {label}
      <input
        placeholder="Search people by name or ID"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <select
        value={value ?? ""}
        onChange={(e) =>
          onChange(people.find((p) => String(p.id) === e.target.value)?.id)
        }
      >
        <option value="">Choose a person…</option>
        {people
          .filter(
            (p) =>
              p.id === value ||
              `${p.name.default} ${p.name.defaultEN || ""} ${p.id}`
                .toLowerCase()
                .includes(query.toLowerCase()),
          )
          .map((p) => (
            <option key={p.id} value={p.id}>
              {p.name.default} · #{p.id}
            </option>
          ))}
      </select>
    </label>
  );
}
export function Fields({ schema, value = {}, onChange, people, path = "" }) {
  return Object.entries(schema)
    .filter(([key]) => !(path === "" && key === "id"))
    .map(([key, template]) => {
      const full = path ? `${path}.${key}` : key,
        current = value?.[key];
      const update = (v) => onChange({ ...value, [key]: v });
      if (Array.isArray(template))
        return (
          <details key={key}>
            <summary>
              {key} {current?.length ? `(${current.length})` : ""}
            </summary>
            {(current || []).map((item, i) => (
              <div className="array-item" key={i}>
                {typeof template[0] === "object" ? (
                  <Fields
                    schema={template[0]}
                    value={item}
                    people={people}
                    path={full}
                    onChange={(v) =>
                      update(current.map((x, j) => (j === i ? v : x)))
                    }
                  />
                ) : (
                  <input
                    aria-label={full}
                    value={item}
                    onChange={(e) =>
                      update(
                        current.map((x, j) => (j === i ? e.target.value : x)),
                      )
                    }
                  />
                )}
                <button
                  type="button"
                  onClick={() => update(current.filter((_, j) => j !== i))}
                >
                  Remove
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                update([
                  ...(current || []),
                  typeof template[0] === "object" ? {} : "",
                ])
              }
            >
              + Add {key}
            </button>
          </details>
        );
      if (typeof template === "object")
        return (
          <details key={key} open={key === "name"}>
            <summary>{key}</summary>
            <Fields
              schema={template}
              value={current || {}}
              onChange={update}
              people={people}
              path={full}
            />
          </details>
        );
      if (
        key === "id" &&
        ["father", "mother", "relationships", "connections"].includes(path)
      )
        return (
          <PersonSelect
            key={key}
            label="Person"
            value={current}
            onChange={update}
            people={people}
          />
        );
      if (typeof template === "boolean")
        return (
          <label key={key}>
            <input
              type="checkbox"
              checked={current || false}
              onChange={(e) => update(e.target.checked)}
            />
            {key}
          </label>
        );
      if (typeof template === "string" && template.includes("|"))
        return (
          <label key={key}>
            {key}
            <select
              value={current || ""}
              onChange={(e) => update(e.target.value)}
            >
              <option value="">Choose…</option>
              {template.split("|").map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        );
      return (
        <label key={key}>
          {key}
          <input
            type={typeof template === "number" ? "number" : "text"}
            value={current ?? ""}
            onChange={(e) =>
              update(
                typeof template === "number"
                  ? e.target.value === ""
                    ? undefined
                    : Number(e.target.value)
                  : e.target.value,
              )
            }
          />
        </label>
      );
    });
}
