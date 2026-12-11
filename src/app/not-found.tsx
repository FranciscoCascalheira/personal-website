import Link from "next/link";
import type { Metadata } from "next";
import { Container } from "@/components/Section";
import { dossiers } from "@/components/case/CaseEnd";

export const metadata: Metadata = {
  title: "404 — record not found",
};

/** The document's own error page. A default Next 404 (pure black, system
 *  sans) breaks the PUBLIC RECORD identity the instant a stale link is
 *  followed — so a mistyped URL is filed like everything else: a ghost folio
 *  in the margin, the claim in the serif voice, a way back to the index. */
export default function NotFound() {
  return (
    <main id="main" tabIndex={-1} className="flex min-h-screen flex-col">
      <header className="zone-night border-b border-border bg-bg">
        <Container className="flex h-14 items-center justify-between">
          <Link href="/" className="tap link-quiet font-mono text-xs">
            ← Francisco Cascalheira
          </Link>
          <div className="flex items-center gap-4">
            <span className="mono-label hidden sm:block">
              {"FC-Dossier · 404"}
            </span>
          </div>
        </Container>
      </header>

      <div className="flex flex-1 items-center border-t border-border">
        <Container>
          <div className="grid gap-y-8 py-20 sm:py-28 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-y-0">
            <aside className="flex items-baseline gap-4 lg:block lg:self-start lg:pr-10">
              <p className="folio" aria-hidden data-folio="404" />
              <p className="mono-label lg:mt-5">Not on file</p>
            </aside>

            <div className="lg:border-l lg:border-border lg:pl-12 xl:pl-16">
              <p className="mono-label">HTTP 404 · record not found</p>
              <h1 className="t-section mt-6">
                This page isn&rsquo;t on file.
              </h1>
              <p className="mt-8 max-w-xl text-lg leading-relaxed text-text-muted">
                The document you asked for isn&rsquo;t in the record. It may
                have been moved, or it never existed. Everything that is filed
                is listed below.
              </p>
              <p className="mono-label mt-12">Filed</p>
              <ol className="mt-3 max-w-2xl border-t border-border">
                {dossiers.map((d) => (
                  <li key={d.href} className="border-b border-border">
                    <Link href={d.href} className="tap link-quiet flex items-baseline gap-4 py-3">
                      <span className="mono-label w-8 shrink-0">{d.n}</span>
                      <span className="font-serif text-xl text-text">{d.name}</span>
                      <span aria-hidden className="ml-auto text-accent-text">→</span>
                    </Link>
                  </li>
                ))}
              </ol>
              <div className="mt-8 flex flex-wrap gap-x-10 gap-y-3">
                <Link href="/" className="tap accent-underline text-text">
                  The index <span aria-hidden>→</span>
                </Link>
                <Link href="/agenda" className="tap accent-underline text-text">
                  The agenda <span aria-hidden>→</span>
                </Link>
                <Link href="/notes/checking-the-claims" className="tap accent-underline text-text">
                  The note on method <span aria-hidden>→</span>
                </Link>
              </div>
            </div>
          </div>
        </Container>
      </div>
    </main>
  );
}
