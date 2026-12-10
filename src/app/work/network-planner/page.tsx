import { ViewTransition } from "react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Container } from "@/components/Section";
import { Reveal } from "@/components/Reveal";
import { CostModelLedger, CostValidation } from "@/components/case/CostModel";
import {
  caseMeta,
  abstract,
  problem,
  constraints,
  system,
  decisions,
  broke,
  outcome,
} from "@/lib/case-study-planner";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Transit network planner — an engineering case study",
  description:
    "How most of a planning platform for a national bus network was built in three weeks on open data: the cost model, how it was checked against contracts it had not seen, and what the checks found wrong.",
};

function DocSection({
  id,
  n,
  label,
  title,
  children,
}: {
  id?: string;
  n: string;
  label: string;
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-border">
      <Container>
        <div className="grid gap-y-8 py-14 sm:py-20 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-y-0 xl:grid-cols-[260px_minmax(0,1fr)]">
          <Reveal
            as="aside"
            className="flex items-baseline gap-4 lg:sticky lg:top-24 lg:block lg:self-start lg:pr-10"
          >
            <p className="folio" aria-hidden data-folio={n} />
            <p className="mono-label lg:mt-5">{label}</p>
          </Reveal>
          <div className="min-w-0 lg:border-l lg:border-border lg:pl-12 xl:pl-16">
            <Reveal>
              <h2 className="display text-[clamp(1.9rem,3.4vw,3.1rem)]">{title}</h2>
            </Reveal>
            <div className="mt-8">{children}</div>
          </div>
        </div>
      </Container>
    </section>
  );
}

const contents = [
  { id: "abstract", n: "00", label: "Abstract", title: "What this document claims.", gloss: "the claim, and the four numbers under it" },
  { id: "problem", n: "01", label: "The problem", title: "What a planner needs.", gloss: "draw a line, see what it costs and who it serves" },
  { id: "constraints", n: "02", label: "Constraints", title: "The rules of the job.", gloss: "three weeks, open data, a matrix that has to be true" },
  { id: "system", n: "03", label: "The system", title: "A cost you can open.", gloss: "the cost model, block by block" },
  { id: "decisions", n: "04", label: "Decisions", title: "What held.", gloss: "four that held, each with its commit" },
  { id: "broke", n: "05", label: "The checks", title: "What the checks found.", gloss: "a model that fitted and meant nothing, and what is still wrong" },
  { id: "outcome", n: "06", label: "Outcome", title: "Where it stands.", gloss: "submitted, and why there is nothing to click" },
] as const;

