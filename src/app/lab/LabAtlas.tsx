"use client";

import { useEffect, useRef, useState } from "react";
import type { LabPalette, LabView } from "@/lib/atlas/lab-scene";

export type Callout = { text: string; lon: number; lat: number; liftM?: number; accent?: boolean; dx?: number; dy?: number };

/** One still of the atlas for the laboratory, with named places and leader lines. */
export function LabAtlas({
  view,
  palette,
  sun = "2026-12-10T14:00:00Z",
  callouts = [],
  className = "",
  labelClass = "",
}: {
  view: LabView;
  palette: LabPalette;
  sun?: string;
  callouts?: Callout[];
  className?: string;
  labelClass?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [pts, setPts] = useState<{ x: number; y: number }[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    let disposed = false;
    let atlas: Awaited<ReturnType<typeof import("@/lib/atlas/lab-scene").createLabAtlas>> | undefined;
    let ro: ResizeObserver | undefined;
    const q = new URLSearchParams(window.location.search).get("sun");
    import("@/lib/atlas/lab-scene").then(async ({ createLabAtlas }) => {
      if (!canvas.current || !host.current) return;
      atlas = await createLabAtlas(canvas.current, view, palette, new Date(q ?? sun));
      if (disposed) return atlas.dispose();
      const draw = () => {
        const r = host.current!.getBoundingClientRect();
        atlas!.render(r.width, r.height);
        setSize({ w: r.width, h: r.height });
        setPts(callouts.map((c) => atlas!.screenOf(c.lon, c.lat, c.liftM ?? 0, r.width, r.height)));
        host.current!.dataset.ready = "true";
      };
      draw();
      ro = new ResizeObserver(draw);
      ro.observe(host.current);
    });
    return () => {
      disposed = true;
      ro?.disconnect();
      atlas?.dispose();
    };
    // the view and palette are fixed per page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={host} className={`relative overflow-hidden ${className}`}>
      <canvas ref={canvas} aria-hidden className="absolute inset-0 block size-full" />
      {size.w > 0 && (
        <svg aria-hidden className="pointer-events-none absolute inset-0" width={size.w} height={size.h}>
          {callouts.map((c, i) => {
            const p = pts[i];
            if (!p) return null;
            const tx = p.x + (c.dx ?? 40);
            const ty = p.y + (c.dy ?? -70);
            return (
              <g key={c.text} className={c.accent ? "lab-callout-accent" : "lab-callout"}>
                <line x1={p.x} y1={p.y} x2={tx} y2={ty} strokeWidth={1} />
                <circle cx={p.x} cy={p.y} r={3} />
              </g>
            );
          })}
        </svg>
      )}
      {callouts.map((c, i) => {
        const p = pts[i];
        if (!p) return null;
        const tx = p.x + (c.dx ?? 40);
        const ty = p.y + (c.dy ?? -70);
        const left = (c.dx ?? 40) < 0;
        return (
          <span
            key={c.text}
            className={`pointer-events-none absolute whitespace-nowrap ${labelClass}`}
            style={{ left: tx, top: ty, transform: `translate(${left ? "calc(-100% - 6px)" : "6px"}, -50%)` }}
          >
            {c.text}
          </span>
        );
      })}
    </div>
  );
}
