"use client";

import { useState, type KeyboardEvent } from "react";
import { PORTO, dayLong, portoAt, portoTime, time } from "@/lib/agenda";

const STEP = 30 * 60_000;

type Row =
  | { kind: "open"; at: number; iso: string }
  | { kind: "taken" | "clear" | "soon"; at: number; rows: number };

/* The engraving's two textures, both drawn in the document's own rule ink:
   cross-hatch for time that is taken, stipple for time kept clear on purpose.
   The hatch is an SVG tile used as a mask over the ink colour: a gradient hatch
   rasterises to alternating thick and thin lines on 1x screens. */
const tile = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='7' height='7'%3E%3Cpath d='M-1 1l2-2M0 7l7-7M6 8l2-2' stroke='%23000' stroke-width='1'/%3E%3C/svg%3E\") 0 0 / 7px 7px";
const hatch = { backgroundColor: "var(--border-strong)", mask: tile, WebkitMask: tile } as React.CSSProperties;
const stipple = { backgroundImage: "radial-gradient(var(--border-strong) 0.7px, transparent 0.8px)", backgroundSize: "7px 7px" };

/** fig. 1 — one working day as the calendar has it, 09:00–19:00 Porto time.
 *  Hatched: something is there (no titles, ever). Stippled: the 15 minutes kept
 *  clear around it, or too soon to book. The ruled lines in between are the
 *  open times, and they are the buttons. It is the real reason a time is or
 *  isn't offered, drawn instead of explained. */
