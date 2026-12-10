import Link from "next/link";
import { Reveal } from "./Reveal";
import { Container } from "./Section";
import { LiveStatusHeader } from "./LiveStatus";
import { MagneticLink } from "./MagneticLink";
import { publicRecord } from "@/lib/case-study";
import { site } from "@/lib/site";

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
export function Hero({ proof }: { proof: Proof }) {
  return (
    <section id="top" className="pt-16">
      <Container>
        {/* running header — horizontal masthead strip.
            immediate: the whole masthead is above the fold, so it plays its
            rise-in as a CSS load animation rather than waiting for hydration —
            the LCP text is in this block's neighbours and must paint on first
            render, not ~3s later on a slow phone. */}
        <Reveal
          as="div"
          immediate
          className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-border pb-5 pt-10 sm:pt-12"
        >
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
            <p className="mono-label">{"/// FC-Dossier"}</p>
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
        <div data-atlas-band className="no-print relative h-44 lg:hidden" aria-hidden>
          <div
            data-atlas-slot
            className="absolute inset-0 opacity-0 transition-opacity duration-700 ease-[var(--ease-press)]"
            style={{ maskImage: "radial-gradient(closest-side, #000 72%, transparent)" }}
          />
        </div>
        <noscript>
          <style>{"[data-atlas-band]{display:none}"}</style>
        </noscript>

        {/* the claim — monumental, owning the first screen */}
        {/* At xl the receipts stand beside the claim, so the proof is on the
            first screen instead of just under the fold. Below xl they follow it. */}
        <div data-atlas-station className="lg:w-1/2 lg:pr-12">
        <div className="pb-14 pt-10 sm:pb-16 sm:pt-12">
          <Reveal immediate>
            <h1 className="line-mask">
              <span className="line-inner display max-w-[17ch] text-[clamp(2.7rem,6.6vw,6.25rem)] leading-[0.92] lg:text-[clamp(2.8rem,4.2vw,4.75rem)]">
                The City of Porto runs its youth-internship programme on
                software{" "}
                <em className="focus-in not-italic">
                  <span className="italic text-accent-text">I built alone</span>
                </em>
                .
              </span>
            </h1>
          </Reveal>

          {/* intro + actions as ONE left cluster — the CTAs sit directly under
              the paragraph so they never strand across the monumental air on the
              right, which is the cover's deliberate breathing room */}
          <Reveal delay={160} immediate>
            <div className="measure mt-10">
              <p className="text-lg leading-relaxed text-text-muted">
                I&apos;m Francisco Cascalheira, a software engineer in my final
                year at the University of Porto. In 2026 I built that platform
                alone, led the console that ran eighteen bars at a three-day
                festival, and built most of a public-transport planner in three
                weeks. I graduate in July 2027 and can start full-time on{" "}
                {site.availability.from}, as an EU citizen.
              </p>
              <div className="no-print mt-8 flex flex-wrap items-center gap-3">
                <MagneticLink
                  href="/work/opportonities"
                  className="group inline-flex items-center gap-2 bg-text px-6 py-3 text-sm font-medium text-bg"
                >
                  Read the case study
                  <span
                    className="transition-transform group-hover:translate-x-0.5"
                    aria-hidden
                  >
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
                    className="inline-flex items-center border border-border-strong px-5 py-3 text-sm font-medium text-text transition-colors hover:bg-bg-elevated"
                  >
                    {l.label}
                  </a>
                ))}
              </div>
            </div>
          </Reveal>
        </div>

        {/* the receipts for the claim, directly under it. fig. 0 moved into the
            work section, beside the exhibit it illustrates: on a phone it was the
            whole second screen, ahead of any written evidence. */}
        <div className="pb-16">
            {/* the evidence — a ruled ledger, stamped */}
            <Reveal delay={300}>
              <div className="flex flex-wrap items-end justify-between gap-4 pb-4">
                <p className="mono-label">Exhibit record</p>
                <p className="stamp">
                  {proof.productionOk ? (
                    <>
                      <span
                        className="size-1.5 rounded-full bg-positive"
                        aria-hidden
                      />
                      In production · API responding
                      {proof.checkedAt ? ` · checked ${proof.checkedAt} UTC` : null}
                    </>
                  ) : (
                    "In production"
                  )}
                </p>
              </div>
              <dl>
                {[
                  {
                    k: "Client",
                    /* The one line here a stranger can check without me: the
                       council's own programme page. It does not name me — it
                       establishes that the programme, and the platform it
                       points at, are real. */
                    v: (
                      <a
                        href={publicRecord[0].url}
                        target="_blank"
                        rel="noreferrer"
                        className="link-quiet"
                      >
                        Câmara Municipal do Porto, the city council
                        <span className="ml-1 text-text-faint" aria-hidden>
                          ↗
                        </span>
                      </a>
                    ),
                  },
                  { k: "Commits", v: "294 — sole author, verified by git" },
                  { k: "Positions", v: "99 in production — 60 placed" },
                  { k: "Stack", v: "TS · Node · Postgres · React" },
                ].map((row) => (
                  <div
                    key={row.k}
                    className="grid grid-cols-[110px_1fr] items-baseline gap-4 border-t border-border py-3 text-sm sm:grid-cols-[140px_1fr]"
                  >
                    <dt className="mono-label">{row.k}</dt>
                    <dd className="text-text">{row.v}</dd>
                  </div>
                ))}
              </dl>
              <div className="border-t border-border pt-4">
                <p className="mono-label">
                  <Link href="/work/opportonities" className="accent-underline inline-flex min-h-11 items-center">
                    Full engineering teardown →
                  </Link>
                </p>
              </div>
            </Reveal>
        </div>
        </div>
      </Container>
    </section>
  );
}
