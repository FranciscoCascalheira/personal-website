"use client";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { checkedAt, checks } from "@/lib/claims";
import { register } from "@/lib/evidence";
import { publicRecord } from "@/lib/case-study";
import { publicRecord as unispotRecord } from "@/lib/case-study-unispot";
import { useZoneUnder } from "./useZoneUnder";

type Item = { el: HTMLElement; name: string; x: number; y: number; w: number; h: number };
type Active = { i: number; pinned: boolean } | null;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const [Y, M, D] = checkedAt.split("-").map(Number);
const dateLong = `${D} ${MONTHS[M - 1]} ${Y}`;
const dateShort = `${String(D).padStart(2, "0")}.${String(M).padStart(2, "0")}.${String(Y).slice(2)}`;
const W = 224; // 14rem, the note

const rows = register();
const byName = new Map(rows.map((r) => [r.name, r]));
const sources = new Map<string, { cite: string; url: string }>(
  [...publicRecord, ...unispotRecord].map((r) => [r.id, { cite: r.cite, url: r.url }]),
);

const docRect = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
};

/** Where a note goes. Case pages with a margin column (>= 1280px): in the margin.
 *  Everywhere else: in line, under the numeral's cell, pushing the row down. */
function place(it: Item, vw: number) {
  const cell = (it.el.closest("dl > div") as HTMLElement | null) ?? it.el;
  const aside = vw >= 1280 ? it.el.closest("section")?.querySelector("aside") : null;
  if (aside) {
    const a = docRect(aside);
    return { x: Math.max(a.x, a.x + a.w - 24 - W), y: it.y, w: W, inline: false, cell, extra: 0 };
  }
  const c = docRect(cell);
  const dl = cell.parentElement ? docRect(cell.parentElement) : c;
  const right = dl.x + dl.w;
  let w = Math.min(448, right - c.x);
  let x = c.x;
  if (w < 320) {
    w = Math.min(320, dl.w);
    x = right - w;
  }
  // the note is wide: it must clear the tallest cell of the row, not only its own
  // (content bottoms, so the gap the note opens does not move them)
  const bottom = (el: Element) => Math.max(...[...el.children].map((k) => docRect(k).y + docRect(k).h), docRect(el).y);
  const cells = cell.parentElement ? [...cell.parentElement.children] : [cell];
  const rowBottom = Math.max(...cells.map(bottom));
  const y = rowBottom + 16;
  const extra = rowBottom - bottom(cell);
  return { x, y, w, inline: true, cell, extra };
}

const Count = ({ total }: { total: number }) => (
  <span className="evidence-count inline-block min-w-[2ch] text-right tabular-nums">{total}</span>
);

function Note({ name, mark }: { name: string; mark: number }) {
  const r = byName.get(name)!;
  const src = r.source ? sources.get(r.source) : undefined;
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="mono-label text-accent-text">{mark}</span>
        <span className="mono-label flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-positive" aria-hidden />
          Supported
        </span>
      </div>
      <p className="mt-2 text-sm leading-snug text-text">{r.says}</p>
      <p className="mt-2 font-mono text-[0.68rem] text-text-faint">{r.name}</p>
      <p className="mt-2 text-xs leading-relaxed text-text-muted">{r.detail}</p>
      <p className="mono-label mt-3">Method</p>
      <code className="mt-1 block break-words font-mono text-[0.68rem] leading-relaxed text-text-faint">{r.method}</code>
      {src && (
        <a href={src.url} target="_blank" rel="noreferrer" className="link-quiet mt-3 block text-xs">
          {src.cite} <span className="text-text-faint" aria-hidden>↗</span>
        </a>
      )}
      <p className="mt-3 font-mono text-[0.68rem] text-text-faint">checked {dateLong}</p>
      <Link href={`/evidence#${r.id}`} className="accent-underline mt-2 inline-block text-xs text-text">
        In the register →
      </Link>
    </div>
  );
}

