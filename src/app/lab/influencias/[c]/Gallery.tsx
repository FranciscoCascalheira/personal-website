"use client";

import { useEffect, useRef, useState } from "react";
import { influences } from "@/lib/influences";
import type { Mode, Pal } from "@/lib/influences-lab";

const PALS: Record<string, Pal> = {
  night: { bg: "#120d08", ink: "#f3ecdc", accent: "#e8ae45", paper: "#f4efe3", wall: "#3a2d1f", fog: "#120d08" },
  paper: { bg: "#efe7d6", ink: "#16110a", accent: "#9a5f09", paper: "#f7f2e6", wall: "#d9ccb0", fog: "#efe7d6" },
};

/** The scroll drives the scene; a click or the keyboard index opens a figure. */
export function Gallery({ mode, pal = "night" }: { mode: Mode; pal?: "night" | "paper" }) {
  const track = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const api = useRef<Awaited<ReturnType<typeof import("@/lib/influences-lab").createInfluences>> | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    const which = pal;
    let disposed = false;
    const serif = getComputedStyle(document.querySelector(".font-serif") ?? document.body).fontFamily;
    const mono = getComputedStyle(document.querySelector(".font-mono") ?? document.body).fontFamily;
    const onScroll = () => {
      const el = track.current;
      if (!el || !api.current) return;
      const r = el.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / (r.height - window.innerHeight)));
      api.current.setProgress(p);
    };
    const onResize = () => api.current?.setSize(window.innerWidth, window.innerHeight);
    import("@/lib/influences-lab").then(async ({ createInfluences }) => {
      await document.fonts.ready;
      const a = await createInfluences(canvas.current!, mode, PALS[which], { serif, mono });
      if (disposed) return a.dispose();
      api.current = a;
      onResize();
      onScroll();
      track.current!.dataset.ready = "true";
    });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      disposed = true;
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      api.current?.dispose();
    };
  }, [mode, pal]);

  const fig = influences.find((f) => f.id === open);
  return (
    <div ref={track} className="relative" style={{ height: "700vh" }}>
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden">
        <canvas
          ref={canvas}
          aria-hidden
          className="block size-full cursor-pointer"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const id = api.current?.pick(e.clientX - r.left, e.clientY - r.top);
            if (id) setOpen(id);
          }}
        />
        <nav aria-label="Figures" className="absolute bottom-4 left-4 right-4 flex gap-1 overflow-x-auto pb-1">
          {influences.map((f) => (
            <button
              key={f.id}
              onClick={() => setOpen(f.id)}
              className={`shrink-0 px-2 py-1 font-mono text-[0.72rem] uppercase tracking-wider ${pal === "night" ? "bg-[#1b150e] text-[#c2b79f]" : "bg-[#e6dcc6] text-[#3e3628]"}`}
            >
              {f.name.split(" ").slice(-1)[0]}
            </button>
          ))}
        </nav>
        {fig && (
          <div role="dialog" aria-modal="true" aria-label={fig.name} className="absolute inset-y-6 right-6 w-[min(30rem,calc(100%-3rem))] overflow-y-auto bg-[#f4efe3] p-7 text-[#3e3628] shadow-2xl">
            <button onClick={() => setOpen(null)} className="float-right font-mono text-sm uppercase" autoFocus>
              Close
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/portraits/${fig.id}-l1.png`} alt={`Engraving of ${fig.name}`} className="mt-8 w-full mix-blend-multiply" />
            <p className="mt-4 font-serif text-4xl leading-none text-[#16110a]">{fig.name}</p>
            <p className="mt-2 font-mono text-xs uppercase tracking-widest">{fig.dates}</p>
            <p className="mt-5 text-lg leading-relaxed">{fig.note}</p>
            {fig.read && (
              <>
                <p className="mt-6 font-mono text-xs uppercase tracking-widest">Read</p>
                <ul className="mt-2 list-disc pl-5">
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
  );
}
