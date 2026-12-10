"use client";

import { LOCATOR, locatorXY } from "@/lib/atlas/locator";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { AtlasHandle, Readout } from "@/lib/atlas/scene";
import { BARS } from "@/lib/atlas/stations";

/** The stage the atlas stands on: the right half of the screen, fixed while
 *  the hero and the places scroll past on the left. The server renders fig. 0's
 *  SVG engraving here, so the first paint is already a finished plate and no
 *  loader ever shows. On capable clients (≥1024px, WebGL) the three.js atlas
 *  loads after the page is idle, draws over the plate, and the plate steps back
 *  once the first frame is on screen. Reduced motion cuts between stations
 *  instead of flying. Without WebGL the plate stays, in the hero only.
 *
 *  Below 1024px there are no flights: the atlas stands on Porto only, in the
 *  hero's band ([data-atlas-slot]) above the claim.
 *
 *  Progress comes from the scroll: each [data-atlas-station] panel on the left
 *  is one station, and the screen's middle line between two panels' middles is
 *  the flight between them. Hooks: ?atlas=on forces the atlas, ?sun=<ISO> fixes the
 *  sun, ?atlas=off keeps the SVG. */
export function AtlasStage({
  plate,
  children,
}: {
  plate: ReactNode;
  children: ReactNode;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  const [readout, setReadout] = useState<Readout | null>(null);
  const [band, setBand] = useState<HTMLElement | null>(null);
  // over the cover the ledger owns the bottom of the screen; the readout waits
  const [onCover, setOnCover] = useState(true);
  // the canvas width, for the scale bar (ponytail: read once at the first frame, not on resize)
  const [hostW, setHostW] = useState(0);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const forced = q.get("atlas") === "on";
    if (q.get("atlas") === "off") {
      const b = wrap.current?.querySelector<HTMLElement>("[data-atlas-band]");
      if (b) b.style.display = "none";
      return;
    }
    const wide = window.matchMedia("(min-width: 1024px)");
    const fine = window.matchMedia("(pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const slot = wide.matches
      ? null
      : (wrap.current?.querySelector<HTMLElement>("[data-atlas-slot]") ?? null);
    const bandEl = slot?.parentElement ?? null;
    const target = wide.matches ? host.current : slot;
    // any wide screen flies (a tablet in landscape too); only a fine pointer tilts
    const flights = wide.matches;
    const standDown = () => {
      if (bandEl) bandEl.style.display = "none";
    };
    const probe = document.createElement("canvas");
    if (!target || !(probe.getContext("webgl2") || probe.getContext("webgl")))
      return standDown();
    setBand(bandEl);

    let atlas: AtlasHandle | undefined;
    let cancelled = false;
    let frame = 0;
    let idle: number | undefined;
    const sun = q.get("sun");

    const progressNow = () => {
      if (!flights) return 0;
      const panels = wrap.current?.querySelectorAll<HTMLElement>(
        "[data-atlas-station]",
      );
      if (!panels || panels.length === 0) return 0;
      const mid = window.innerHeight / 2;
      const c = Array.from(panels, (el) => {
        const r = el.getBoundingClientRect();
        return r.top + r.height / 2;
      });
      if (mid <= c[0]) return 0;
      for (let i = 0; i < c.length - 1; i++) {
        if (mid < c[i + 1]) return i + (mid - c[i]) / (c[i + 1] - c[i]);
      }
      return c.length - 1;
    };
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setOnCover(progressNow() < 0.5);
        // reduced motion: no flight, the atlas cuts to the station in view
        atlas?.setProgress(
          reduced.matches ? Math.round(progressNow()) : progressNow(),
        );
      });
    };
    const onPointer = (e: PointerEvent) =>
      atlas?.setPointer(
        (e.clientX / window.innerWidth) * 2 - 1,
        (e.clientY / window.innerHeight) * 2 - 1,
      );

    const start = async () => {
      try {
        const mod = await import("@/lib/atlas/mount");
        if (cancelled || !target.isConnected) return;
        atlas = await mod.mountAtlas(target, {
          progress: reduced.matches ? Math.round(progressNow()) : progressNow(),
          now: sun ? new Date(sun) : undefined,
          // with no flights nothing moves after the first frame, so draw just that one
          still: reduced.matches || !flights,
          solo: !flights,
          onReadout: setReadout,
          onFirstFrame: () => {
            setLive(true);
            setHostW(target.clientWidth);
            if (slot) slot.style.opacity = "1";
          },
          onSlow: () => {
            if (forced || !flights) return;
            atlas?.dispose();
            atlas = undefined;
            setLive(false);
            standDown();
          },
        });
        if (!atlas) standDown();
        if (cancelled) atlas?.dispose();
        else onScroll();
      } catch (err) {
        if (process.env.NODE_ENV !== "production")
          console.warn("atlas failed to mount:", err);
      }
    };
    if (typeof window.requestIdleCallback === "function")
      idle = window.requestIdleCallback(start, { timeout: 1500 });
    else idle = setTimeout(start, 400) as unknown as number;

    window.addEventListener("scroll", onScroll, { passive: true });
    // progress is read from the layout, and the layout moves without a scroll:
    // the live atlas turns the plate's grid into tall panels, so a reload deep
    // in the page would keep the progress read from the old layout
    const relayout = new ResizeObserver(onScroll);
    if (wrap.current) relayout.observe(wrap.current);
    if (flights && fine.matches)
      window.addEventListener("pointermove", onPointer, { passive: true });
    // turning reduced motion on mid-visit stands the atlas down to the plate
    const onMotion = () => {
      if (reduced.matches && !forced) {
        atlas?.dispose();
        atlas = undefined;
        setLive(false);
        standDown();
      }
    };
    reduced.addEventListener("change", onMotion);
    return () => {
      cancelled = true;
      if (idle !== undefined) {
        if (typeof window.cancelIdleCallback === "function")
          window.cancelIdleCallback(idle);
        clearTimeout(idle);
      }
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      relayout.disconnect();
      window.removeEventListener("pointermove", onPointer);
      reduced.removeEventListener("change", onMotion);
      atlas?.dispose();
    };
  }, []);

  return (
    <div
      ref={wrap}
      className="atlas-stage zone-night relative"
      data-live={live || undefined}
    >
      <div
        aria-hidden={live}
        className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 lg:block"
      >
        {/* fig. 0 belongs to the hero only: it scrolls away with it, so where
            the atlas cannot fly no panel stands beside a picture of Porto */}
        <div className="absolute inset-x-0 top-0 h-screen">
          <div
            className="atlas-plate absolute inset-x-8 top-1/2 -translate-y-1/2"
            data-live={live || undefined}
            style={{
              opacity: live ? 0 : 1,
              transition: "opacity 0.45s var(--ease-press)",
            }}
          >
            {plate}
          </div>
        </div>
        <div className="sticky top-0 h-screen">
          <div
            ref={host}
            className="absolute left-0 right-10 top-16 bottom-36"
            // one oval fade for relief and line work alike, so no stroke is cut by the canvas edge
            style={{
              maskImage: "radial-gradient(closest-side, #000 72%, transparent)",
            }}
          />
          {live && readout && !onCover && (
            <AtlasReadout r={readout} px={hostW} />
          )}
        </div>
      </div>
      {children}
      {live &&
        readout &&
        band &&
        createPortal(<AtlasReadout r={readout} compact />, band)}
    </div>
  );
}

