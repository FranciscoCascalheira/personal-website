"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { AtlasHandle, Readout } from "@/lib/atlas/scene";
import { isWide, REDUCED_QUERY, WIDE_QUERY } from "@/lib/screen";

type ClaimOpts = {
  /** the page's scroll progress, re-read on every scroll and relayout */
  progress?: () => number;
  /** a case cover's lift of the atlas's light, 0 (the home's) by default */
  lift?: number;
  /** a fixed station: the atlas flies there once */
  station?: number;
  onReadout?: (r: Readout) => void;
  /** the frame's mask for a frame the scene drew, where the claim changes it */
  maskFor?: (r: Readout) => string;
  /** true once the atlas is on screen for this claim; false if it stood down */
  onLive?: (live: boolean) => void;
};
type Claim = ClaimOpts & { slot: HTMLElement; pinned: boolean };
/** A claim's lift of the light; `?lift=1.2` forces it for a capture (scripts/atlas-stills.mjs). */
const liftOf = (c: { lift?: number }) => {
  const q = Number(new URLSearchParams(location.search).get("lift"));
  return q > 0 ? q : (c.lift ?? 0);
};

type Ctx = { claim(slot: HTMLElement, o: ClaimOpts): () => void; live: boolean };

const AtlasCtx = createContext<Ctx | null>(null);
export const useAtlas = () => useContext(AtlasCtx);

const HIDE_MS = 1000;
const DISPOSE_MS = 30_000;

/** Inside a fixed or sticky box the slot stands still on screen, so the frame
 *  is fixed too; anywhere else it scrolls with the page, so the frame does. */
const isPinned = (el: HTMLElement) => {
  for (let e: HTMLElement | null = el; e; e = e.parentElement) {
    const p = getComputedStyle(e).position;
    if (p === "fixed" || p === "sticky") return true;
  }
  return false;
};

/** One atlas for the whole site, kept across client navigations. A page that
 *  wants it claims it with a slot (an empty box in its layout); the canvas
 *  lives in a single frame here that follows the slot's rect. The home claims
 *  it with its scroll progress, a case page with a fixed station. The first
 *  claim mounts it, after the page is idle and only where it can run (≥1024px
 *  flies, smaller screens get the still Porto band, WebGL required). With no
 *  claim for a second the frame hides and stops drawing; after 30 s it goes.
 *  Hooks: ?atlas=on forces it past the slow-frame probe, ?sun=<ISO> fixes the
 *  sun. Three.js and the scene are only ever imported dynamically from here. */
