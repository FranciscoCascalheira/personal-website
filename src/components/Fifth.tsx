import { site } from "@/lib/site";
import { stations } from "@/lib/atlas/stations";
import { locatorXY } from "@/lib/atlas/locator";
import { coast } from "@/lib/atlas/geo";
import { DOT_SHEET, Q_BOX, Q_PATH, inDot } from "@/lib/atlas/fifth";

/** The fifth place's panel: the sixth stop of the atlas (fifth.ts). Where the
 *  atlas flies, the figure is drawn over it (AtlasStage) and this is the text
 *  beside it, after a long empty run in which the camera climbs. Where it does
 *  not (a phone, no WebGL, no JavaScript) the still figure stands in. */
export function FifthPanel() {
  const { open, from, seeking } = site.availability;
  if (!open) return null;
  return (
    <li
      data-atlas-station
      className="journey-panel fifth-panel border-t border-border py-3 lg:border-t-0 lg:py-0"
    >
      {/* the climb's scroll: only a teaser passes while the camera rises */}
      <div className="fifth-spacer hidden lg:block lg:h-[90vh]">
        <p className="mono-label lg:pt-[60vh]">Fifth place</p>
      </div>
      {/* the stop is the text, not the whole panel (AtlasStage reads this
          anchor): the camera arrives as it reaches the middle of the screen */}
      <div data-atlas-anchor className="fifth-text lg:flex lg:min-h-screen lg:flex-col lg:justify-center">
        <p className="mono-label max-lg:hidden">
          <span aria-hidden>??.??° ? · ??.??° ?</span>
          <span className="sr-only">Position unknown.</span>
        </p>
        <div className="max-lg:flex max-lg:items-baseline max-lg:justify-between max-lg:gap-4">
          <p className="t-section mt-3 text-accent-text max-lg:mt-0 max-lg:text-2xl max-lg:leading-none" aria-hidden>
            Not on the map yet.
          </p>
          <h3 className="mt-8 font-serif text-[clamp(1.75rem,2.4vw,2.5rem)] leading-[1.05] text-text max-lg:mt-0 max-lg:text-right max-lg:text-lg">
            <span className="sr-only">Not on the map yet: </span>
            Your team, possibly.
          </h3>
        </div>
        <div className="fifth-row max-lg:mt-4 max-lg:flex max-lg:items-start max-lg:gap-5">
          <FifthFigure className="fifth-figure w-24 shrink-0 lg:mt-10 lg:w-44" />
          <div>
            <p className="t-body max-w-[30rem] text-text-muted lg:mt-2">
              I can start full-time on {from}. I&apos;m looking for {seeking}. So
              far, the whole year fits in the dot.
            </p>
            <p className="mt-3 text-sm lg:mt-6">
              <a href="#contact" className="accent-underline inline-flex min-h-11 items-center font-serif text-2xl text-accent-text">
                Tell me where<span aria-hidden>&nbsp;→</span>
                <span className="sr-only">: contact details</span>
              </a>
            </p>
          </div>
        </div>
      </div>
      {/* the last frame holds a little longer before the paper */}
      <div className="fifth-spacer hidden lg:block lg:h-[30vh]" />
    </li>
  );
}

/** The coast inside the dot, thinned (it is a few dozen pixels across), in the
 *  locator's projection. Coast only: a country's outline would read as where
 *  I am going. */
const OUTLINE = coast
  .filter((ring) => ring.length > 12)
  .map((ring) => {
    const pts = ring.filter((_, i) => i % 6 === 0 || i === ring.length - 1);
    return "M" + pts.map(([lon, lat]) => { const p = locatorXY(lon, lat); return `${Math.round(p.x)} ${Math.round(p.y)}`; }).join("L");
  })
  .join("");

/** The atlas's last frame, drawn still: the year inside a dot, and the rest of
 *  a question mark above it. */
export function FifthFigure({ className }: { className?: string }) {
  const { dot } = Q_BOX;
  return (
    <svg viewBox={`0 0 ${Q_BOX.w} ${Q_BOX.h}`} className={className} aria-hidden>
      <path d={Q_PATH} fill="none" stroke="var(--text)" strokeWidth={6} strokeDasharray="16 10" />
      <clipPath id="fifth-dot">
        <circle cx={dot.x} cy={dot.y} r={dot.r} />
      </clipPath>
      <circle cx={dot.x} cy={dot.y} r={dot.r} fill="var(--field)" />
      {/* the clip sits on a group: on the path itself it would take the path's transform */}
      <g clipPath="url(#fifth-dot)">
        <path
          d={OUTLINE}
          transform={`translate(${DOT_SHEET.x} ${DOT_SHEET.y}) scale(${DOT_SHEET.k})`}
          fill="none"
          stroke="var(--bg)"
          strokeWidth={0.8}
          vectorEffect="non-scaling-stroke"
        />
      </g>
      {/* Porto (the city hall), Algés, Luxembourg */}
      {stations.slice(1, 4).map((s) => {
        const p = inDot(s.lon, s.lat);
        return <circle key={s.id} cx={p.x} cy={p.y} r={5} fill="var(--bg)" />;
      })}
    </svg>
  );
}
