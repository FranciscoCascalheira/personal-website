import Link from "next/link";
import type { ReactNode } from "react";
import { projects, statusLegend, type Project } from "@/lib/data";
import { Reveal } from "./Reveal";
import { Section } from "./Section";
import { Fig0Plate } from "./Fig0Plate";
import { Fig0Depth } from "./Fig0Depth";
import { NosAlivePlate } from "./case/NosAlivePlate";
import { CostValidation } from "./case/CostModel";
import { Claim } from "./Claim";
import { cardChecks } from "@/lib/claims";

/** Exhibit letter from a project's place in the record: A is the flagship,
 *  B the second case study, C onward the ledger. Kept off the render index so
 *  splitting the projects across three tiers can't renumber them. */
const letter = (p: Project) => String.fromCharCode(65 + projects.indexOf(p));

/** Exhibit A is the one structural deployment of the accent: a full amber
 *  field, ink on it, ruled like the rest of the record. Not a card — a
 *  plate bound into the document. The single loud moment. */
function CaseStudyTeaser({ project }: { project: Project }) {
  return (
    <Reveal>
      <article className="grid grid-cols-[minmax(0,1fr)] bg-field text-field-ink lg:grid-cols-12">
        <Link href={project.caseStudyHref ?? "#"} className="group block p-6 sm:p-10 lg:col-span-5 lg:p-12">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <p className="font-mono text-[0.8125rem] font-semibold uppercase tracking-[0.12em]">
              Exhibit {letter(project)}
            </p>
            <p className="font-mono text-[0.8125rem] font-semibold uppercase tracking-[0.12em]">{project.status}</p>
          </div>

          <h3 className="mt-6 font-serif text-[clamp(2.75rem,5vw,5.25rem)] leading-[0.9] tracking-[-0.015em] text-field-ink">
            {project.name}
          </h3>
          <p className="t-body mt-5 text-field-ink-muted">
            {project.tagline}, built alone from the requirements meetings to production. The case study has the
            12-model schema as a map you can walk, the application state machine, and the race the database referees,
            replayed on a real PostgreSQL running in your browser (not production), all taken from the real repository.
          </p>

          <dl className="mt-9 grid grid-cols-2 gap-x-6 gap-y-7 border-t border-field-rule pt-6">
            {project.metrics.map((m) => (
              <div key={m.label}>
                <dt className="font-serif text-[clamp(2.5rem,3.6vw,3.75rem)] leading-[0.85] tracking-[-0.03em]"><Claim check={cardChecks[m.label]}>{m.value}</Claim></dt>
                <dd className="mt-2 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-field-ink-muted">{m.label}</dd>
              </div>
            ))}
          </dl>

          <p className="mt-9 inline-flex items-center gap-2 border-t-2 border-field-ink pt-3 text-sm font-medium">
            Read the case study
            <span className="transition-transform group-hover:translate-x-0.5" aria-hidden>
              →
            </span>
          </p>
        </Link>
        {/* fig. 0 bound into the exhibit, on the paper it was engraved for */}
        <div className="min-w-0 bg-bg p-4 sm:p-6 lg:col-span-7 lg:m-3 lg:p-8">
          <Fig0Figure />
        </div>
      </article>
    </Reveal>
  );
}

/** The second case study: a full exhibit, but ink-on-paper, not the flooded
 *  field. Rules and space give it weight — the metric row is the presence —
 *  without a second amber moment or a bordered card. It sits a clear step
 *  below Exhibit A and a clear step above the ledger. */