export function DayPlate({ day, open, taken, noticeHours, slot, len, zone, onSlot }: {
  day: string;
  open: string[];
  taken: [string, string][];
  noticeHours: number;
  slot: string | null;
  len: number;
  zone: string;
  onSlot: (iso: string) => void;
}) {
  // read once: "too soon" only needs to be right to the minute the page opened
  const [now] = useState(() => Date.now());

  const lo = portoAt(day, 9);
  const hi = portoAt(day, 19);
  const openSet = new Set(open);
  const spans = taken.map(([a, b]) => [Date.parse(a), Date.parse(b)] as const);
  const soonUntil = now + noticeHours * 3_600_000;

  // One cell per half hour, then runs of the same closed kind merged into one block.
  const rows: Row[] = [];
  for (let t = lo; t < hi; t += STEP) {
    const iso = new Date(t).toISOString();
    if (openSet.has(iso)) {
      rows.push({ kind: "open", at: t, iso });
      continue;
    }
    const kind = spans.some(([a, b]) => a < t + STEP && b > t) ? "taken" : t < soonUntil ? "soon" : "clear";
    const prev = rows.at(-1);
    if (prev && prev.kind === kind) prev.rows += 1;
    else rows.push({ kind, at: t, rows: 1 });
  }

  const n = Math.round((hi - lo) / STEP);
  const dual = zone !== PORTO;
  const cols = dual ? "grid-cols-[3.5rem_minmax(0,1fr)_3.5rem]" : "grid-cols-[3.5rem_minmax(0,1fr)]";
  const rowOf = (t: number) => Math.round((t - lo) / STEP) + 1;
  // one Tab stop for the whole plate (the chosen line, else the first); ↑ ↓ do the rest
  const tabStop = slot && openSet.has(slot) ? slot : open[0];

  // ↑ / ↓ walk the open lines, like a list.
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const buttons = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-open]")];
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    e.preventDefault();
    buttons[Math.max(0, Math.min(buttons.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))]?.focus();
  };

  const label = (r: Exclude<Row, { kind: "open" }>) => {
    const end = r.at + r.rows * STEP;
    if (r.kind === "taken") return `Taken · ${time(new Date(r.at).toISOString())}–${time(new Date(end).toISOString())}`;
    if (r.kind === "soon") return "Too soon to book";
    return "Kept clear";
  };

  return (
    <figure aria-label={`${dayLong(new Date(`${day}T12:00`))}: ${open.length} open times`}>
      <figcaption className="flex items-baseline justify-between gap-4 border-b border-border pb-3">
        <span className="mono-label text-text">fig. 1 · {dayLong(new Date(`${day}T12:00`))}</span>
        <span className="mono-label">{open.length} open</span>
      </figcaption>

      <div className={`mt-4 grid ${cols} gap-x-3`} aria-hidden>
        <span className="mono-label">{dual ? "You" : "Porto"}</span>
        <span className="mono-label">{len} min each</span>
        {dual ? <span className="mono-label text-right">Porto</span> : null}
      </div>

      <div
        key={day}
        onKeyDown={onKey}
        className={`relative mt-2 grid ${cols} gap-x-3 [--row:2.1rem] lg:[--row:1.65rem]`}
        style={{ gridTemplateRows: `repeat(${n}, var(--row))` }}
      >
        {/* hour marks, left in the visitor's zone and right in Porto's */}
        {Array.from({ length: n }, (_, i) => lo + i * STEP)
          .filter((t) => time(new Date(t).toISOString()).endsWith(":00"))
          .map((t) => (
            <span key={`l${t}`} className="-mt-[0.45rem] font-mono text-[0.72rem] tabular-nums text-text-faint" style={{ gridColumn: 1, gridRow: rowOf(t) }} aria-hidden>
              {time(new Date(t).toISOString())}
            </span>
          ))}
        {dual
          ? Array.from({ length: n }, (_, i) => lo + i * STEP)
              .filter((t) => portoTime(t).endsWith(":00"))
              .map((t) => (
                <span key={`r${t}`} className="-mt-[0.45rem] text-right font-mono text-[0.72rem] tabular-nums text-text-faint" style={{ gridColumn: 3, gridRow: rowOf(t) }} aria-hidden>
                  {portoTime(t)}
                </span>
              ))
          : null}

        {rows.map((r, i) =>
          r.kind === "open" ? (
            <button
              key={r.iso}
              type="button"
              data-open
              tabIndex={r.iso === tabStop ? 0 : -1}
              aria-pressed={slot === r.iso}
              aria-label={`${time(r.iso)} to ${time(new Date(r.at + len * 60_000).toISOString())}`}
              onClick={() => onSlot(r.iso)}
              style={{ gridColumn: 2, gridRow: rowOf(r.at), "--reveal-delay": `${Math.min(i, 20) * 14}ms` } as React.CSSProperties}
              className={`reveal-load group flex items-center justify-between border-t border-border-strong px-3 text-left font-mono text-sm tabular-nums transition-colors duration-300 ${
                slot === r.iso ? "bg-field text-field-ink focus-visible:outline-field-ink" : "cursor-pointer text-text hover:bg-bg-inset"
              }`}
            >
              <span>
                {time(r.iso)}
                <span className={slot === r.iso ? "text-field-ink-muted" : "text-text-faint"}>–{time(new Date(r.at + len * 60_000).toISOString())}</span>
              </span>
              <span className={`font-mono text-xs transition-colors ${slot === r.iso ? "text-field-ink" : "text-accent-text group-hover:text-text"}`} aria-hidden>
                {slot === r.iso ? "chosen" : "→"}
              </span>
            </button>
          ) : (
            <div
              key={`${r.kind}${r.at}`}
              aria-hidden
              style={{ gridColumn: 2, gridRow: `${rowOf(r.at)} / span ${r.rows}`, ...(r.kind === "taken" ? {} : stipple), "--reveal-delay": `${Math.min(i, 20) * 14}ms` } as React.CSSProperties}
              className={`reveal-load relative border-t ${r.kind === "taken" ? "border-border-strong" : "border-border"}`}
            >
              {r.kind === "taken" ? <span className="absolute inset-0" style={hatch} /> : null}
              <span className={`mono-label absolute left-2 top-1 bg-bg px-1.5 ${r.kind === "taken" ? "text-text-muted" : ""}`}>
                {label(r)}
              </span>
            </div>
          ),
        )}

        {/* the closing rule of the day */}
        <span className="border-t border-border" style={{ gridColumn: 2, gridRow: n + 1 }} aria-hidden />

      </div>

      <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-text-muted" aria-hidden>
        <span className="inline-flex items-center gap-2">
          <span className="relative inline-block size-3 border border-border-strong">
            <span className="absolute inset-0" style={hatch} />
          </span>{" "}
          taken
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block size-3 border border-border" style={stipple} /> kept clear or too soon
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-px w-3 bg-border-strong" /> open: <span className="font-mono text-xs text-accent-text">→</span> to pick
        </span>
      </p>
    </figure>
  );
}
