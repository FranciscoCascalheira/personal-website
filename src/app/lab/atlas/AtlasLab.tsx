"use client";

import { useEffect, useRef, useState } from "react";
import type { AtlasHandle, Readout } from "@/lib/atlas/scene";

/** A bench for the atlas: full screen, a progress slider, the live readout.
 *  ?sun=<ISO time> fixes the sun; ?p=<progress> sets the start; ?still=1 is
 *  reduced motion. Not linked from anywhere; noindex. */
export function AtlasLab() {
  const host = useRef<HTMLDivElement>(null);
  const atlas = useRef<AtlasHandle | undefined>(undefined);
  const [p, setP] = useState(0);
  const [r, setR] = useState<Readout | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const sun = q.get("sun");
    const start = Number(q.get("p") ?? 0);
    let cancelled = false;
    import("@/lib/atlas/scene").then(async (m) => {
      const h = await m.mountAtlas(host.current!, {
        progress: start,
        now: sun ? new Date(sun) : undefined,
        still: q.get("still") === "1",
        onReadout: setR,
      });
      if (cancelled) h?.dispose();
      else {
        atlas.current = h;
        setP(start);
      }
    });
    const move = (e: PointerEvent) =>
      atlas.current?.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    window.addEventListener("pointermove", move);
    return () => {
      cancelled = true;
      window.removeEventListener("pointermove", move);
      atlas.current?.dispose();
    };
  }, []);

  return (
    <main className="fixed inset-0 bg-bg">
      <div ref={host} className="absolute inset-0" />
      <div className="absolute inset-x-0 bottom-0 flex items-center gap-6 border-t border-border bg-bg/90 px-6 py-3 font-mono text-xs text-text-muted">
        <input
          type="range"
          min={0}
          max={3}
          step={0.001}
          value={p}
          aria-label="Progress"
          onChange={(e) => {
            const v = Number(e.target.value);
            setP(v);
            atlas.current?.setProgress(v);
          }}
          className="w-64"
        />
        {r && (
          <span>
            {r.station.place} · {r.lat.toFixed(4)}° N {Math.abs(r.lon).toFixed(4)}° {r.lon < 0 ? "W" : "E"} · {r.widthKm.toFixed(1)} km ·
            sun {r.sun.altitude.toFixed(0)}° / {r.sun.azimuth.toFixed(0)}° · {r.at.toISOString().slice(11, 16)} UTC
          </span>
        )}
      </div>
    </main>
  );
}