function SecondaryCase({
  project,
  blurb,
  figure,
  flip,
}: {
  project: Project;
  blurb: string;
  figure: ReactNode;
  flip: boolean;
}) {
  return (
    <Reveal>
      <article className="grid grid-cols-[minmax(0,1fr)] gap-y-10 border-t-2 border-border-strong pt-8 lg:grid-cols-12 lg:gap-x-12">
        <Link
          href={project.caseStudyHref ?? "#"}
          className={`group block lg:col-span-5 ${flip ? "lg:order-2" : ""}`}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <p className="mono-label">Exhibit {letter(project)}</p>
            <p className="mono-label">
              {project.year} · {project.status}
            </p>
          </div>
          <h3 className="t-title mt-6">{project.name}</h3>
          <p className="mono-label mt-3">{project.role}</p>
          <p className="t-body mt-5 text-text-muted">{blurb}</p>

          <dl className="mt-8 grid grid-cols-3 gap-x-5 border-t border-border pt-5 sm:gap-x-8">
            {project.metrics.map((m) => (
              <div key={m.label}>
                <dt className="t-num text-[clamp(2.25rem,3.2vw,3.25rem)]"><Claim check={cardChecks[m.label]}>{m.value}</Claim></dt>
                <dd className="mono-label mt-2">{m.label}</dd>
              </div>
            ))}
          </dl>

          <p className="mt-8 inline-flex items-center gap-2 border-t-2 border-text pt-3 text-sm font-medium text-text">
            Read the case study
            <span className="transition-transform group-hover:translate-x-0.5" aria-hidden>
              →
            </span>
          </p>
        </Link>
        <div className={`min-w-0 lg:col-span-7 ${flip ? "lg:order-1" : ""}`}>{figure}</div>
      </article>
    </Reveal>
  );
}

/** The remaining exhibits: a ruled ledger, not a card grid. Depth lives in the
 *  case studies above; these rows state what shipped and step aside. */
