import Link from "next/link";
import { projects, statusLegend, type Project } from "@/lib/data";
import { Reveal } from "./Reveal";
import { Section } from "./Section";
import { Fig0Plate } from "./Fig0Plate";
import { Fig0Depth } from "./Fig0Depth";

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
      <Link
        href={project.caseStudyHref ?? "#"}
        className="group block bg-field text-field-ink"
      >
        <div className="p-6 sm:p-10">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em]">
              Exhibit {letter(project)}
            </p>
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em]">
              {project.status}
            </p>
          </div>

          <h3 className="mt-6 font-serif text-[clamp(2.4rem,4.5vw,4.25rem)] leading-[0.95] tracking-[-0.01em] text-field-ink">
            {project.name}
          </h3>
          <p className="mt-3 max-w-xl text-lg leading-relaxed text-field-ink-muted">
            {project.tagline}, built alone from the requirements meetings to
            production. The case study has the 12-model schema as a map you
            can walk, the application state machine, and what broke and how
            it was fixed, all taken from the real repository.
          </p>

          <dl className="mt-8 grid grid-cols-2 gap-y-6 border-t border-field-rule pt-6 sm:grid-cols-4">
            {project.metrics.map((m, i) => (
              <div
                key={m.label}
                className={i > 0 ? "sm:border-l sm:border-field-rule sm:pl-6" : ""}
              >
                <dt className="font-serif text-3xl leading-none sm:text-4xl">
                  {m.value}
                </dt>
                <dd className="mt-2 font-mono text-[0.68rem] uppercase tracking-[0.14em] text-field-ink-muted">
                  {m.label}
                </dd>
              </div>
            ))}
          </dl>

          <p className="mt-8 inline-flex items-center gap-2 border-t-2 border-field-ink pt-3 text-sm font-medium">
            Read the case study
            <span
              className="transition-transform group-hover:translate-x-0.5"
              aria-hidden
            >
              →
            </span>
          </p>
        </div>
      </Link>
    </Reveal>
  );
}

/** The second case study: a full exhibit, but ink-on-paper, not the flooded
 *  field. Rules and space give it weight — the metric row is the presence —
 *  without a second amber moment or a bordered card. It sits a clear step
 *  below Exhibit A and a clear step above the ledger. */
function SecondaryCase({ project, blurb }: { project: Project; blurb: string }) {
  return (
    <Reveal>
      <Link
        href={project.caseStudyHref ?? "#"}
        className="group block border-t-2 border-border-strong pt-7"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <p className="mono-label">Exhibit {letter(project)}</p>
          <p className="mono-label">
            {project.year} · {project.status}
          </p>
        </div>

        <h3 className="mt-5 font-serif text-[clamp(2rem,3.6vw,2.9rem)] leading-[0.98] tracking-[-0.01em] text-text">
          {project.name}
        </h3>
        <p className="mono-label mt-2">{project.role}</p>
        <p className="mt-4 max-w-xl text-lg leading-relaxed text-text-muted">
          {blurb}
        </p>

        <dl className="mt-7 grid max-w-3xl grid-cols-3 gap-x-5 border-t border-border pt-5 sm:gap-x-8">
          {project.metrics.map((m, i) => (
            <div
              key={m.label}
              className={i > 0 ? "border-l border-border pl-5 sm:pl-8" : ""}
            >
              <dt className="font-serif text-2xl leading-none text-text sm:text-3xl">
                {m.value}
              </dt>
              <dd className="mono-label mt-2">{m.label}</dd>
            </div>
          ))}
        </dl>

        <p className="mt-7 inline-flex items-center gap-2 border-t-2 border-text pt-3 text-sm font-medium text-text">
          Read the case study
          <span
            className="transition-transform group-hover:translate-x-0.5"
            aria-hidden
          >
            →
          </span>
        </p>
      </Link>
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
             track sized itself to its own row's text and no two rows shared a
             column position. A ledger's entire claim is that it is a table. */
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
                    Read the case study →
                  </Link>
                ) : null}
                {p.links?.map((l) => (
                  <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className={rowLink}>
                    {l.label} ↗
                  </a>
                ))}
              </p>
            ) : null}
          </div>
          <span className="mono-label sm:text-right">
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
                <div className="plate-rail -mx-5 overflow-x-auto overscroll-x-contain sm:mx-0 sm:overflow-x-visible">
                  <div className="min-w-[40rem] px-5 sm:min-w-0 sm:px-0">
                    <Fig0Depth>
                      <Fig0Plate />
                    </Fig0Depth>
                  </div>
                </div>
                <figcaption className="mt-4 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 border-t border-border pt-3">
                  <span className="measure text-sm leading-relaxed text-text-muted">
                    fig. 0 — The matching network over the seven freguesias (civil
                    parishes) of Porto, engraved from the official administrative charts.
                    The amber line is an accepted application, the door the
                    platform exists to open.
                  </span>
                  <span className="mono-label whitespace-nowrap" aria-hidden>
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
    "A planning platform for bus networks, built in three weeks on open timetable data for a Luxembourg transport authority's tender. The case study has the cost model, how it was checked against operator contracts it had not seen, and what the checks found wrong.",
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
      lede="Eight pieces of work from 2026. The first three have a full case study; the rest get one honest line each."
    >
      <div className="space-y-10">
        <CaseStudyTeaser project={flagship} />
        {/* on wide screens fig. 0 stands on the atlas stage beside the places */}
        <div className="lg:hidden">
          <Fig0Figure />
        </div>
        {secondary.map((p) => (
          <SecondaryCase key={p.slug} project={p} blurb={blurbs[p.slug] ?? p.tagline} />
        ))}
        <ExhibitIndex items={ledger} />
      </div>
    </Section>
  );
}
