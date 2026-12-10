"use client";

import { useMemo, useRef, useState } from "react";
import { influences, clusters } from "@/lib/influences";
import { lifespan } from "@/lib/influence-dates";
import { PortraitPlate } from "./PortraitPlate";

const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const century = (from: number) => (from < 0 ? `${ord(Math.ceil(-from / 100))} c. BC` : `${ord(Math.ceil(from / 100))} c.`);

/** Every figure in the order they were born, one row per century. */
const byBirth = [...influences].sort((a, b) => lifespan(a.dates).from - lifespan(b.dates).from);
const rows = byBirth.reduce<{ label: string; ids: string[] }[]>((acc, f) => {
  const label = century(lifespan(f.dates).from);
  const last = acc.at(-1);
  if (last?.label === label) last.ids.push(f.id);
  else acc.push({ label, ids: [f.id] });
  return acc;
}, []);
const byId = new Map(influences.map((f) => [f.id, f]));

/** fig. A, the static map: the record the scene above dramatises, and what
 *  phones, reduced motion, no-WebGL and print get. Names are set as type in
 *  birth order; a figure's debts light up as underlined names, never as
 *  lines drawn across other names. */
export function InfluenceMap() {
  const [selectedId, setSelectedId] = useState("plato");
  const nodes = useRef(new Map<string, HTMLButtonElement>());
  const selected = byId.get(selectedId) ?? influences[0];

  // a figure's connections = its own links ∪ the links that point at it.
  // Labels render on both ends, so they must read from either direction.
  const connections = useMemo(() => {
    const out = selected.links.map((l) => ({ ...l }));
    const seen = new Set(out.map((l) => l.to));
    for (const other of influences) {
      if (other.id === selected.id) continue;
      for (const l of other.links) {
        if (l.to === selected.id && !seen.has(other.id)) {
          out.push({ to: other.id, label: l.label, strong: l.strong });
          seen.add(other.id);
        }
      }
    }
    return out;
  }, [selected]);
  const related = new Set(connections.map((c) => c.to));

  const select = (id: string, focus = false) => {
    setSelectedId(id);
    if (focus) nodes.current.get(id)?.focus();
  };

  // arrow keys walk the figures in birth order
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    const i = byBirth.findIndex((f) => f.id === selectedId);
    const d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1;
    select(byBirth[(i + d + byBirth.length) % byBirth.length].id, true);
  };

  return (
    <figure className="border-y border-border-strong" aria-labelledby="figA-caption">
      <div className="grid lg:grid-cols-12 lg:gap-10">
        <div
          className="border-b border-border py-7 lg:col-span-7 lg:border-b-0 lg:border-r lg:pr-10"
          onKeyDown={onKeyDown}
          role="listbox"
          aria-label="Influences, in the order they were born. Use the arrow keys to move between them."
        >
          <div>
            {rows.map((r) => (
              <div key={r.label} role="group" aria-label={r.label} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-4 border-t border-border py-2.5 first:border-t-0">
                <p className="mono-label pt-1.5" aria-hidden>
                  {r.label}
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  {r.ids.map((id) => {
                    const f = byId.get(id)!;
                    const isSel = id === selected.id;
                    const isRel = related.has(id);
                    return (
                      <button
                        key={id}
                        ref={(el) => {
                          if (el) nodes.current.set(id, el);
                          else nodes.current.delete(id);
                        }}
                        type="button"
                        role="option"
                        tabIndex={isSel ? 0 : -1}
                        aria-selected={isSel}
                        onClick={() => select(id)}
                        className={`min-h-11 font-serif text-lg leading-tight underline-offset-[0.3em] transition-colors sm:min-h-0 ${
                          isSel
                            ? "text-accent-text underline decoration-2"
                            : isRel
                              ? "text-text underline decoration-accent decoration-1"
                              : "text-text-muted hover:text-text"
                        }`}
                      >
                        {f.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <p className="mono-label mt-6 hidden sm:block" aria-hidden>
            ← → walk them in order · underlined: a documented debt
          </p>
        </div>

        <div className="py-7 lg:col-span-5" role="region" aria-label="Influence detail">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="t-title text-text" aria-live="polite">
              {selected.name}
            </h3>
            <span className="mono-label whitespace-nowrap">{selected.dates}</span>
          </div>
          <p className="mono-label mt-1">{clusters.find((c) => c.id === selected.cluster)?.label}</p>

          <PortraitPlate influence={selected} />

          <p className="t-body mt-4 text-text-muted">{selected.note}</p>

          {selected.read && selected.read.length > 0 && (
            <>
              <p className="mono-label mt-6 mb-2">Read</p>
              <ul className="space-y-1">
                {selected.read.map((w) => (
                  <li key={w} className="border-l border-border pl-3 text-sm leading-relaxed text-text-muted">
                    {w}
                  </li>
                ))}
              </ul>
            </>
          )}

          {connections.length > 0 && (
            <>
              <p className="mono-label mt-6 mb-2">Connections</p>
              <ul className="space-y-1.5">
                {connections.map((c) => (
                  <li key={`${c.to}-${c.label}`} className="text-sm">
                    <button type="button" onClick={() => select(c.to)} className="accent-underline font-serif text-base text-accent-text">
                      {byId.get(c.to)?.name ?? c.to}
                    </button>
                    <span className="text-text-faint"> · {c.label}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>

      <figcaption id="figA-caption" className="border-t border-border-strong py-3">
        <span className="mono-label">
          fig. A, the other system · in the order they were born · every connection is a documented debt · every
          plate engraved from a license-checked archive, credited beneath · politics deliberately absent
        </span>
      </figcaption>
    </figure>
  );
}