function ExhibitIndex({ items }: { items: Project[] }) {
  return (
    <div>
      {items.map((p, i) => (
        <Reveal
          key={p.slug}
          delay={i * 60}
          /* The status column is pinned, not `auto`. Each row is its own grid
             container (Reveal wraps it to stagger the entrance), so an `auto`
             track sized itself to its own row’s text and no two rows shared a
             column position. A ledger’s entire claim is that it is a table. */
          className="grid gap-2 border-t border-border py-6 sm:grid-cols-[90px_1.1fr_1.6fr_12rem] sm:items-baseline sm:gap-6"
        >
          <span className="mono-label">Exhibit {letter(p)}</span>
          <div>
            <h3 className="text-base font-medium text-text">{p.name}</h3>
            <p className="mono-label mt-1">{p.role}</p>
          </div>
          <div>
            <p className="text-sm leading-relaxed text-text-muted">
              {p.tagline}. {p.contributions[0]}
            </p>
            {/* Every row with somewhere to go says so on its own line, with an
                underline that does not wait for hover: on touch there is none. */}
            {p.caseStudyHref || p.links ? (
              <p className="mt-1 flex flex-wrap gap-x-5 text-sm text-text">
                {p.caseStudyHref ? (
                  <Link href={p.caseStudyHref} className={rowLink}>
                    Read the case study&nbsp;→
                  </Link>
                ) : null}
                {/* the playable figure, one click from the ledger row */}
                {p.slug === "keyblitz" ? (
                  <Link href="/work/keyblitz#fig-play" className={`${rowLink} pointer-coarse:hidden`}>
                    Play it&nbsp;→
                  </Link>
                ) : null}
                {p.links?.map((l) => (
                  <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className={rowLink}>
                    {l.label}&nbsp;↗
                  </a>
                ))}
              </p>
            ) : null}
          </div>
          <span className="mono-label whitespace-nowrap sm:text-right">
            {p.year} · {p.status}
          </span>
        </Reveal>
      ))}
      <Rule />
      {/* A ledger states its units. Three status words that read like a ladder
          and define nothing are decoration; these are the definitions. The
          term stays mono (the data token); the gloss is a sentence, so sans. */}
      <p className="mono-label mt-6">Status</p>
      <dl className="mt-2 grid max-w-xl grid-cols-[8.5rem_1fr] gap-x-3 gap-y-1 text-sm leading-relaxed">
        {statusLegend.map((s) => (
          <div key={s.term} className="contents">
            <dt className="mono-label whitespace-nowrap pt-0.5">{s.term}</dt>
            <dd className="text-text-muted">{s.gloss}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** fig. 0, the survey plate: the flagship's system etched over the city it
 *  serves. It sits beside its exhibit, below the first written evidence. */
function Fig0Figure() {
  return (
    <Reveal>
              <figure>
                {/* On a phone the survey is a landscape sheet crushed to a
                    ~195px strip: the map goes faint and every label drops under
                    the sub-640px micro cut. Give it real width in a scroll rail
                    (the fig. 4 idiom) — the plate renders at 40rem, ~1.8× taller
                    and legible, and you swipe to pan the city. Above sm it is
                    whole and full-width exactly as before, and the WebGL depth
                    layer (fine-pointer, ≥640px only) never sees the rail. */}
                <div tabIndex={0} role="group" aria-label="Fig. 0" className="plate-rail -mx-5 overflow-x-auto overscroll-x-contain sm:mx-0 sm:overflow-x-visible">
                  <div className="min-w-[40rem] px-5 sm:min-w-0 sm:px-0">
                    <Fig0Depth>
                      <Fig0Plate />
                    </Fig0Depth>
                  </div>
                </div>
                <figcaption className="mt-4 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 border-t border-border pt-3">
                  <span className="measure text-sm leading-relaxed text-text-muted">
                    <span className="mono-label mr-3">fig. 0</span>
                    The matching network over the seven freguesias (civil
                    parishes) of Porto, engraved from the official administrative charts.
                    The amber line is an accepted application, the door the
                    platform exists to open.
                  </span>
                  <span className="mono-label" aria-hidden>
                    ● candidate&ensp;□ company&ensp;— match
                    <span className="ml-3 text-text-faint sm:hidden">
                      · swipe →
                    </span>
                  </span>
                </figcaption>
              </figure>
    </Reveal>
  );
}

const rowLink =
  "inline-flex min-h-11 items-center underline decoration-border-strong underline-offset-4 sm:min-h-0 sm:py-1";

function Rule() {
  return <div aria-hidden className="h-px w-full bg-border" />;
}

/** The one-line pitch for a secondary case study — kept out of the ledger's
 *  metric row so it sells the story instead of repeating the numbers. */
const blurbs: Record<string, string> = {
  unispot:
    "A staffing console that ran eighteen bars at NOS Alive 2026, a three-day music festival outside Lisbon, for the bar operator FR Eventos. I ran it from a container behind the main stage. The case study has the 18-model schema, the shift lifecycle, and the idempotent console that kept the roster correct when the venue network dropped.",
  "network-planner":
    "A planning platform for bus networks, built in three weeks on open timetable data for a Luxembourg transport authority’s tender. The case study has the cost model, how it was checked against operator contracts it had not seen, and what the checks found wrong.",
};

/** Each case study shows its own figure, the same one its page opens with. */
const figures: Record<string, ReactNode> = {
  unispot: <NosAlivePlate n={1} topRule={false} />,
  "network-planner": <CostValidation n={2} topRule={false} />,
};

export function Work() {
  const flagship = projects.find((p) => p.flagship) ?? projects[0];
  const secondary = projects.filter((p) => p.secondaryCase && !p.flagship);
  const ledger = projects.filter((p) => !p.flagship && !p.secondaryCase);

  return (
    <Section
      id="work"
      index="01"
      label="The evidence"
      title="A year of software other people depend on."
      lede="Eight pieces of work from 2026. Five have a full case study."
    >
      <div className="space-y-20 sm:space-y-28">
        <CaseStudyTeaser project={flagship} />
        {secondary.map((p, i) => (
          <SecondaryCase
            key={p.slug}
            project={p}
            blurb={blurbs[p.slug] ?? p.tagline}
            figure={figures[p.slug]}
            flip={i % 2 === 0}
          />
        ))}
        <ExhibitIndex items={ledger} />
      </div>
    </Section>
  );
}
