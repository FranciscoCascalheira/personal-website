"use client";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useAtlas } from "./AtlasHost";
import { Container } from "./Section";

/** A case study's night cover standing on the place the work happened: the
 *  live atlas where it can run (≥1024px, motion allowed), the station's still
 *  where it cannot (or with ?atlas=off), and until the atlas's first frame. The claim is made in a
 *  layout effect so the frame has moved to this slot before a client
 *  navigation's view transition takes its new picture (the frame carries
 *  `viewTransitionName: "atlas"` in AtlasHost), and the Câmara glides from the
 *  home into the cover. */
/** The names baked into each still, where mount.ts put them: x, y the leader's top
 *  and w the baked box's width, in % of the still. Below lg the still is under
 *  ~575 px and its 13 px names shrink below 11 px; a live name, at its own size and
 *  opaque, is laid over each baked one (and covers it) there. */
const NAMES: Record<string, { text: string; x: number; y: number; w: number; flip?: boolean; accent?: boolean }[]> = {
  luxembourg: [{ text: "Luxembourg", x: 50, y: 45, w: 17.5 }],
  porto: [{ text: "Câmara Municipal do Porto", x: 49.8, y: 41.4, w: 37, accent: true }],
  alges: [{ text: "NOS Alive · Passeio Marítimo de Algés", x: 60.5, y: 36.4, w: 53.5, flip: true }],
  feup: [{ text: "FEUP", x: 49.9, y: 38.7, w: 8, flip: true }],
};

/** The light's lift on a cover (the home stays at 0). Luxembourg's relief, lit
 *  low and dimmed outside the border, was too dark to read as the picture it is
 *  here; its still (public/atlas/stills/luxembourg.webp) is captured with the same lift. */
const LIFT: Record<string, number> = { luxembourg: 1.2 };

export function CaseAtlasCover({
  station,
  still,
  children,
}: {
  station: number;
  still: string;
  children: ReactNode;
}) {
  const slot = useRef<HTMLDivElement>(null);
  const atlas = useAtlas();
  const claim = atlas?.claim;
  const [live, setLive] = useState(false);
  // the atlas already on screen means a client arrival from a page that held it
  const hostLive = useRef(false);
  const isHostLive = !!atlas?.live;
  useLayoutEffect(() => {
    hostLive.current = isHostLive;
  });
  useLayoutEffect(() => {
    const wide = matchMedia("(min-width: 1024px)").matches;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const off = new URLSearchParams(location.search).get("atlas") === "off";
    if (!claim || !slot.current || !wide || reduced || off) return;
    // arriving from deep in the home, the router's smooth scroll to the top lands
    // only after the view transition's new picture is taken: the cover would be
    // off screen in it and the frame would fly up and away. Take the top at once.
    // Only on a client arrival with the atlas live: a reload or a cross-document
    // back has its scroll restored by the browser, and keeps it.
    if (hostLive.current && !location.hash && slot.current.getBoundingClientRect().bottom < 0)
      window.scrollTo({ top: 0, behavior: "instant" });
    return claim(slot.current, { station, lift: LIFT[still] ?? 0, onLive: setLive });
  }, [claim, station, still]);
  return (
    <section className="zone-night border-b border-border bg-bg py-16 sm:py-24">
      <Container className="grid items-start gap-10 lg:grid-cols-2">
        <div className="relative z-[2] min-w-0">{children}</div>
        <div
          ref={slot}
          className="relative aspect-[4/3] w-full"
          // the home stage's oval fade: the frame copies it from the slot, the still wears it too
          style={{ maskImage: "radial-gradient(closest-side, #000 72%, transparent)" }}
        >
          {!live && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/atlas/stills/${still}.webp`}
              alt=""
              width={1200}
              height={900}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
          )}
          {!live &&
            NAMES[still]?.map((n) => (
              <span
                key={n.text}
                aria-hidden
                className="mono-label absolute bg-bg px-1.5 py-0.5 lg:hidden"
                style={{
                  left: `${n.x}%`,
                  top: `${n.y}%`,
                  minWidth: `${n.w}%`,
                  maxWidth: "40%",
                  fontSize: 11,
                  transform: `translate(${n.flip ? "-100%" : "0"}, -100%)`,
                  textAlign: n.flip ? "right" : "left",
                  // inline: .mono-label sets its own (faint) colour outside the utility layer
                  color: n.accent ? "var(--accent-text)" : "var(--text)",
                }}
              >
                {n.text}
              </span>
            ))}
        </div>
      </Container>
    </section>
  );
}
