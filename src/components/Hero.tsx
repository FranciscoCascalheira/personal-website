import { Reveal } from "./Reveal";
import { Container } from "./Section";
import { LiveStatusHeader } from "./LiveStatus";
import { MagneticLink } from "./MagneticLink";
import { publicRecord } from "@/lib/case-study";
import { site } from "@/lib/site";
import { PLACEMENTS } from "@/lib/atlas/stations";
import { ATLAS_MASK } from "@/lib/screen";
import { Claim } from "./Claim";

type Proof = {
  productionOk: boolean;
  checkedAt: string | null;
};

/** The masthead of the record — the cover, not a section. The running header
 *  is a thin ruled strip; the claim then owns the first screen at monumental
 *  scale (the one loud moment on the site), and immediately below it the
 *  disciplined document resumes: fig. 0 and a ruled ledger of receipts. The
 *  sequence is the argument — an extraordinary claim, then the evidence to
 *  audit it. The marginalia/folio language lives in the numbered sections
 *  that follow; a masthead is full-bleed by convention. */
const ledger = [
  { n: String(PLACEMENTS.placed), k: "young people placed through it" },
  { n: "294", k: "commits, sole author (git)" },
  ...(site.availability.open ? [{ n: "19.07.27", k: "free to start, full-time" }] : []),
  { n: "EU", k: "citizen, no visa needed" },
];

/** the check behind each numeral of the ledger below, by its label */
const heroChecks: Record<string, string> = {
  "young people placed through it": "placements · PLACEMENTS.placed agrees with the allocation minutes",
  "commits, sole author (git)": "commit count · hero docket",
};

const allocation = publicRecord.find((r) => r.id === "allocation")!;

export function Hero({ proof }: { proof: Proof }) {
  return (
    <section id="top" className="pt-16">
      <Container>
        {/* running header — horizontal masthead strip.
            immediate: the whole masthead is above the fold, so it plays its
            rise-in as a CSS load animation rather than waiting for hydration —
            the LCP text is in this block’s neighbours and must paint on first
            render, not ~3s later on a slow phone. */}
        <Reveal
          as="div"
          immediate
          className="hidden flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-border pb-4 pt-8 sm:flex"
        >
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
            <p className="mono-label">FC-Dossier</p>
            <p className="mono-label">Software engineer</p>
            <p className="mono-label">{site.locator}</p>
          </div>
          <div className="no-print">
            <LiveStatusHeader />
          </div>
          <p className="print-only mono-label">
            Public record · printed edition · franciscocascalheira.com
          </p>
        </Reveal>

        {/* Below lg the atlas has no right half to stand in, so station 0
            stands here, above the claim. The band is reserved from the first
            paint (no layout shift when the atlas arrives) and AtlasStage
            removes it where the atlas cannot run. */}
        <div data-atlas-band className="no-print relative mt-4 h-36 sm:mt-0 sm:h-44 lg:hidden" aria-hidden>
          <div
            data-atlas-slot
            className="absolute inset-0 opacity-0 transition-opacity duration-700 ease-[var(--ease-press)]"
            style={{ maskImage: ATLAS_MASK }}
          />
        </div>
        <noscript>
          <style>{"[data-atlas-band]{display:none}"}</style>
        </noscript>

        {/* the claim, at the top of the scale: the one loud moment */}
        <div data-atlas-station className="lg:w-1/2 lg:pr-12">
          <div className="pb-10 pt-6 sm:pb-14 sm:pt-12 lg:pb-8 lg:pt-8">
            <Reveal immediate>
              <h1 className="line-mask">
                <span className="line-inner t-hero block max-w-[15ch] lg:max-w-none lg:text-[clamp(2.8rem,4.7vw,5.75rem)]">
                  The City of Porto runs its youth-internship programme on
                  software{" "}
                  <em className="focus-in not-italic">
                    <span className="italic text-accent-text">I built alone</span>
                  </em>
                  .
                </span>
              </h1>
            </Reveal>

            <Reveal delay={160} immediate>
              <div className="mt-8 max-w-[36rem] sm:mt-10">
                <p className="t-body text-text-muted">
                  I&apos;m Francisco Cascalheira, a software engineer in my final
                  year at the University of Porto. In 2026 I built that platform
                  alone, led the console that ran eighteen bars at a three-day
                  festival, and built most of a public-transport planner in three
                  weeks. I graduate in July 2027 and can start full-time on{" "}
                  {site.availability.from}, as an EU citizen.
                  {site.availability.open && <> I&apos;m looking for {site.availability.seeking}.</>}
                </p>
                <div className="no-print mt-7 flex flex-wrap items-center gap-2.5 sm:mt-8 sm:gap-3">
                  <MagneticLink
                    href="/work/opportonities"
                    className="group inline-flex min-h-11 items-center gap-2 bg-text px-6 py-3 text-sm font-medium text-bg"
                  >
                    Read the case study
                    <span className="transition-transform group-hover:translate-x-0.5" aria-hidden>
                      →
                    </span>
                  </MagneticLink>
                  {[
                    { href: site.cv, label: "CV (PDF)", ext: true },
                    { href: site.socials.github, label: "GitHub", ext: true },
                    { href: `mailto:${site.email}`, label: "Email", ext: false },
                  ].map((l) => (
                    <a
                      key={l.label}
                      href={l.href}
                      {...(l.ext ? { target: "_blank", rel: "noreferrer" } : {})}
                      className="inline-flex min-h-11 items-center border border-border-strong px-5 py-3 text-sm font-medium text-text transition-colors hover:bg-bg-elevated"
                    >
                      {l.label}
                    </a>
                  ))}
                </div>
              </div>
            </Reveal>
          </div>
        </div>

        {/* the receipts, as a ruled ledger of four numbers across the sheet */}
        <Reveal delay={300} className="relative pb-14 sm:pb-20">
          <dl className="sheet gap-y-8 border-t border-border-strong pt-6 sm:pt-8">
            {ledger.map((row) => (
              <div key={row.k} className="col-span-2 md:col-span-3">
                <dt className="sr-only">{row.k}</dt>
                <dd>
                  <span className="t-num block text-[clamp(2.75rem,4.8vw,5.5rem)]"><Claim check={heroChecks[row.k]}>{row.n}</Claim></span>
                  <span className="mono-label mt-3 block">{row.k}</span>
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border pt-4 text-sm">
            <p className="stamp">
              {proof.productionOk ? (
                <>
                  <span className="size-1.5 rounded-full bg-positive" aria-hidden />
                  In production · API responding
                  {proof.checkedAt ? ` · checked ${proof.checkedAt} UTC` : null}
                </>
              ) : (
                "In production"
              )}
            </p>
            {/* the one line a stranger can check without me: the council's own
                minutes of the final allocation. They do not name me; they show the
                programme runs on its own platform. */}
            <a href={allocation.url} target="_blank" rel="noreferrer" className="link-quiet inline-block py-3 text-text">
              The council&rsquo;s minutes, 26 May 2026: <q lang="pt">matching realizado em plataforma digital própria do Programa</q>
              <span className="ml-1 text-text-faint" aria-hidden>
                ↗
              </span>
            </a>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
