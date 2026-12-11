import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/Section";
import { Reveal } from "@/components/Reveal";
import { DocFrame } from "@/components/agenda/DocFrame";
import { DocSection } from "@/components/case/DocSection";
import { checkedAt, checks } from "@/lib/claims";
import { groups, pageOf, register } from "@/lib/evidence";
import { publicRecord } from "@/lib/case-study";
import { publicRecord as unispotRecord } from "@/lib/case-study-unispot";

const title = "The register: every number this site checks, and how";
const description = `${checks.length} checks, each with the command or source it uses and the date it last passed. Printable.`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/evidence" },
  openGraph: { type: "article", url: "/evidence", title, description },
  twitter: { card: "summary_large_image", title, description },
};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const [Y, M, D] = checkedAt.split("-").map(Number);
const dateLong = `${D} ${MONTHS[M - 1]} ${Y}`;
const sources = new Map<string, { cite: string; url: string }>(
  [...publicRecord, ...unispotRecord].map((r) => [r.id, { cite: r.cite, url: r.url }]),
);

export default function EvidencePage() {
  const rows = register();
  return (
    <DocFrame docId="FC-EVIDENCE" end="End of register" back="index">
      <section className="zone-night border-b border-border bg-bg">
        <Container>
          <Reveal immediate className="flex flex-wrap items-baseline gap-x-6 gap-y-1 border-b border-border pb-5 pt-10 sm:pt-16">
            <p className="mono-label">FC-Evidence</p>
            <p className="mono-label">The register</p>
            <p className="mono-label"><time dateTime={checkedAt}>{dateLong}</time></p>
          </Reveal>
          <div className="pb-14 pt-12 sm:pb-20 sm:pt-16">
            <Reveal immediate>
              <h1 className="line-mask">
                <span className="line-inner t-section max-w-[16ch]">
                  Every number this site <em className="italic text-accent-text">checks</em>, and how
                </span>
              </h1>
            </Reveal>
            <Reveal delay={140} immediate>
              <p className="measure mt-12 text-lg leading-relaxed text-text-muted sm:mt-14">
                The script runs before every deploy, and a run that fails is never published. So the date below is the last day
                on which all {checks.length} checks passed. Each row names what is checked, what the check found, and the command
                or source it used.{" "}
                <Link href="/notes/checking-the-claims" className="accent-underline text-text">
                  Why it exists.
                </Link>
              </p>
              <p className="mono-label mt-8 flex items-center gap-2 text-text">
                <span className="size-1.5 rounded-full bg-positive" aria-hidden />
                {checks.length} of {checks.length} supported · checked {dateLong}
              </p>
            </Reveal>
          </div>
        </Container>
      </section>

      {groups.map((g, gi) => {
        const list = rows.filter((r) => r.group === g.id);
        if (!list.length) return null;
        return (
          <DocSection
            key={g.id}
            id={g.id}
            n={String(gi + 1).padStart(2, "0")}
            label={`${list.length} checks`}
            title={g.href ? <Link href={g.href} className="accent-underline">{g.title}</Link> : g.title}
          >
            <ol>
              {list.map((r) => {
                const src = r.source ? sources.get(r.source) : undefined;
                return (
                  <li
                    key={r.id}
                    id={r.id}
                    className="scroll-mt-24 grid gap-2 border-t border-border py-6 [break-inside:avoid] md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.6fr)_12rem] md:items-baseline md:gap-6"
                  >
                    <div>
                      <p className="text-base leading-snug text-text">{r.says}</p>
                      <p className="mt-2 font-mono text-[0.68rem] text-text-faint">{r.name}</p>
                    </div>
                    <div>
                      <p className="text-sm leading-relaxed text-text-muted">{r.detail}</p>
                      <code className="mt-2 block break-words font-mono text-[0.68rem] leading-relaxed text-text-faint">{r.method}</code>
                    </div>
                    <div className="flex flex-col gap-2 text-xs">
                      {src && (
                        <a href={src.url} target="_blank" rel="noreferrer" className="link-quiet evidence-src">
                          {src.cite} <span className="text-text-faint" aria-hidden>↗</span>
                        </a>
                      )}
                      {pageOf(r.name) && (
                        <Link href={`${pageOf(r.name)}?evidence=${encodeURIComponent(r.name)}`} className="accent-underline no-print text-text">
                          See it on the page →
                        </Link>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </DocSection>
        );
      })}
    </DocFrame>
  );
}