export default function PlannerCaseStudyPage() {
  return (
    <>
      <header className="no-print fixed inset-x-0 top-0 z-40 border-b border-border bg-bg">
        <Container className="flex h-14 items-center justify-between">
          <Link href="/" className="link-quiet font-mono text-xs">
            ← Francisco Cascalheira
          </Link>
          <div className="flex items-center gap-4">
            <span className="mono-label hidden sm:block">{caseMeta.docId}</span>
            <ThemeToggle />
          </div>
        </Container>
      </header>

      <main className="pt-14">
        {/* document title block */}
        <section className="border-b border-border py-16 sm:py-24">
          <Container>
            <Reveal immediate>
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <p className="mono-label">Case study · {caseMeta.period}</p>
                <p className="stamp">{caseMeta.status}</p>
              </div>
              <h1 className="line-mask mt-10">
                <ViewTransition name="case-network-planner">
                  <span className="line-inner display text-[clamp(2.6rem,7.5vw,7rem)]">
                    {caseMeta.title}
                  </span>
                </ViewTransition>
              </h1>
              <p className="mt-6 max-w-2xl font-serif text-2xl italic leading-snug text-text sm:text-3xl">
                {abstract.claim}
              </p>
            </Reveal>

            <Reveal delay={120} immediate>
              <dl className="mt-14">
                {[
                  { k: "Client", v: caseMeta.client },
                  { k: "Employer", v: caseMeta.employer },
                  { k: "Role", v: caseMeta.role },
                  { k: "Stack", v: caseMeta.stack },
                  {
                    k: "Not shown",
                    v: "Screenshots, a demo and client data. The code and the bid are not mine to publish, so this page is text and numbers read from the repository.",
                  },
                ].map((row) => (
                  <div
                    key={row.k}
                    className="grid grid-cols-[110px_1fr] items-baseline gap-x-4 gap-y-1 border-t border-border py-3 text-sm sm:grid-cols-[140px_1fr]"
                  >
                    <dt className="mono-label">{row.k}</dt>
                    <dd className="measure text-text">{row.v}</dd>
                  </div>
                ))}
                <div aria-hidden className="h-px w-full bg-border" />
              </dl>
            </Reveal>
          </Container>
        </section>

        {/* contents */}
        <nav aria-label="Contents" className="border-b border-border">
          <Container>
            <Reveal className="py-12 sm:py-16">
              <p className="mono-label">Contents</p>
              <ol className="mt-8">
                {contents.map((c) => (
                  <li key={c.id}>
                    <a
                      href={`#${c.id}`}
                      className="group grid grid-cols-[2.5rem_minmax(0,1fr)] items-baseline gap-x-4 border-t border-border py-4 sm:gap-x-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-x-0 xl:grid-cols-[260px_minmax(0,1fr)]"
                    >
                      <span className="flex items-baseline gap-3 lg:pr-10">
                        <span className="font-mono text-sm text-text-faint tabular-nums">{c.n}</span>
                        <span className="mono-label hidden lg:inline">{c.label}</span>
                      </span>
                      <span className="flex flex-wrap items-baseline gap-x-4 gap-y-1 lg:border-l lg:border-border lg:pl-12 xl:pl-16">
                        <span className="accent-underline font-serif text-lg text-text sm:text-xl">
                          {c.title}
                        </span>
                        <span className="font-mono text-[0.7rem] leading-relaxed text-text-faint">
                          {c.gloss}
                        </span>
                      </span>
                    </a>
                  </li>
                ))}
              </ol>
            </Reveal>
          </Container>
        </nav>

        {/* 00 — abstract */}
        <DocSection id="abstract" n="00" label="Abstract" title="What this document claims.">
          <Reveal>
            <p className="measure text-lg leading-relaxed text-text-muted">{abstract.body}</p>
          </Reveal>
          <Reveal delay={100}>
            <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8 border-t border-border-strong pt-6 lg:grid-cols-4">
              {abstract.metrics.map((m, i) => (
                <div key={m.label} className={i > 0 ? "lg:border-l lg:border-border lg:pl-8" : ""}>
                  <dt className="font-serif text-4xl leading-none text-text sm:text-5xl">{m.value}</dt>
                  <dd className="mono-label mt-3">{m.label}</dd>
                  {"footnote" in m && m.footnote ? (
                    <dd className="mt-1 text-sm leading-relaxed text-text-muted">
                      {m.footnote}
                    </dd>
                  ) : null}
                </div>
              ))}
            </dl>
          </Reveal>
        </DocSection>

        {/* 01 — problem */}
        <DocSection id="problem" n="01" label="The problem" title="What a planner needs.">
          <Reveal>
            <div className="measure space-y-5 text-lg leading-relaxed text-text-muted">
              {problem.paragraphs.map((p) => (
                <p key={p.slice(0, 24)}>{p}</p>
              ))}
            </div>
          </Reveal>
        </DocSection>

        {/* 02 — constraints */}
        <DocSection id="constraints" n="02" label="Constraints" title="The rules of the job.">
          <div className="grid gap-x-12 sm:grid-cols-2">
            {constraints.map((c, i) => (
              <Reveal key={c.k} delay={i * 60} className="border-t border-border py-6">
                <h3 className="text-base font-medium text-text">{c.k}</h3>
                <p className="mt-2 text-sm leading-relaxed text-text-muted">{c.v}</p>
              </Reveal>
            ))}
          </div>
        </DocSection>

        {/* 03 — the system: the cost model */}
        <DocSection id="system" n="03" label="The system" title="A cost you can open.">
          <Reveal>
            <p className="measure text-lg leading-relaxed text-text-muted">{system.intro}</p>
          </Reveal>
          <Reveal delay={100} className="mt-10">
            <CostModelLedger />
          </Reveal>
          <Reveal className="mt-10">
            <p className="measure leading-relaxed text-text-muted">{system.after}</p>
          </Reveal>
        </DocSection>

        {/* 04 — what held */}
        <DocSection id="decisions" n="04" label="Decisions" title="What held.">
          <div className="measure space-y-12">
            {decisions.map((d, i) => (
              <Reveal key={d.n} delay={i * 40}>
                <article className="border-t border-border pt-6">
                  <h3 className="flex items-baseline gap-3 text-xl font-medium text-text">
                    <span className="font-mono text-sm text-accent-text">{d.n}</span>
                    {d.title}
                  </h3>
                  <p className="mt-3 leading-relaxed text-text-muted">{d.body}</p>
                  <p className="mt-3 font-mono text-xs leading-relaxed text-text-faint">commit: “{d.evidence}”</p>
                </article>
              </Reveal>
            ))}
          </div>
        </DocSection>

        {/* 05 — what the checks found */}
        <DocSection id="broke" n="05" label="The checks" title="What the checks found.">
          <Reveal>
            <p className="measure text-lg leading-relaxed text-text-muted">
              I scored the cost model on the six yearly costs that are public,
              each time on a cost the model had not been fitted on, and ran
              four simpler models through the same test.
            </p>
          </Reveal>
          <Reveal delay={100} className="mt-10">
            <CostValidation />
          </Reveal>
          <Reveal className="mt-12">
            <div className="measure space-y-12">
              {broke.map((e) => (
                <article key={e.n} className="border-t border-border pt-6">
                  <h3 className="flex items-baseline gap-3 text-xl font-medium text-text">
                    <span className="font-mono text-sm text-accent-text">{e.n}</span>
                    {e.title}
                  </h3>
                  <p className="mt-3 leading-relaxed text-text-muted">
                    <span className="mono-label mr-2">Found</span>
                    {e.found}
                  </p>
                  <p className="mt-2 leading-relaxed text-text-muted">
                    <span className="mono-label mr-2">Did</span>
                    {e.did}
                  </p>
                </article>
              ))}
            </div>
          </Reveal>
        </DocSection>

        {/* 06 — outcome */}
        <DocSection id="outcome" n="06" label="Outcome" title="Where it stands.">
          <Reveal>
            <div className="measure space-y-5 text-lg leading-relaxed text-text-muted">
              {outcome.paragraphs.map((p) => (
                <p key={p.slice(0, 24)}>{p}</p>
              ))}
            </div>
          </Reveal>
        </DocSection>

        {/* end of document */}
        <section className="border-t border-border py-16 sm:py-20">
          <Container className="flex flex-wrap items-end justify-between gap-8">
            <div>
              <p className="mono-label mb-4">End of case study</p>
              <a
                href={`mailto:${site.email}`}
                className="accent-underline break-all font-serif text-2xl text-text sm:text-4xl"
              >
                {site.email}
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-6">
              <Link href="/agenda" className="font-mono text-xs text-text">
                <span className="accent-underline pb-0.5">Book a call</span> <span className="text-accent-text" aria-hidden>→</span>
              </Link>
              <Link href="/" className="link-quiet font-mono text-xs">
                ← Back to the index
              </Link>
            </div>
          </Container>
        </section>
      </main>
    </>
  );
}
