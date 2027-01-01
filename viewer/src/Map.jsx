import React, { useEffect, useRef } from "react";
export default function Map({
  graph,
  selected,
  onSelect,
  editing,
  onMove,
  focus,
  viewRef,
}) {
  const canvas = useRef(),
    state = useRef({ x: 0, y: 0, k: 0.15 }),
    callbacks = useRef(),
    selection = useRef(new Set());
  callbacks.current = { onSelect, onMove, editing };
  const redraw = useRef(() => {});
  useEffect(() => {
    const el = canvas.current,
      ctx = el.getContext("2d");
    let frame = 0,
      drag = null;
    const pointers = new globalThis.Map();
    let pinch = null;
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    redraw.current = schedule;
    function draw() {
      frame = 0;
      const w = el.clientWidth,
        h = el.clientHeight,
        dpr = devicePixelRatio || 1;
      if (el.width !== w * dpr || el.height !== h * dpr) {
        el.width = w * dpr;
        el.height = h * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const v = state.current;
      viewRef.current = { ...v, width: w, height: h };
      ctx.translate(v.x, v.y);
      ctx.scale(v.k, v.k);
      const left = -v.x / v.k - 100,
        right = (w - v.x) / v.k + 100,
        top = -v.y / v.k - 100,
        bottom = (h - v.y) / v.k + 100;
      for (const n of graph.nodes) {
        if (n.kind === "junction" && n.automatic) {
          n.x = (n.parents[0].x + n.parents[1].x) / 2;
          n.y = (n.parents[0].y + n.parents[1].y) / 2;
        }
      }
      ctx.lineWidth = 1 / v.k;
      for (const e of graph.edges) {
        const a = e.from,
          b = e.to;
        if (
          Math.max(a.x, b.x) < left ||
          Math.min(a.x, b.x) > right ||
          Math.max(a.y, b.y) < top ||
          Math.min(a.y, b.y) > bottom
        )
          continue;
        ctx.strokeStyle = ["father", "mother", "child"].includes(e.type)
          ? "#b7c3bd"
          : (e.to.kind === "junction" && e.to.relationshipTypes.length > 0) ||
              [
                "marriage",
                "concubine",
                "fornication",
                "adultery",
                "rape",
              ].includes(e.type)
            ? "#c29666"
            : "#d3d3d3";
        ctx.setLineDash(
          ["father", "mother", "child"].includes(e.type)
            ? []
            : [5 / v.k, 4 / v.k],
        );
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        if (
          v.k > 0.3 &&
          ["father", "mother", "child", "servant", "master", "killed"].includes(
            e.type,
          )
        ) {
          const angle = Math.atan2(b.y - a.y, b.x - a.x);
          const radius = Math.max(7, 3 / v.k) + 2 / v.k;
          const x = b.x - Math.cos(angle) * radius;
          const y = b.y - Math.sin(angle) * radius;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(
            x - (Math.cos(angle - 0.45) * 7) / v.k,
            y - (Math.sin(angle - 0.45) * 7) / v.k,
          );
          ctx.lineTo(
            x - (Math.cos(angle + 0.45) * 7) / v.k,
            y - (Math.sin(angle + 0.45) * 7) / v.k,
          );
          ctx.fillStyle = ctx.strokeStyle;
          ctx.fill();
        }
        const label =
          e.to.kind === "junction"
            ? e.to.relationshipTypes.join(" / ")
            : ["father", "mother", "child", "parents"].includes(e.type)
              ? ""
              : e.type;
        if (v.k > 0.65 && label) {
          ctx.textAlign = "center";
          ctx.fillStyle = "#75857d";
          ctx.font = `${10 / v.k}px sans-serif`;
          ctx.fillText(label, (a.x + b.x) / 2, (a.y + b.y) / 2);
        }
      }
      ctx.setLineDash([]);
      el.setAttribute(
        "aria-label",
        `Bible genealogy map. Drag to pan, scroll to zoom, select a person to inspect.${editing ? ` ${selection.current.size} nodes selected.` : ""}`,
      );
      for (const n of graph.nodes) {
        if (n.x < left || n.x > right || n.y < top || n.y > bottom) continue;
        const active = editing
          ? selection.current.has(n.id)
          : n.id === selected;
        if (n.kind === "junction") {
          if (active) {
            ctx.strokeStyle = "#ba602f";
            ctx.lineWidth = 2 / v.k;
            ctx.strokeRect(n.x - 13 / v.k, n.y - 13 / v.k, 26 / v.k, 26 / v.k);
          }
          if (n.icon) {
            ctx.save();
            ctx.font = `${16 / v.k}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            const width = ctx.measureText(n.icon).width + 6 / v.k;
            ctx.fillStyle = "#fffef9";
            ctx.fillRect(n.x - width / 2, n.y - 10 / v.k, width, 20 / v.k);
            ctx.fillStyle = "#293d34";
            ctx.fillText(n.icon, n.x, n.y);
            ctx.restore();
            continue;
          }
          ctx.fillStyle = "#8e9b8b";
          const size = Math.max(3, 2 / v.k);
          ctx.fillRect(n.x - size, n.y - size, size * 2, size * 2);
          continue;
        }
        ctx.beginPath();
        ctx.arc(n.x, n.y, Math.max(7, 3 / v.k), 0, Math.PI * 2);
        ctx.fillStyle = active
          ? "#ba602f"
          : n.sex === "female"
            ? "#ad7883"
            : "#547f70";
        ctx.fill();
        if (active) {
          ctx.strokeStyle = "#ba602f";
          ctx.lineWidth = 2 / v.k;
          ctx.beginPath();
          ctx.arc(n.x, n.y, Math.max(7, 3 / v.k) + 5 / v.k, 0, Math.PI * 2);
          ctx.stroke();
        }
        if (v.k > 0.23 || active) {
          ctx.font = `${Math.min(28, 12 / v.k)}px sans-serif`;
          ctx.textAlign = "center";
          ctx.fillStyle = "#283e35";
          ctx.fillText(
            n.name.default,
            n.x,
            n.y + Math.max(7, 3 / v.k) + 16 / v.k,
          );
        }
      }
      if (drag?.rectangle) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = "#547f7025";
        ctx.strokeStyle = "#547f70";
        ctx.lineWidth = 1;
        ctx.fillRect(
          drag.start.x,
          drag.start.y,
          drag.x - drag.start.x,
          drag.y - drag.start.y,
        );
        ctx.strokeRect(
          drag.start.x,
          drag.start.y,
          drag.x - drag.start.x,
          drag.y - drag.start.y,
        );
      }
    }
    const point = (e) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const down = (e) => {
      if (e.button !== 0) return;
      el.focus({ preventScroll: true });
      const p = point(e),
        v = state.current;
      pointers.set(e.pointerId, p);
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = {
          distance: Math.hypot(a.x - b.x, a.y - b.y),
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2,
        };
        drag = null;
        el.setPointerCapture(e.pointerId);
        return;
      }
      let hit = null,
        dist = Infinity;
      for (const n of graph.nodes) {
        const d = Math.hypot(n.x * v.k + v.x - p.x, n.y * v.k + v.y - p.y);
        if (d < 16 && d < dist) {
          hit = n;
          dist = d;
        }
      }
      drag = {
        ...p,
        start: p,
        hit,
        moved: false,
        rectangle: callbacks.current.editing && e.shiftKey,
        additive: e.ctrlKey || e.metaKey,
      };
      el.setPointerCapture(e.pointerId);
    };
    const move = (e) => {
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, point(e));
      if (pinch && pointers.size === 2) {
        const [a, b] = [...pointers.values()],
          x = (a.x + b.x) / 2,
          y = (a.y + b.y) / 2,
          distance = Math.hypot(a.x - b.x, a.y - b.y),
          v = state.current,
          k = Math.max(
            0.035,
            Math.min(4, (v.k * distance) / Math.max(1, pinch.distance)),
          );
        v.x = x - ((pinch.x - v.x) * k) / v.k;
        v.y = y - ((pinch.y - v.y) * k) / v.k;
        v.k = k;
        pinch = { x, y, distance };
        schedule();
        return;
      }
      if (!drag) return;
      const p = point(e),
        v = state.current,
        dx = p.x - drag.x,
        dy = p.y - drag.y;
      drag.moved ||= Math.hypot(p.x - drag.start.x, p.y - drag.start.y) > 4;
      if (drag.rectangle) {
        // Rectangle selection does not pan the map or move nodes.
      } else if (drag.moved && drag.hit && callbacks.current.editing) {
        if (!drag.targets) {
          if (!selection.current.has(drag.hit.id))
            selection.current = new Set([drag.hit.id]);
          drag.targets = graph.nodes.filter((n) => selection.current.has(n.id));
        }
        for (const node of drag.targets) {
          if (node.kind === "junction") node.automatic = false;
          node.x += dx / v.k;
          node.y += dy / v.k;
        }
      } else if (drag.moved) {
        v.x += dx;
        v.y += dy;
      }
      drag.x = p.x;
      drag.y = p.y;
      schedule();
    };
    const up = (e) => {
      pointers.delete(e.pointerId);
      if (pinch) {
        pinch = null;
        drag = null;
        return;
      }
      if (!drag) return;
      if (e.type !== "pointercancel") {
        if (drag.rectangle) {
          const v = state.current;
          const ids = graph.nodes
            .filter((n) => {
              const x = n.x * v.k + v.x,
                y = n.y * v.k + v.y;
              return (
                x >= Math.min(drag.start.x, drag.x) &&
                x <= Math.max(drag.start.x, drag.x) &&
                y >= Math.min(drag.start.y, drag.y) &&
                y <= Math.max(drag.start.y, drag.y)
              );
            })
            .map((n) => n.id);
          selection.current = new Set(
            drag.additive ? [...selection.current, ...ids] : ids,
          );
        } else if (drag.targets) {
          callbacks.current.onMove(
            drag.targets.map((n) => ({ id: n.id, x: n.x, y: n.y })),
          );
        } else if (!drag.moved) {
          if (callbacks.current.editing) {
            if (drag.additive && drag.hit) {
              if (selection.current.has(drag.hit.id))
                selection.current.delete(drag.hit.id);
              else selection.current.add(drag.hit.id);
            } else selection.current = new Set(drag.hit ? [drag.hit.id] : []);
          }
          if (drag.hit && !(callbacks.current.editing && drag.additive))
            callbacks.current.onSelect(drag.hit);
        }
      }
      drag = null;
      schedule();
    };
    const wheel = (e) => {
      e.preventDefault();
      const p = point(e),
        v = state.current,
        k = Math.max(0.035, Math.min(4, v.k * Math.exp(-e.deltaY * 0.0015))),
        ratio = k / v.k;
      v.x = p.x - (p.x - v.x) * ratio;
      v.y = p.y - (p.y - v.y) * ratio;
      v.k = k;
      schedule();
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(el);
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    schedule();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
    };
  }, [graph, selected, viewRef, editing]);
  useEffect(() => {
    const el = canvas.current,
      w = el.clientWidth,
      h = el.clientHeight;
    if (focus?.id != null) {
      const n = graph.byId.get(focus.id);
      if (n)
        state.current = { x: w / 2 - n.x * 0.9, y: h / 2 - n.y * 0.9, k: 0.9 };
    } else if (focus?.zoom) {
      const v = state.current,
        k = Math.max(0.035, Math.min(4, v.k * focus.zoom));
      state.current = {
        x: w / 2 - ((w / 2 - v.x) * k) / v.k,
        y: h / 2 - ((h / 2 - v.y) * k) / v.k,
        k,
      };
    } else {
      const xs = graph.nodes.map((n) => n.x),
        ys = graph.nodes.map((n) => n.y),
        minX = Math.min(...xs),
        maxX = Math.max(...xs),
        minY = Math.min(...ys),
        maxY = Math.max(...ys),
        k = Math.min(
          (w - 120) / (maxX - minX + 100),
          (h - 120) / (maxY - minY + 100),
        );
      state.current = {
        x: w / 2 - ((minX + maxX) / 2) * k,
        y: h / 2 - ((minY + maxY) / 2) * k,
        k,
      };
    }
    redraw.current();
  }, [focus]);
  return (
    <canvas
      ref={canvas}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "Escape" && editing) {
          selection.current.clear();
          redraw.current();
        }
      }}
      aria-label="Bible genealogy map. Drag to pan, scroll to zoom, select a person to inspect."
    />
  );
}
