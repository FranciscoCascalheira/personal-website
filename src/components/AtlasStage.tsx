"use client";

import { LOCATOR, locatorXY } from "@/lib/atlas/locator";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Readout } from "@/lib/atlas/scene";
import { useAtlas } from "@/components/AtlasHost";
import { BARS, stations } from "@/lib/atlas/stations";
import { fifthMask, fifthPhase, vagueDeg, Q_BOX, Q_PATH, VAGUE_KM } from "@/lib/atlas/fifth";
import { ATLAS_MASK, WIDE_QUERY, isWide } from "@/lib/screen";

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

  const claim = useAtlas()?.claim;
  // the claim is made for one width: a window that crosses it claims again, so
  // the stage follows the atlas AtlasHost remounts (flights and the still figure)
  const [wideNow, setWideNow] = useState(() => typeof window !== "undefined" && isWide());
  useEffect(() => {
    const mq = window.matchMedia(WIDE_QUERY);
    const on = () => setWideNow(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  // the question mark over the atlas, written straight to the DOM: it changes
  // every frame of the scroll, and follows the scene's (tweened) progress
  const q = useRef<HTMLDivElement>(null);
  const paintFifth = useCallback((p: number) => {
    const root = q.current;
    if (!root) return;
    const { k, text } = fifthPhase(p);
    root.style.display = k > 0 ? "" : "none";
    const words = wrap.current?.querySelector<HTMLElement>(".fifth-text");
    if (words) {
      words.style.setProperty("--fifth-text", String(text));
      words.toggleAttribute("data-unseen", text === 0); // globals.css: no clicks while unseen
    }
    if (k <= 0) return;
    const reveal = root.querySelector<SVGPathElement>("[data-q-reveal]")!;
    reveal.style.strokeDashoffset = String(1 - k);
    const head = root.querySelector<SVGCircleElement>("[data-q-head]")!;
    const at = reveal.getPointAtLength(k * reveal.getTotalLength());
    head.setAttribute("cx", String(at.x));
    head.setAttribute("cy", String(at.y));
    head.style.opacity = k < 1 ? "1" : "0";
  }, []);

  // a layout effect, like the case cover's: the claim is released before a client
  // navigation's view transition takes its new picture, so no atlas crosses into
  // a page that has none
  useLayoutEffect(() => {
    const query = new URLSearchParams(window.location.search);
    if (query.get("atlas") === "off") {
      const b = wrap.current?.querySelector<HTMLElement>("[data-atlas-band]");
      if (b) b.style.display = "none";
      return;
    }
    const wide = isWide();
    const slot = wide
      ? null
      : (wrap.current?.querySelector<HTMLElement>("[data-atlas-slot]") ?? null);
    const bandEl = slot?.parentElement ?? null;
    const target = wide ? host.current : slot;
    const standDown = () => {
      if (bandEl) bandEl.style.display = "none";
    };
    if (!target || !claim) return standDown();
    setBand(bandEl);

    const progressNow = () => {
      if (!wide) return 0;
      const panels = wrap.current?.querySelectorAll<HTMLElement>(
        "[data-atlas-station]",
      );
      if (!panels || panels.length === 0) return 0;
      const mid = window.innerHeight / 2;
      const c = Array.from(panels, (el) => {
        const r = (el.querySelector("[data-atlas-anchor]") ?? el).getBoundingClientRect();
        return r.top + r.height / 2;
      });
      if (mid <= c[0]) return 0;
      for (let i = 0; i < c.length - 1; i++) {
        if (mid < c[i + 1]) return i + (mid - c[i]) / (c[i + 1] - c[i]);
      }
      return c.length - 1;
    };
    return claim(target, {
      progress: () => {
        const p = progressNow();
        setOnCover(p < 0.5);
        return p;
      },
      onReadout: (r) => {
        if (wide) paintFifth(r.progress);
        setReadout(r);
      },
      // the oval closes into the dot with the scene's own (tweened) progress
      maskFor: wide ? (r) => fifthMask(r.progress, target.clientWidth, target.clientHeight) : undefined,
      onLive: (on) => {
        setLive(on);
        if (on) setHostW(target.clientWidth);
        else {
          standDown();
          // the still figure takes over: no question mark left floating
          if (q.current) q.current.style.display = "none";
        }
      },
    });
  }, [claim, paintFifth, wideNow]);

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
        {/* z-[2]: the readout stands over the atlas frame (AtlasHost, z-[1]) */}
        <div className="sticky top-0 z-[2] h-screen">
          {/* the slot the atlas is claimed into: the frame copies its rect and mask */}
          <div
            ref={host}
            className="absolute left-0 right-10 top-16 bottom-36"
            // one oval fade for relief and line work alike, so no stroke is cut by the canvas edge
            style={{
              maskImage: ATLAS_MASK,
            }}
          />
          {/* the rest of the question mark, on the page and off the map: same
              box as the slot, so the dot below it is the atlas itself */}
          <div ref={q} aria-hidden className="no-print pointer-events-none absolute left-0 right-10 top-16 bottom-36" style={{ display: "none" }}>
            <svg
              viewBox={`0 0 ${Q_BOX.w} ${Q_BOX.h}`}
              className="absolute left-1/2 -translate-x-1/2 overflow-visible"
              style={{ top: `${Q_BOX.top * 100}%`, height: `${Q_BOX.height * 100}%`, aspectRatio: `${Q_BOX.w} / ${Q_BOX.h}` }}
            >
              {/* the dashes are the walk to FEUP's; a solid copy of the path in a mask draws them in */}
              <mask id="q-draw" maskUnits="userSpaceOnUse" x={0} y={0} width={Q_BOX.w} height={Q_BOX.h}>
                <path data-q-reveal d={Q_PATH} pathLength={1} strokeDasharray="1 1" fill="none" stroke="#fff" strokeWidth={16} />
              </mask>
              <path d={Q_PATH} mask="url(#q-draw)" fill="none" stroke="var(--text)" strokeWidth={4} strokeDasharray="12 8" />
              <circle data-q-head r={5.5} fill="var(--accent)" />
            </svg>
          </div>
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
  fifth: "Outlines: Natural Earth. Beyond the dot: not yet surveyed.",
};

const deg = (v: number, pos: string, neg: string) =>
  `${Math.abs(v).toFixed(4)}° ${v >= 0 ? pos : neg}`;

/** The instrument strip: what produced the image on screen, live. */
/** The longest round length that fits in about 120 px at this scale. */
function scaleBar(widthKm: number, px: number) {
  const perKm = px / widthKm;
  const steps = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500];
  const km = [...steps].reverse().find((k) => k * perKm <= 120) ?? steps[0];
  return { km, len: km * perKm, label: km < 1 ? `${km * 1000} m` : `${km} km` };
}

/** Where on the continent the camera is: a small sheet of Europe's south-west with the point. */
function Locator({ lon, lat, lost = false }: { lon: number; lat: number; lost?: boolean }) {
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
      {/* at the end there is no point to mark: it went to be the big dot */}
      {lost ? null : <circle cx={p.x} cy={p.y} r="2.6" className="fill-accent" />}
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
  // past FEUP the instruments only claim what they can: fewer decimals as the
  // view widens, then none; once the sheet is a dot there is no scale either
  const climbing = r.progress > 4;
  const lost = climbing && r.widthKm >= VAGUE_KM;
  const dotted = fifthPhase(r.progress).e > 0;
  const lat = climbing ? vagueDeg(r.lat, "N", "S", r.widthKm) : deg(r.lat, "N", "S");
  const lon = climbing ? vagueDeg(r.lon, "E", "W", r.widthKm) : deg(r.lon, "E", "W");
  // while a position can still be read, it is FEUP's
  const place = climbing && !lost ? stations[4].place : r.station.place;
  const sun = r.station.id === "fifth" && lost
    ? "sun: depends where"
    : r.sun.altitude > 0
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
  const bar = px > 0 && !dotted ? scaleBar(r.widthKm, px) : null;
  return (
    <div className="absolute bottom-6 left-8 right-10 flex items-end gap-6 border-t border-border pt-3">
      <Locator lon={r.lon} lat={r.lat} lost={lost} />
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
        ) : dotted ? (
          <p className="mono-label mb-2">Not to scale</p>
        ) : null}
        <p className="mono-label flex flex-wrap gap-x-4 gap-y-1">
          <span className="text-text">{place}</span>
          <span>{lat}</span>
          <span>{lon}</span>
          {dotted ? null : (
            <span>
              {r.widthKm < 10 ? r.widthKm.toFixed(1) : Math.round(r.widthKm).toLocaleString("en-GB")} km
              wide
            </span>
          )}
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