export function EvidenceLayer({ on }: { on: boolean }) {
  const [root, setRoot] = useState<Element | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [vw, setVw] = useState(1440);
  const [active, setActive] = useState<Active>(null);
  const [top, setTop] = useState(64);
  const [msg, setMsg] = useState("");
  const total = checks.length;
  const [fresh, setFresh] = useState(true);
  const lineRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const twins = useRef<(HTMLButtonElement | null)[]>([]);
  const night = useZoneUnder(top + 50);
  const wide = vw >= 768;

  useEffect(() => {
    const t = setTimeout(() => setRoot(document.getElementById("evidence-root")), 0);
    return () => clearTimeout(t);
  }, []);

  const measure = useCallback(() => {
    const els = [...document.querySelectorAll<HTMLElement>("main [data-claim]")];
    setItems(els.map((el) => ({ el, name: el.dataset.claim!, ...docRect(el) })).filter((it) => it.w > 0 && it.h > 0));
    setVw(innerWidth);
    setTop(document.querySelector("header")?.getBoundingClientRect().bottom ?? 64);
  }, []);

  // twins follow their numerals: after fonts, after the forced reveals settle, on resize
  useEffect(() => {
    if (!on) return;
    const t0 = setTimeout(measure, 0);
    const t1 = setTimeout(measure, 700);
    document.fonts?.ready.then(measure);
    addEventListener("resize", measure);
    const ro = new ResizeObserver(measure);
    const main = document.querySelector("main");
    if (main) ro.observe(main);
    return () => {
      clearTimeout(t0);
      clearTimeout(t1);
      removeEventListener("resize", measure);
      ro.disconnect();
    };
  }, [on, measure]);

  useEffect(() => {
    if (!on) {
      const t = setTimeout(() => {
        setActive(null);
        setItems([]);
        setMsg("");
      }, 460);
      return () => clearTimeout(t);
    }
    const t = setTimeout(
      () =>
        setMsg(
          `Evidence on. ${checks.length} of ${checks.length} checks supported, last run ${dateLong}. ${document.querySelectorAll("main [data-claim]").length} numbers marked on this page, first in the tab order.`,
        ),
      150,
    );
    return () => clearTimeout(t);
  }, [on]);

  // the moment: a line goes down the screen and each numeral it passes is checked
  useLayoutEffect(() => {
    if (!on || !root) return;
    const html = document.documentElement;
    const counts = () => [...document.querySelectorAll<HTMLElement>(".evidence-count")];
    const show = (n: number) => counts().forEach((c) => (c.textContent = String(n)));
    const line = lineRef.current;
    const strip = stripRef.current;
    if (!html.hasAttribute("data-evidence-run") || !line || !strip) {
      show(total);
      return;
    }
    show(0);
    strip.setAttribute("data-counting", "");
    const els = [...document.querySelectorAll<HTMLElement>("main [data-claim]")];
    const pending = new Set(els);
    const y0 = (document.querySelector("header")?.getBoundingClientRect().bottom ?? 64) + 44;
    const y1 = innerHeight;
    const ease = getComputedStyle(html).getPropertyValue("--ease-press").trim() || "ease";
    line.style.transition = "none";
    line.style.opacity = "1";
    const anim = line.animate(
      [{ transform: `translateY(${y0}px)` }, { transform: `translateY(${y1}px)` }],
      { duration: 900, easing: ease, fill: "forwards" },
    );
    let raf = 0;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      els.forEach((el) => el.setAttribute("data-checked", ""));
      show(total);
      strip.removeAttribute("data-counting");
      html.removeAttribute("data-evidence-run");
      line.style.transition = "opacity 0.2s var(--ease-press)";
      line.style.opacity = "0";
    };
    const tick = () => {
      const y = line.getBoundingClientRect().top;
      for (const el of pending) {
        const r = el.getBoundingClientRect();
        if (r.bottom <= y || r.bottom < y0 || r.top > y1) {
          el.setAttribute("data-checked", "");
          pending.delete(el);
        }
      }
      show(Math.round(total * Math.min(1, Math.max(0, (y - y0) / (y1 - y0)))));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    anim.onfinish = finish;
    return () => {
      // turned off mid-run: nothing animates, nothing is left behind
      done = true;
      cancelAnimationFrame(raf);
      anim.cancel();
      line.style.opacity = "0";
      strip.removeAttribute("data-counting");
      html.removeAttribute("data-evidence-run");
    };
  }, [on, root, total]);

  // turned off: forget what was checked
  useEffect(() => {
    if (on) return;
    const t = setTimeout(() => document.querySelectorAll("[data-checked]").forEach((el) => el.removeAttribute("data-checked")), 0);
    return () => clearTimeout(t);
  }, [on]);

  // ?evidence=<check name>: land on that numeral with its note open
  useEffect(() => {
    if (!on || !items.length) return;
    const want = new URLSearchParams(location.search).get("evidence");
    if (!want) return;
    const i = items.findIndex((it) => it.name === want);
    if (i < 0) return;
    const t = setTimeout(() => {
      items[i].el.scrollIntoView({ block: "center" });
      setActive({ i, pinned: true });
      const u = new URL(location.href);
      u.searchParams.delete("evidence");
      history.replaceState(history.state, "", u);
    }, 0);
    return () => clearTimeout(t);
  }, [on, items]);

  const quiet = useRef(false);
  const close = useCallback(
    (refocus: boolean) => {
      const a = active;
      setActive(null);
      if (refocus && a) {
        // returning focus must not reopen the preview
        quiet.current = true;
        twins.current[a.i]?.focus();
        quiet.current = false;
      }
    },
    [active],
  );
  useEffect(() => {
    if (!on) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && active) {
        e.preventDefault();
        close(true);
      }
    };
    const down = (e: PointerEvent) => {
      if (active?.pinned && !(e.target as HTMLElement).closest(".evidence-twin, .evidence-note, .evidence-sheet")) close(false);
    };
    addEventListener("keydown", key);
    addEventListener("pointerdown", down);
    return () => {
      removeEventListener("keydown", key);
      removeEventListener("pointerdown", down);
    };
  }, [on, active, close]);

  const open = (i: number, pinned: boolean) => {
    // anything that reflows the page must not follow the pointer
    if (!pinned && items[i] && place(items[i], vw).inline) return;
    clearTimeout(timer.current);
    setActive((a) => (a?.pinned && !pinned ? a : { i, pinned }));
  };
  const later = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setActive((a) => (a?.pinned ? a : null)), 200);
  };
  const click = (i: number) => {
    clearTimeout(timer.current);
    setFresh(!active);
    setActive((a) => (a?.i === i && a.pinned ? null : { i, pinned: true }));
    if (!wide) {
      // keep the numeral above the sheet
      const r = items[i].el.getBoundingClientRect();
      const sheetTop = innerHeight * 0.5;
      if (r.bottom > sheetTop - 16)
        scrollBy({ top: r.bottom - sheetTop + 32, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  };

  const pos = useMemo(() => (active && wide && items[active.i] ? place(items[active.i], vw) : null), [active, items, vw, wide]);

  // an in-line note pushes its row down by its own height; the gap lives on the cell
  const cellEl = pos?.inline ? pos.cell : null;
  const extra = pos?.extra ?? 0;
  useLayoutEffect(() => {
    if (!cellEl || !noteRef.current) return;
    cellEl.style.setProperty("--evidence-gap", `${noteRef.current.offsetHeight + 16 + extra}px`);
    return () => {
      cellEl.style.removeProperty("--evidence-gap");
    };
  }, [cellEl, extra, active?.i, pos?.w]);
  const a = active ? items[active.i] : undefined;
  const aNight = !!a?.el.closest(".zone-night");

  if (!root) return null;
  return createPortal(
    <>
      <div aria-live="polite" className="sr-only">{msg}</div>
      <div aria-hidden className="no-print pointer-events-none fixed inset-x-0 top-0 z-40">
        <div className={`mx-auto max-w-[1520px] px-5 sm:px-10 ${night ? "zone-night" : ""}`}>
          <div ref={lineRef} className="h-px bg-accent" style={{ opacity: 0 }} />
        </div>
      </div>
      <div
        ref={stripRef}
        data-open={on}
        inert={!on}
        style={{ top }}
        className={`evidence-strip no-print fixed inset-x-0 z-40 h-11 border-b border-border bg-bg ${night ? "zone-night" : ""}`}
      >
        <Link href="/evidence" className="mx-auto flex h-full w-full max-w-[1520px] items-center justify-between px-5 sm:px-10">
          <span className="mono-label flex items-center gap-2 text-text">
            <span className="evidence-count-dot size-1.5 rounded-full bg-positive" aria-hidden />
            <span className="sm:hidden" aria-hidden><Count total={total} />/{total} supported · {dateShort}</span>
            <span className="hidden sm:inline" aria-hidden><Count total={total} /> of {total} supported · checked {dateLong}</span>
            <span className="sr-only">{total} of {total} supported, checked {dateLong}</span>
          </span>
          <span className="mono-label hidden items-center gap-6 sm:flex">
            <span>{items.length} marked on this page</span>
            <span className="text-text">Register →</span>
          </span>
          <span className="mono-label sm:hidden" aria-hidden>→</span>
        </Link>
      </div>

      {on &&
        items.map((it, i) => {
          const w = Math.max(44, it.w);
          const h = Math.max(44, it.h);
          return (
            <div key={i}>
              <button
                ref={(n) => {
                  twins.current[i] = n;
                }}
                type="button"
                className="evidence-twin absolute"
                style={{ left: it.x + it.w / 2 - w / 2, top: it.y + it.h / 2 - h / 2, width: w, height: h }}
                aria-label={`${it.el.textContent} — ${it.name}: show the check`}
                aria-expanded={active?.i === i}
                aria-controls={active?.i === i ? "evidence-note" : undefined}
                onPointerEnter={(e) => e.pointerType === "mouse" && wide && open(i, false)}
                onPointerLeave={(e) => e.pointerType === "mouse" && later()}
                onFocus={() => wide && !quiet.current && open(i, false)}
                onBlur={(e) => {
                  if (!active?.pinned && !(e.relatedTarget as HTMLElement | null)?.closest(".evidence-note")) later();
                }}
                onClick={() => click(i)}
              />
              {wide && active?.i === i && pos && (
                <div
                  id="evidence-note"
                  role="region"
                  aria-label={`Check ${i + 1}`}
                  ref={noteRef}
                  className={`evidence-note absolute border-l-2 border-accent bg-bg py-3 pl-4 pr-3 ${aNight ? "zone-night" : ""}`}
                  style={{ left: pos.x, top: pos.y, width: pos.w, zIndex: 31 }}
                  onPointerEnter={() => clearTimeout(timer.current)}
                  onPointerLeave={later}
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null) && e.relatedTarget !== twins.current[i]) close(false);
                  }}
                >
                  <Note name={it.name} mark={i + 1} />
                </div>
              )}
              {!wide && active?.i === i && (
                <div
                  id="evidence-note"
                  role="region"
                  aria-label={`Check ${i + 1}`}
                  data-swap={fresh ? undefined : ""}
                  className={`evidence-sheet no-print fixed inset-x-0 bottom-0 z-40 max-h-[50svh] overflow-y-auto border-t border-border-strong bg-bg px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 ${aNight ? "zone-night" : ""}`}
                >
                  <div className="flex items-center justify-end">
                    <button type="button" className="min-h-11 text-sm text-text" onClick={() => close(true)}>
                      Close
                    </button>
                  </div>
                  <Note name={it.name} mark={i + 1} />
                </div>
              )}
            </div>
          );
        })}

    </>,
    root,
  );
}
