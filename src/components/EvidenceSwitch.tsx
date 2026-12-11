"use client";
import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";

type LayerProps = { on: boolean; onFirstFocus: () => void; switchRef: React.RefObject<HTMLButtonElement | null> };
const KEY = "evidence";
const load = () => import("./EvidenceLayer").then((m) => m.EvidenceLayer);

/** "Show the evidence": the button, the E key, and the html flag the CSS reads.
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
    if (!quiet) {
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
    marks.forEach((el, i) => el.setAttribute("data-mark", String(i + 1)));
    // a page with nothing to mark has no use for the switch
    if (!marks.length) {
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

  // a soft navigation keeps <html>: leave it clean for pages with no switch
  useEffect(
    () => () => {
      const h = document.documentElement;
      h.removeAttribute("data-evidence");
      h.removeAttribute("data-evidence-moving");
    },
    [],
  );

  const onRef = useRef(on);
  useEffect(() => {
    onRef.current = on;
  }, [on]);
  useEffect(() => {
    const toggle = () => set(!onRef.current);
    const key = (e: KeyboardEvent) => {
      if (!document.querySelector("main [data-claim]")) return;
      if (e.key.toLowerCase() !== "e" || e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      if ((e.target as HTMLElement | null)?.closest("input, textarea, select, [contenteditable], [role=dialog], dialog")) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", key);
    window.addEventListener("evidence:toggle", toggle);
    return () => {
      window.removeEventListener("keydown", key);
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
        aria-keyshortcuts="E"
        onClick={() => set(!on)}
        onPointerEnter={() => void load()}
        onFocus={() => void load()}
        className={`evidence-switch tap items-center gap-2 border py-1.5 pl-2.5 pr-2.5 text-sm transition-colors sm:pr-1.5 ${
          on ? "border-border-strong text-text" : "border-border text-text-muted hover:border-border-strong hover:text-text"
        }`}
      >
        <span
          aria-hidden
          className={`size-2 rounded-[2px] ${on ? "bg-accent" : "border border-current"}`}
        />
        <span>Evidence</span>
        <kbd className="hidden border border-border bg-bg px-1.5 py-0.5 font-mono text-[11px] tracking-wide text-text-faint sm:inline">
          E
        </kbd>
      </button>
      <span className="sr-only" aria-live="polite">{said}</span>
      {Layer && <Layer on={on} onFirstFocus={() => {}} switchRef={btn} />}
    </>
  );
}
