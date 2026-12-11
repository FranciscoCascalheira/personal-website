"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentType } from "react";

type LayerProps = { on: boolean; onFirstFocus: () => void; switchRef: React.RefObject<HTMLButtonElement | null> };
const KEY = "evidence";
const load = () => import("./EvidenceLayer").then((m) => m.EvidenceLayer);

/** "Show the evidence": the button and the html flag the CSS reads.
 *  Everything else (notes, strip, sheet) arrives with the first press. */
export function EvidenceSwitch() {
  const [on, setOn] = useState(false);
  const [has, setHas] = useState(true);
  const [Layer, setLayer] = useState<ComponentType<LayerProps> | null>(null);
  const [said, setSaid] = useState("");
  const btn = useRef<HTMLButtonElement>(null);
  const busy = useRef(false);

  const set = useCallback(async (next: boolean, quiet = false) => {
    if (busy.current) return;
    const html = document.documentElement;
    // a user turning it on plays the moment; off, reload and ?evidence do not animate
    const run = next && !quiet && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (run) html.setAttribute("data-evidence-run", "");
    if (next && !quiet) {
      html.setAttribute("data-evidence-moving", "");
      setTimeout(() => html.removeAttribute("data-evidence-moving"), 450);
    }
    if (next) {
      html.setAttribute("data-evidence", "");
      busy.current = true;
      try {
        const L = await load();
        setLayer(() => L);
      } catch {
        // the chunk did not arrive: never leave a receded page with no notes
        html.removeAttribute("data-evidence");
        html.removeAttribute("data-evidence-run");
        setSaid("The evidence could not load");
        busy.current = false;
        return;
      }
      busy.current = false;
    } else {
      html.removeAttribute("data-evidence");
      if (document.activeElement?.closest(".evidence-root")) btn.current?.focus();
    }
    try { sessionStorage.setItem(KEY, next ? "1" : ""); } catch {}
    setOn(next);
    setSaid(next ? "" : "Evidence off.");
  }, []);

  useEffect(() => {
    const marks = document.querySelectorAll("main [data-claim]");
    // a page with nothing to mark has no use for the switch (and must not stay receded)
    if (!marks.length) {
      document.documentElement.removeAttribute("data-evidence");
      const t = setTimeout(() => setHas(false), 0);
      return () => clearTimeout(t);
    }
    const asked = new URLSearchParams(location.search).has("evidence");
    let remembered = false;
    try { remembered = !!sessionStorage.getItem(KEY); } catch {}
    if (asked || remembered) {
      const t = setTimeout(() => set(true, true), 0);
      return () => clearTimeout(t);
    }
  }, [set]);

  // a soft navigation: the old page's cleanup cleared the flag, put it back before paint
  useLayoutEffect(() => {
    try {
      if (sessionStorage.getItem(KEY)) document.documentElement.setAttribute("data-evidence", "");
    } catch {}
  }, []);

  // a soft navigation keeps <html>: leave it clean for pages with no switch
  useEffect(
    () => () => {
      const h = document.documentElement;
      h.removeAttribute("data-evidence");
      h.removeAttribute("data-evidence-moving");
      h.removeAttribute("data-evidence-run");
    },
    [],
  );

  const onRef = useRef(on);
  useEffect(() => {
    onRef.current = on;
  }, [on]);
  useEffect(() => {
    const toggle = () => set(!onRef.current);
    window.addEventListener("evidence:toggle", toggle);
    return () => {
      window.removeEventListener("evidence:toggle", toggle);
    };
  }, [set]);

  if (!has) return null;
  return (
    <>
      <button
        ref={btn}
        type="button"
        aria-pressed={on}
        onClick={() => set(!on)}
        onPointerEnter={() => void load()}
        onFocus={() => void load()}
        className="evidence-switch tap items-center gap-2 border border-border px-2.5 py-1.5 text-sm text-text-muted transition-colors hover:border-border-strong hover:text-text"
      >
        <span aria-hidden data-glyph className="size-2 rounded-[2px]" />
        <span>Evidence</span>
      </button>
      <span className="sr-only" aria-live="polite">{said}</span>
      {Layer && <Layer on={on} onFirstFocus={() => {}} switchRef={btn} />}
    </>
  );
}
