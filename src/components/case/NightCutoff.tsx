"use client";

import { useId, useState } from "react";
import data from "@/lib/atlas/alges-hours.json";
import { operationalDay, splitByDay } from "@/lib/operational-day";

/** fig. 3 — the night, not the calendar day.
 *
 *  The 944 clock punches of NOS Alive 2026, counted per hour. The lever is the
 *  operational-day cutoff (decision 4.2): each hourly column takes the colour of
 *  the day it belongs to, so at 00:00 the last night's small hours become a day
 *  with no festival in it, and at 07:00, the product's default, they go home.
 *  Pure SVG for the picture, HTML for every word, so nothing shrinks at 390. */

const HOURS = data.hours as { h: string; n: number }[];
const FIRST = Date.UTC(2026, 6, 8, 23);
const SLOTS = 80; // 8 Jul 23h … 12 Jul 06h
const MAX = Math.max(...HOURS.map((x) => x.n));
const W = 1000;
const H = 180;
const COL = W / SLOTS;

const slot = (h: string) =>
  (Date.UTC(+h.slice(0, 4), +h.slice(5, 7) - 1, +h.slice(8, 10), +h.slice(11, 13)) - FIRST) / 3600000;
const dayLabel = (d: string) =>
  new Date(d + "T00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const hh = (n: number) => String(n).padStart(2, "0") + ":00";

export function NightCutoff() {
  const [cutoff, setCutoff] = useState(7);
  const id = useId();
  const days = splitByDay(HOURS, cutoff);
  const order = Object.keys(days).sort();

  // a "day" made only of small hours is the tell: it is the night before, split off
  const moved = (c: number) =>
    HOURS.reduce((a, x) => a + (operationalDay(x.h, c) === operationalDay(x.h, 7) ? 0 : x.n), 0);
  const movedNow = moved(cutoff);
  // each operational day's span, in hourly slots, for the labels under the picture
  const spans = order.map((d, i) => {
    const start = Math.max(0, slot(`${d}T${String(cutoff).padStart(2, "0")}`));
    const end = i + 1 < order.length ? slot(`${order[i + 1]}T${String(cutoff).padStart(2, "0")}`) : SLOTS;
    return { d, start, end: Math.min(SLOTS, end) };
  });

  const orphan = order
    .map((d) => {
      const own = HOURS.filter((x) => operationalDay(x.h, cutoff) === d).map((x) => +x.h.slice(11, 13));
      return { d, lo: Math.min(...own), hi: Math.max(...own) };
    })
    .find((x) => x.hi < 7);

  return (
    <figure className="border-y border-border-strong" aria-labelledby="fig3-caption">
      <div className="py-7">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
          <label htmlFor={id} className="mono-label">
            The night rolls over at
          </label>
          <output htmlFor={id} className="font-mono text-sm text-accent-text">
            {hh(cutoff)}
          </output>
          <span className="mono-label normal-case">{cutoff === 7 ? "(the product’s default)" : " "}</span>
        </div>
        <input
          id={id}
          type="range"
          min={0}
          max={12}
          step={1}
          value={cutoff}
          onChange={(e) => setCutoff(+e.target.value)}
          aria-valuetext={`${hh(cutoff)}, ${order.length} days`}
          className="mt-3 w-full max-w-md accent-[var(--accent)] [html:not(.js)_&]:hidden"
        />

        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="mt-6 h-40 w-full sm:h-auto"
          role="img"
          aria-label={`${data.total} clock punches by hour, 8 to 12 July 2026, grouped into ${order.length} days when the night rolls over at ${hh(cutoff)}.`}
        >
          <line x1={0} y1={H - 0.5} x2={W} y2={H - 0.5} className="stroke-text-muted" strokeWidth={1} />
          {/* calendar midnights, dotted */}
          {[1, 25, 49, 73].map((s) => (
            <line key={s} x1={s * COL} y1={0} x2={s * COL} y2={H} className="stroke-border-strong" strokeWidth={1} strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />
          ))}
          {HOURS.map((x) => {
            const s = slot(x.h);
            const odd = Number(operationalDay(x.h, cutoff).slice(8)) % 2;
            return (
              <rect
                key={x.h}
                x={s * COL + 1}
                y={H - (x.n / MAX) * (H - 6)}
                width={COL - 2}
                height={(x.n / MAX) * (H - 6)}
                className={`transition-colors duration-500 motion-reduce:transition-none ${odd ? "fill-accent" : "fill-text"}`}
              />
            );
          })}
          {/* the cutoff itself, solid, once per day it opens; the group slides */}
          <g
            style={{ transform: `translateX(${cutoff * COL}px)` }}
            className="transition-transform duration-500 motion-reduce:transition-none"
          >
            {[1, 25, 49, 73].map((s) => (
              <line key={s} x1={s * COL} y1={0} x2={s * COL} y2={H} className="stroke-text" strokeWidth={2} vectorEffect="non-scaling-stroke" />
            ))}
          </g>
        </svg>
        <div aria-hidden className="relative mt-1 h-5 font-mono text-[0.65rem] text-text-muted">
          {spans
            .filter((x) => x.end - x.start >= 8)
            .map((x) => (
              <span
                key={x.d}
                className="absolute -translate-x-1/2 whitespace-nowrap transition-[left] duration-500 motion-reduce:transition-none"
                style={{ left: `${((x.start + x.end) / 2 / SLOTS) * 100}%` }}
              >
                {dayLabel(x.d).replace(/^\w+ /, "").replace(" Jul", "")} · {days[x.d]}
              </span>
            ))}
        </div>
        <p className="mono-label mt-2 normal-case">
          one column per hour, 8 Jul 23:00 → 12 Jul 06:59 · dotted: calendar midnight · solid: the cutoff
        </p>

        <div className="mt-6">
          <ul className="grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
            {order.map((d) => (
              <li key={d} className="flex items-baseline gap-3 border-t border-border pt-2 font-mono text-sm">
                <span
                  aria-hidden
                  className={`inline-block h-2.5 w-2.5 shrink-0 ${Number(d.slice(8)) % 2 ? "bg-accent" : "bg-text"}`}
                />
                <span className="text-text-muted">{dayLabel(d)}</span>
                <span className="ml-auto tabular-nums text-text">{days[d]}</span>
              </li>
            ))}
          </ul>
          <p aria-live="polite" aria-atomic="true" className="measure mt-4 text-sm leading-relaxed text-text-muted">
            {cutoff === 7
              ? `At 07:00 each night stays in one day. Take the cutoff to 00:00 and ${moved(0)} of ${data.total} punches change day.`
              : cutoff < 7
                ? `${movedNow} of ${data.total} punches change day against 07:00: the end of each night is dated the next morning.${
                    orphan
                      ? ` ${dayLabel(orphan.d)} holds ${days[orphan.d]} punches, all between ${hh(orphan.lo)} and ${String(orphan.hi).padStart(2, "0")}:59: the tail of the night before, counted as a day of its own.`
                      : ""
                  }`
                : `${movedNow} of ${data.total} punches change day against 07:00: the morning ones are dated the day before.`}
          </p>
        </div>

        <div className="mt-6 border-t border-border pt-5">
          <p className="mono-label mb-2">Method</p>
          <p className="measure text-sm leading-relaxed text-text-muted">
            Counts of clock punches per hour at NOS Alive 2026, read from the production database
            (Europe/Lisbon time). No people and no bar names are in the data. The cutoff is a whole hour
            and the punches are counted by the hour, so the split shown is exact.
          </p>
        </div>
      </div>

      <figcaption id="fig3-caption" className="border-t border-border-strong py-3">
        <span className="mono-label">fig. 3 — the night, not the calendar day · decision 4.2<span className="[html:not(.js)_&]:hidden"> · drag the cutoff to midnight</span></span>
      </figcaption>
    </figure>
  );
}
