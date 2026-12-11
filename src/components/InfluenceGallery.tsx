"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { influences } from "@/lib/influences";
import { byBirth } from "@/lib/influence-dates";
import type { InfluencesHandle } from "@/lib/influences-scene";

const born = byBirth(influences);

/** The appendix leaves the night for good; the bars that follow the zone under them check on scroll. */
function toPaper() {
  document.querySelector("[data-cave-zone]")?.classList.remove("zone-night");
  window.dispatchEvent(new Event("scroll"));
}

const ACTS = [
  { at: 0, label: "The cave" },
  { at: 0.38, label: "The fire" },
  { at: 0.74, label: "The machine" },
];
// the last 8% of the track is the walk out of the cave into daylight
const EXIT = 0.92;

/** The appendix's figures as Plato's cave and Turing's machine, on wide screens
 *  with motion and WebGL. Everywhere else (a phone, reduced motion, no WebGL,
 *  print) the static map below stands, and it is what the server renders: the
 *  scene replaces it only once it is ready, before the reader reaches it. */
export function InfluenceGallery({ children }: { children: ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const api = useRef<InfluencesHandle | null>(null);
  const [on, setOn] = useState(false);
  const [act, setAct] = useState(0);
  const [lit, setLit] = useState(false);
  const [reading, setReading] = useState<string | null>(null);
  const strip = useRef<HTMLElement>(null);
  const shadowLabel = useRef<HTMLSpanElement>(null);
  const fine = useRef(false);
  useEffect(() => {
    fine.current = window.matchMedia("(pointer: fine)").matches;
  }, []);
  const ndc = (e: React.PointerEvent<HTMLElement> | React.MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1] as const;
  };
  // the strip follows the tape head: the figure being read stays in view
  useEffect(() => {
    const nav = strip.current;
    const el = reading ? nav?.querySelector<HTMLElement>(`[data-id="${reading}"]`) : null;
    if (nav && el) nav.scrollTo({ left: el.offsetLeft - nav.clientWidth / 2 + el.offsetWidth / 2, behavior: "smooth" });
  }, [reading]);
  const [open, setOpenState] = useState<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const setOpen = (id: string | null) => {
    if (id) {
      opener.current = document.activeElement as HTMLElement | null;
      // the canvas goes inert under the dialog: release the fire, the near card and the label now
      api.current?.setPointer(null);
      api.current?.focus(null);
      if (shadowLabel.current) shadowLabel.current.hidden = true;
    }
    setOpenState(id);
  };

  // a new act starts clean: no card kept close by a chip focused in another act,
  // and the shadow's label belongs to the cave alone
  useEffect(() => {
    api.current?.focus(null);
    if (shadowLabel.current && act !== 0) shadowLabel.current.hidden = true;
  }, [act]);

  // decide, then wait until the section is near. No scene, no cave: the appendix
  // is the record, on paper, all at once (and so is a scene that fails to load)
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1024px)").matches;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const anchor = document.getElementById("appendix");
    // the WebGL probe blocks on the GPU process: only where the cave could run at all
    if (!wide || still || !anchor || !document.createElement("canvas").getContext("webgl2")) return toPaper();
    const io = new IntersectionObserver(
      (e) => {
        if (!e[0].isIntersecting) return;
        io.disconnect();
        setOn(true);
      },
      { rootMargin: "1600px 0px" },
    );
    io.observe(anchor);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!on) return;
    let disposed = false;
    const zone = track.current!;
    const css = getComputedStyle(zone);
    const tok = (n: string) => css.getPropertyValue(n).trim();
    // the paper register is the document's own (:root), outside every night zone
    const root = getComputedStyle(document.documentElement);
    const sheet = (n: string) => root.getPropertyValue(n).trim();
    const pal = { bg: tok("--bg"), ink: tok("--text"), accent: tok("--accent"), paper: tok("--text"), wall: tok("--cave-wall"), fire: tok("--cave-fire"), sky: tok("--cave-sky"), stone: tok("--cave-stone"), museum: tok("--cave-museum"), day: sheet("--bg"), dayWall: sheet("--bg-inset"), dayInk: sheet("--text") };
    const fontOf = (sel: string) => getComputedStyle(document.querySelector(sel) ?? document.body).fontFamily;
    const fonts = { serif: fontOf(".font-serif"), mono: fontOf(".font-mono") };
    const progress = () => {
      const r = zone.getBoundingClientRect();
      return Math.min(1, Math.max(0, -r.top / (r.height - window.innerHeight)));
    };
    const onScroll = () => {
      const p = progress();
      api.current?.setProgress(p);
      setAct(ACTS.reduce((k, a, i) => (p >= a.at ? i : k), 0));
      // the light grows over the exit (no reduced-motion branch: the scene never mounts then)
      const k = Math.min(1, Math.max(0, (p - EXIT) / (1 - EXIT)));
      api.current?.setDaylight(k);
      // past half-light the appendix is on paper: the chrome over the scene (rail,
      // readout, strip) and the map below; back before it, night again
      setLit(k > 0.5);
    };
    const onResize = () => api.current?.setSize(window.innerWidth, window.innerHeight);
    import("@/lib/influences-scene").then(async ({ createInfluences }) => {
      await document.fonts.ready;
      if (disposed || !canvas.current) return;
      const a = await createInfluences(canvas.current, pal, fonts, setReading);
      if (disposed) return a.dispose();
      api.current = a;
      onResize();
      onScroll();
    }).catch(() => {
      // chunk or WebGL failure: the static map stands alone, on paper
      setOn(false);
      toPaper();
    });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      disposed = true;
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      api.current?.dispose();
      api.current = null;
    };
  }, [on]);

  // the walk out: the appendix's zone (the track's chrome, the map below) turns to paper.
  // The scene read its colours at mount, under the night, so it is not affected.
  useEffect(() => {
    const zone = track.current?.closest("[data-cave-zone]");
    if (!zone || !lit) return;
    // the bars that follow the zone under them check on scroll: tell them now
    const flip = (night: boolean) => {
      zone.classList.toggle("zone-night", night);
      window.dispatchEvent(new Event("scroll"));
    };
    flip(false);
    return () => flip(true);
  }, [lit]);

  /** Scrolls the window so the track stands just inside the act that starts at `at`. */
  const jumpTo = (at: number) => {
    const t = track.current;
    if (!t) return;
    const top = t.getBoundingClientRect().top + window.scrollY;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: top + (at + 0.02) * (t.offsetHeight - window.innerHeight), behavior: reduced ? "auto" : "smooth" });
  };

  // Escape closes the figure; focus goes back to whatever opened it
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", k);
    return () => {
      window.removeEventListener("keydown", k);
      opener.current?.focus({ preventScroll: true });
    };
  }, [open]);

  const fig = influences.find((f) => f.id === open);
  const now = influences.find((f) => f.id === reading);

  return (
    <>
      {on && (
        <div ref={track} className="no-print relative -mx-5 sm:-mx-10" style={{ height: "640vh" }}>
          <div className="sticky top-0 h-[100svh] w-full overflow-hidden">
            <canvas
              ref={canvas}
              inert={!!open}
              aria-hidden
              className="block size-full"
              onClick={(e) => {
                // a shadow has no name: only a figure (Act II on) opens
                const hit = api.current?.pick(...ndc(e));
                if (hit?.act === 2) setOpen(hit.id);
              }}
              onPointerMove={(e) => {
                const s = api.current;
                if (!s || !fine.current) return;
                const [nx, ny] = ndc(e);
                s.setPointer(nx, ny);
                const hit = s.pick(nx, ny);
                e.currentTarget.style.cursor = hit?.act === 2 ? "pointer" : "";
                const l = shadowLabel.current!;
                l.hidden = hit?.act !== 1;
                const r = e.currentTarget.getBoundingClientRect();
                l.style.transform = `translate(${e.clientX - r.left + 14}px, ${e.clientY - r.top + 10}px)`;
              }}
              onPointerLeave={() => {
                api.current?.setPointer(null);
                shadowLabel.current!.hidden = true;
              }}
            />
            {/* in the cave the prisoners see only shadows: never a name */}
            <span ref={shadowLabel} hidden aria-hidden className="mono-label pointer-events-none absolute left-0 top-0 text-text">
              a shadow
            </span>
            {/* the cave opens on Plato's own line, and on why the shadows blur */}
            {act === 0 && (
              <figure className="pointer-events-none absolute left-64 top-36 max-w-xl">
                <blockquote className="t-section font-serif italic">
                  “To them, I said, the truth would be literally nothing but the shadows of the images.”
                </blockquote>
                <figcaption className="mono-label mt-3">Plato, Republic VII, 515c · tr. Benjamin Jowett</figcaption>
                <p className="mt-4 text-sm text-text-muted">The shadows are blurred on purpose: it is all the prisoners have.</p>
              </figure>
            )}
            {/* the three acts, a rail the reader can also travel by; it runs along the top
                right, the band no act stages anything in (Plato's line starts below it), so no
                card or bust passes under it */}
            <nav inert={!!open} aria-label="Acts" className="absolute right-10 top-24">
              <ol className="flex gap-6">
                {ACTS.map((a, i) => (
                  <li key={a.label}>
                    <button
                      type="button"
                      aria-current={act === i ? "step" : undefined}
                      onClick={() => jumpTo(a.at)}
                      className={`mono-label border-l-2 pl-3 ${act === i ? "border-accent text-text!" : "border-border text-text-muted!"}`}
                    >
                      {["I", "II", "III"][i]} · {a.label}
                    </button>
                  </li>
                ))}
              </ol>
            </nav>
            {now && (
              <button
                inert={!!open}
                onClick={() => setOpen(now.id)}
                className="absolute bottom-24 left-1/2 -translate-x-1/2 bg-bg/85 px-4 py-2 text-left"
              >
                <span className="mono-label block">Reading</span>
                <span className="font-serif text-3xl text-text">{now.name}</span>
                <span className="mono-label ml-3">{now.dates}</span>
              </button>
            )}
            <nav ref={strip} inert={!!open} aria-label="Every figure, in the order they were born" className="absolute inset-x-10 bottom-6 flex gap-1 overflow-x-auto pb-1">
              {born.map((f, i) => (
                <button
                  key={f.id}
                  onClick={() => setOpen(f.id)}
                  // the keyboard's hover: in Act II the focused figure comes close
                  onFocus={(e) => e.currentTarget.matches(":focus-visible") && api.current?.focus(i)}
                  onBlur={() => api.current?.focus(null)}
                  data-id={f.id}
                  aria-current={f.id === reading ? "true" : undefined}
                  className={`mono-label inline-flex min-h-8 shrink-0 items-center px-2 hover:text-text ${
                    f.id === reading ? "bg-accent text-bg!" : "bg-bg-elevated/90"
                  }`}
                >
                  {f.name.split(" ").slice(-1)[0]}
                </button>
              ))}
            </nav>
            {fig && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label={fig.name}
                className="absolute top-20 bottom-6 right-6 w-[min(30rem,calc(100%-3rem))] overflow-y-auto bg-bg-elevated p-8 shadow-2xl"
              >
                <button onClick={() => setOpen(null)} className="mono-label float-right min-h-11 hover:text-text" autoFocus>
                  Close
                </button>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/portraits/web800/${fig.id}.webp`} srcSet={`/portraits/web/${fig.id}.webp 400w, /portraits/web800/${fig.id}.webp 800w`} sizes="(min-width: 1024px) 28rem, 100vw" alt={`Engraving of ${fig.name}`} className="mt-10 w-full" />
                <p className="t-title mt-6">{fig.name}</p>
                <p className="mono-label mt-3">{fig.dates}</p>
                <p className="t-body mt-5 text-text-muted">{fig.note}</p>
                {fig.read && (
                  <>
                    <p className="mono-label mt-7">Read</p>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-text-muted">
                      {fig.read.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      {children}
    </>
  );
}