/** What else is on screen at each station, and whose it is. */
const credits: Record<Readout["station"]["id"], string> = {
  porto:
    "Water, buildings and streets: © OpenStreetMap contributors. Parishes: CAOP 2025, DGT.",
  alges:
    "Water, buildings, streets and venue: © OpenStreetMap contributors. Plan: the UniSpot case study.",
  luxembourg: "Outlines: Natural Earth.",
  feup: "Buildings and streets: © OpenStreetMap contributors. Parishes: CAOP 2025, DGT.",
};

const deg = (v: number, pos: string, neg: string) =>
  `${Math.abs(v).toFixed(4)}° ${v >= 0 ? pos : neg}`;

/** The instrument strip: what produced the image on screen, live. */
/** The longest round length that fits in about 120 px at this scale. */
function scaleBar(widthKm: number, px: number) {
  const perKm = px / widthKm;
  const steps = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50];
  const km = [...steps].reverse().find((k) => k * perKm <= 120) ?? steps[0];
  return { km, len: km * perKm, label: km < 1 ? `${km * 1000} m` : `${km} km` };
}

/** Where on the continent the camera is: a small sheet of Europe's south-west with the point. */
function Locator({ lon, lat }: { lon: number; lat: number }) {
  const p = locatorXY(lon, lat);
  return (
    <svg
      viewBox={`0 0 ${LOCATOR.w} ${LOCATOR.h}`}
      className="h-20 w-auto shrink-0"
      aria-hidden
    >
      <path
        d={LOCATOR.d}
        fill="none"
        stroke="currentColor"
        strokeWidth="0.6"
        className="text-text-faint"
      />
      <circle cx={p.x} cy={p.y} r="2.6" className="fill-accent" />
    </svg>
  );
}

