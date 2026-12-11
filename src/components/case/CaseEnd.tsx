import Link from "next/link";
import { Container } from "@/components/Section";
import { projects } from "@/lib/data";
import { site } from "@/lib/site";

/** The five dossiers in filing order (the docId of each case: FC-DOSSIER 01–05). */
export const dossiers = [
  "/work/opportonities",
  "/work/unispot",
  "/work/network-planner",
  "/work/engineher",
  "/work/keyblitz",
].map((href, i) => {
  const p = projects.find((x) => x.caseStudyHref === href)!;
  return { href, n: String(i + 1).padStart(2, "0"), name: p.name, tagline: p.tagline };
});

/** The close of a case: the way to me, then the next dossier and the whole
 *  filing, so a reader who is convinced has somewhere to go besides the index. */
export function CaseEnd({ href }: { href: string }) {
  const at = dossiers.findIndex((d) => d.href === href);
  const next = dossiers[(at + 1) % dossiers.length];
  return (
    <section className="border-t border-border py-16 sm:py-20">
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-8">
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
            <Link href="/agenda" className="tap font-mono text-xs text-text">
              <span className="accent-underline pb-0.5">Book a call</span> <span className="text-accent-text" aria-hidden>→</span>
            </Link>
            <Link href="/" className="tap link-quiet font-mono text-xs">
              ← Back to the index
            </Link>
          </div>
        </div>

        <nav aria-label="The dossiers" className="mt-14 border-t border-border-strong pt-6">
          <Link href={next.href} className="tap group block">
            <p className="mono-label">Next · FC-Dossier {next.n}</p>
            <p className="mt-3 font-serif text-3xl leading-tight text-text sm:text-5xl">
              <span className="accent-underline">{next.name}</span>
              <span className="ml-3 inline-block text-accent-text transition-transform group-hover:translate-x-1" aria-hidden>→</span>
            </p>
            <p className="mt-2 max-w-xl text-text-muted">{next.tagline}</p>
          </Link>
          <ol className="mt-10 border-t border-border">
            {dossiers.map((d) => (
              <li key={d.href} className="border-b border-border">
                {d.href === href ? (
                  <p className="flex items-baseline gap-4 py-3 text-text-faint" aria-current="page">
                    <span className="mono-label w-8 shrink-0">{d.n}</span>
                    <span className="font-serif text-xl">{d.name}</span>
                    <span className="mono-label ml-auto">you are here</span>
                  </p>
                ) : (
                  <Link href={d.href} className="tap link-quiet flex items-baseline gap-4 py-3">
                    <span className="mono-label w-8 shrink-0">{d.n}</span>
                    <span className="font-serif text-xl text-text">{d.name}</span>
                    <span className="ml-auto hidden text-sm text-text-muted sm:block">{d.tagline}</span>
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </nav>
      </Container>
    </section>
  );
}