export function AtlasHost({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const atlas = useRef<AtlasHandle | undefined>(undefined);
  const state = useRef<"idle" | "pending" | "ready" | "failed">("idle");
  const current = useRef<Claim | null>(null);
  const lastReadout = useRef<Readout | null>(null);
  // the claim's last mask as written: the style reads back normalised, so it cannot be compared
  const lastMask = useRef("");
  const timers = useRef<{ hide?: number; dispose?: number }>({});
  const [live, setLive] = useState(false);
  const liveRef = useRef(false);
  const env = useRef<{ reduced: MediaQueryList; flights: boolean; forced: boolean } | null>(null);
  const tick = useRef(0);
  // bumped on every new mount and on teardown: a mount that outlived its turn drops itself
  const gen = useRef({ n: 0 });
  // the next progress sync cuts instead of flying: set on arrival and on the
  // first frame, so a reload deep in the page does not fly there from Porto
  const cutNext = useRef(false);

  const follow = useCallback(() => {
    const c = current.current;
    const f = frame.current;
    if (!c || !f) return;
    const r = c.slot.getBoundingClientRect();
    const dy = c.pinned ? 0 : window.scrollY;
    const dx = c.pinned ? 0 : window.scrollX;
    f.style.position = c.pinned ? "fixed" : "absolute";
    f.style.left = `${r.left + dx}px`;
    f.style.top = `${r.top + dy}px`;
    f.style.width = `${r.width}px`;
    f.style.height = `${r.height}px`;
  }, []);

  /** Read the claim's progress now and hand it to the atlas. */
  const sync = useCallback(() => {
    const c = current.current;
    // read the layout before writing the frame's rect
    const p = c?.progress?.();
    follow();
    if (p == null || !atlas.current || !env.current) return;
    const cut = cutNext.current;
    cutNext.current = false;
    // reduced motion: no flight, the atlas cuts to the station in view
    atlas.current.setProgress(env.current.reduced.matches ? Math.round(p) : p, cut);
  }, [follow]);

  const onScroll = useCallback(() => {
    if (tick.current) return;
    tick.current = requestAnimationFrame(() => {
      tick.current = 0;
      sync();
    });
  }, [sync]);

  /** Arrive: a station claim flies there once; a progress claim reads the scroll. */
  const arrive = useCallback(() => {
    const c = current.current;
    const a = atlas.current;
    if (!c || !a || !env.current) return;
    follow();
    a.setLift(liftOf(c));
    if (c.station != null) {
      if (env.current.reduced.matches) a.setProgress(c.station);
      else a.goto(c.station);
    } else {
      cutNext.current = true;
      sync();
    }
  }, [follow, sync]);

  const show = useCallback((on: boolean) => {
    const f = frame.current;
    if (f) f.style.visibility = on ? "visible" : "hidden";
    atlas.current?.setVisible(on);
  }, []);

  const standDown = useCallback(() => {
    atlas.current?.dispose();
    atlas.current = undefined;
    state.current = "failed";
    liveRef.current = false;
    setLive(false);
    show(false);
    current.current?.onLive?.(false);
  }, [show]);

  const mount = useCallback(() => {
    if (state.current !== "idle") return;
    const f = frame.current;
    const c = current.current;
    if (!f || !c) return;
    const q = new URLSearchParams(window.location.search);
    const forced = q.get("atlas") === "on";
    const reduced = window.matchMedia(REDUCED_QUERY);
    // any wide screen flies (a tablet in landscape too)
    const flights = isWide();
    env.current = { reduced, flights, forced };
    state.current = "pending";
    const mine = ++gen.current.n;
    const stale = () => state.current !== "pending" || gen.current.n !== mine;
    const sun = q.get("sun");

    const start = async () => {
      // no WebGL probe here: creating a context on the main thread blocks on the
      // GPU process (~700 ms on a slow phone). The scene tries its own context,
      // in the worker where there is one, and mountAtlas returns nothing without it.
      try {
        const mod = await import("@/lib/atlas/mount");
        if (stale()) return;
        follow();
        const first = current.current?.progress?.() ?? current.current?.station ?? 0;
        const a = await mod.mountAtlas(f, {
          progress: reduced.matches ? Math.round(first) : first,
          lift: current.current ? liftOf(current.current) : 0,
          now: sun ? new Date(sun) : undefined,
          // with no flights nothing moves after the first frame, so draw just that one
          still: reduced.matches || !flights,
          solo: !flights,
          onReadout: (r) => {
            if (gen.current.n !== mine) return;
            lastReadout.current = r;
            const mask = current.current?.maskFor?.(r);
            if (mask && mask !== lastMask.current) f.style.maskImage = lastMask.current = mask;
            current.current?.onReadout?.(r);
          },
          onFirstFrame: () => {
            if (gen.current.n !== mine) return;
            liveRef.current = true;
            cutNext.current = true;
            setLive(true);
            f.style.opacity = "1";
            current.current?.onLive?.(true);
          },
          onSlow: () => {
            if (forced || !flights || gen.current.n !== mine) return;
            standDown();
          },
        });
        if (stale()) return a?.dispose();
        if (!a) return standDown();
        atlas.current = a;
        state.current = "ready";
        // the layout may have moved while the atlas loaded, with no scroll to say so
        if (current.current) arrive();
        else show(false);
      } catch (err) {
        state.current = "failed";
        if (process.env.NODE_ENV !== "production") console.warn("atlas failed to mount:", err);
      }
    };
    if (typeof window.requestIdleCallback === "function")
      window.requestIdleCallback(start, { timeout: 1500 });
    else setTimeout(start, 400);
  }, [arrive, follow, show, standDown]);

  /** Put the frame on a claim's slot and wake the atlas for it. */
  const attach = useCallback(
    (c: Claim) => {
      const f = frame.current;
      if (f) {
        // the slot says how the canvas is cut and how it fades in
        const cs = getComputedStyle(c.slot);
        f.style.maskImage = cs.maskImage;
        lastMask.current = "";
        f.style.transition = cs.transition;
      }
      follow();
      if (state.current === "failed") c.onLive?.(false);
      else {
        show(true);
        if (state.current === "idle") mount();
        else if (state.current === "ready") arrive();
      }
    },
    [arrive, follow, mount, show],
  );

  const claim = useCallback(
    (slot: HTMLElement, o: ClaimOpts) => {
      const c: Claim = { slot, pinned: isPinned(slot), ...o };
      current.current = c;
      // named only while a claim is live: a page without an atlas gets no atlas group
      if (frame.current) frame.current.style.viewTransitionName = "atlas";
      clearTimeout(timers.current.hide);
      clearTimeout(timers.current.dispose);
      attach(c);
      if (liveRef.current) {
        o.onLive?.(true);
        // a station claim is not shown the last place's readout
        if (lastReadout.current && o.station == null) o.onReadout?.(lastReadout.current);
      }
      return () => {
        if (current.current !== c) return;
        current.current = null;
        // the next page must not see this one's last readout
        lastReadout.current = null;
        // the slot is leaving with its page: the frame hides at once, so no stale
        // canvas stands over the next page; a claim within a second finds the
        // atlas still drawing, otherwise it stops, but stays for a quick return
        if (frame.current) {
          frame.current.style.visibility = "hidden";
          frame.current.style.viewTransitionName = "";
        }
        timers.current.hide = window.setTimeout(() => show(false), HIDE_MS);
        timers.current.dispose = window.setTimeout(() => {
          atlas.current?.dispose();
          atlas.current = undefined;
          if (state.current !== "failed") state.current = "idle";
          liveRef.current = false;
          setLive(false);
          if (frame.current) frame.current.style.opacity = "0";
        }, DISPOSE_MS);
      };
    },
    [attach, show],
  );

  useEffect(() => {
    // a claim made in a layout effect on the first render comes before the
    // frame's ref exists (and Strict Mode's re-run resets the state): take it up now
    if (current.current && state.current === "idle") attach(current.current);
    if (current.current && frame.current) frame.current.style.viewTransitionName = "atlas";
    const fine = window.matchMedia("(pointer: fine)");
    const reduced = window.matchMedia(REDUCED_QUERY);
    const onPointer = (e: PointerEvent) => {
      if (!current.current || !env.current?.flights || !fine.matches) return;
      atlas.current?.setPointer(
        (e.clientX / window.innerWidth) * 2 - 1,
        (e.clientY / window.innerHeight) * 2 - 1,
      );
    };
    // turning reduced motion on mid-visit stands the atlas down to the plate
    const onMotion = () => {
      if (reduced.matches && !env.current?.forced && state.current !== "idle") standDown();
    };
    // the atlas fixes `flights` and `solo` when it mounts: a window that crosses
    // the width where they change (a resize, a tablet turned over) gets a new
    // atlas, not the old one's still frame. A stood-down atlas stays down.
    const wide = window.matchMedia(WIDE_QUERY);
    const onWide = () => {
      const e = env.current;
      if (!e || e.flights === wide.matches || state.current === "failed" || state.current === "idle") return;
      atlas.current?.dispose();
      atlas.current = undefined;
      gen.current.n++;
      state.current = "idle";
      liveRef.current = false;
      setLive(false);
      env.current = null;
      if (frame.current) frame.current.style.opacity = "0";
      const c = current.current;
      // a case cover only flies where it is wide: narrowed, it gives the page its still back
      if (c && c.station != null && !wide.matches) {
        show(false);
        c.onLive?.(false);
        return;
      }
      if (c) attach(c);
    };
    wide.addEventListener("change", onWide);
    // progress is read from the layout, and the layout moves without a scroll
    // (the live atlas turns the plate's grid into tall panels)
    const relayout = new ResizeObserver(onScroll);
    relayout.observe(document.documentElement);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("pointermove", onPointer, { passive: true });
    reduced.addEventListener("change", onMotion);
    const t = timers.current;
    const g = gen.current;
    return () => {
      relayout.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("pointermove", onPointer);
      reduced.removeEventListener("change", onMotion);
      wide.removeEventListener("change", onWide);
      cancelAnimationFrame(tick.current);
      clearTimeout(t.hide);
      clearTimeout(t.dispose);
      atlas.current?.dispose();
      atlas.current = undefined;
      state.current = "idle";
      g.n++;
    };
  }, [attach, onScroll, show, standDown]);

  const value = useMemo(() => ({ claim, live }), [claim, live]);
  return (
    <AtlasCtx.Provider value={value}>
      {children}
      {/* above the stage's night, below its readout (z-[2] there); the zone
          gives the canvas its tokens, without the zone’s background */}
      <div
        ref={frame}
        aria-hidden
        data-atlas-frame
        className="zone-night no-print pointer-events-none fixed left-0 top-0 z-[1]"
        // named "atlas" while a claim holds it (claim and release set it), the frame
        // glides from the home's stage into a case's cover on a view transition
        style={{ visibility: "hidden", opacity: 0, background: "transparent" }}
      />
    </AtlasCtx.Provider>
  );
}