// the hour is already Lisbon local, so it is formatted as if it were UTC
const clockFmt = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const festivalClock = (h: string) => clockFmt.format(new Date(h + ":00:00Z")).replace(",", "");

function AtlasReadout({
  r,
  compact = false,
  px = 0,
}: {
  r: Readout;
  compact?: boolean;
  px?: number;
}) {
  const time = r.at.toISOString().slice(11, 16);
  const sun =
    r.sun.altitude > 0
      ? `sun ${r.sun.altitude.toFixed(0)}° high, bearing ${r.sun.azimuth.toFixed(0)}°, at ${time} UTC`
      : `sun below the horizon at ${time} UTC; lit from the north‑west`;
  if (compact)
    return (
      <p className="mono-label absolute inset-x-0 -bottom-1 flex translate-y-full flex-wrap gap-x-3 gap-y-1">
        <span className="text-text">{r.station.place}</span>
        <span>{deg(r.lat, "N", "S")}</span>
        <span>{deg(r.lon, "E", "W")}</span>
      </p>
    );
  const bar = px > 0 ? scaleBar(r.widthKm, px) : null;
  return (
    <div className="absolute bottom-6 left-8 right-10 flex items-end gap-6 border-t border-border pt-3">
      <Locator lon={r.lon} lat={r.lat} />
      <div className="min-w-0 flex-1">
        {bar ? (
          <p className="mono-label mb-2 flex items-center gap-2">
            <span
              aria-hidden
              className="block h-1.5 border-x border-b border-text"
              style={{ width: bar.len }}
            />
            {bar.label}
          </p>
        ) : null}
        <p className="mono-label flex flex-wrap gap-x-4 gap-y-1">
          <span className="text-text">{r.station.place}</span>
          <span>{deg(r.lat, "N", "S")}</span>
          <span>{deg(r.lon, "E", "W")}</span>
          <span>
            {r.widthKm < 10 ? r.widthKm.toFixed(1) : r.widthKm.toFixed(0)} km
            wide
          </span>
          <span>{sun}</span>
          {r.station.id === "alges" ? <span>{BARS} bars · lit by count, order schematic</span> : null}
          {/* a fixed width: the hour changes twice a second and must not reflow the line */}
          {r.clock ? <span className="min-w-[32ch] text-text tabular-nums">NOS Alive · {festivalClock(r.clock)}</span> : null}
        </p>
        <p className="mt-1 text-xs text-text-faint">
          Relief: Copernicus DEM GLO-30 (places) and GLO-90 (between them). {credits[r.station.id]}
        </p>
      </div>
    </div>
  );
}
