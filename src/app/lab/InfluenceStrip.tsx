import { influences } from "@/lib/influences";
import { lifespan } from "@/lib/influence-dates";

/** A piece of the influences on a true time axis, for the laboratory. The axis
 *  is compressed toward the past (x = 1 − √age), and says so: 2,800 years on one
 *  line would otherwise put every modern figure in the last tenth. */

const IDS = ["homer", "socrates", "plato", "camoes", "shakespeare", "dostoevsky", "pessoa", "turing"];
const START = -900;
const END = 2030;
const x = (y: number) => 1 - Math.sqrt((END - y) / (END - START));
const TICKS = [-800, -400, 1, 1000, 1500, 1800, 1900, 2000];
const tickLabel = (y: number) => (y < 0 ? `${-y} BC` : y === 1 ? "AD 1" : String(y));

export function InfluenceStrip({ dark = false }: { dark?: boolean }) {
  const figs = IDS.map((id) => influences.find((f) => f.id === id)!).map((f, i) => {
    const l = lifespan(f.dates);
    return { f, at: x(l.from), lane: i % 3 };
  });
  const byId = Object.fromEntries(figs.map((g) => [g.f.id, g]));
  const links = figs.flatMap((g) =>
    g.f.links.filter((l) => byId[l.to] && IDS.indexOf(l.to) > IDS.indexOf(g.f.id)).map((l) => ({ label: l.label, strong: l.strong, from: g, to: byId[l.to] })),
  );
  const H = 760;
  const laneY = (lane: number) => 150 + lane * 190;
  return (
    <div>
      {/* wide: plates on the axis, the documented links as arcs over it */}
      <div className="relative hidden md:block" style={{ height: H }}>
        <svg className="absolute inset-0 size-full overflow-visible" preserveAspectRatio="none" viewBox={`0 0 1000 ${H}`} aria-hidden>
          {links.map((l) => {
            const x1 = l.from.at * 1000 + 50;
            const x2 = l.to.at * 1000 + 50;
            const span = x2 - x1;
            const top = 90 - Math.min(80, span * 0.1);
            return (
              <path
                key={l.from.f.id + l.to.f.id}
                d={`M ${x1} ${laneY(l.from.lane)} C ${x1} ${top}, ${x2} ${top}, ${x2} ${laneY(l.to.lane)}`}
                fill="none"
                vectorEffect="non-scaling-stroke"
                stroke={l.strong ? "var(--accent)" : "var(--border-strong)"}
                strokeWidth={l.strong ? 2 : 1}
              />
            );
          })}
          <line x1="0" x2="1000" y1={H - 40} y2={H - 40} stroke="var(--text)" vectorEffect="non-scaling-stroke" />
          {TICKS.map((t) => (
            <line key={t} x1={x(t) * 1000} x2={x(t) * 1000} y1={H - 46} y2={H - 34} stroke="var(--text)" vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        {TICKS.map((t) => (
          <span key={t} className="t-label absolute" style={{ left: `${x(t) * 100}%`, top: H - 26, transform: "translateX(-50%)" }}>
            {tickLabel(t)}
          </span>
        ))}
        {links
          .filter((l) => l.strong)
          .map((l) => (
            <span key={l.label} className="absolute font-serif text-2xl italic text-accent-text" style={{ left: `${((l.from.at + l.to.at) / 2) * 100}%`, top: 34, transform: "translateX(-50%)" }}>
              {l.label}
            </span>
          ))}
        {figs.map((g) => (
          <figure key={g.f.id} className="absolute w-[10.5%]" style={{ left: `${g.at * 100}%`, top: laneY(g.lane) - 10 }}>
            <div className={`plate aspect-[4/3] overflow-hidden ${dark ? "" : "ring-1 ring-border"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/portraits/${g.f.id}-l1.png`} alt="" className="size-full object-cover mix-blend-multiply" loading="lazy" />
            </div>
            <figcaption className="mt-2">
              <span className="block font-serif text-[1.35rem] leading-tight text-text">{g.f.name.split(" ").slice(-1)[0]}</span>
              <span className="t-label !text-[0.7rem]">{g.f.dates}</span>
            </figcaption>
          </figure>
        ))}
      </div>
      {/* narrow: the same order as a column, links written out */}
      <ol className="md:hidden">
        {figs.map((g) => (
          <li key={g.f.id} className="grid grid-cols-[88px_1fr] gap-4 border-t border-border py-4">
            <div className="plate aspect-[4/3] overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/portraits/${g.f.id}-l1.png`} alt="" className="size-full object-cover mix-blend-multiply" loading="lazy" />
            </div>
            <div>
              <p className="font-serif text-2xl leading-tight text-text">{g.f.name}</p>
              <p className="t-label mt-1">{g.f.dates}</p>
              {g.f.links
                .filter((l) => byId[l.to])
                .map((l) => (
                  <p key={l.to} className={`mt-1 text-sm ${l.strong ? "text-accent-text" : ""}`}>
                    → {byId[l.to].f.name.split(" ").slice(-1)[0]}: {l.label}
                  </p>
                ))}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
