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
    return claim(slot.current, { station, onLive: setLive });
  }, [claim, station]);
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
        </div>
      </Container>
    </section>
  );
}
