import type { ReactNode } from "react";
import Link from "next/link";
import { Container } from "@/components/Section";
import { site } from "@/lib/site";

/** The case studies' slim document header and end-of-document band, around
 *  the agenda's own sheets — so /agenda reads as one more document in the
 *  dossier, not a separate tool bolted on. */
export function DocFrame({ docId, end, children, back }: { docId: string; end: string; children: ReactNode; back?: "agenda" | "index" }) {
  return (
    <>
      <header className="zone-night no-print fixed inset-x-0 top-0 z-40 border-b border-border bg-bg">
        <Container className="flex h-14 items-center justify-between">
          <Link href="/" className="tap link-quiet font-mono text-xs">
            ← Francisco Cascalheira
          </Link>
          <div className="flex items-center gap-4">
            <span className="mono-label hidden sm:block">{docId}</span>
          </div>
        </Container>
      </header>

      <main id="main" tabIndex={-1} className="pt-14">
        {children}

        <section className="border-t border-border py-16 sm:py-20">
          <Container className="flex flex-wrap items-end justify-between gap-8">
            <div>
              <p className="mono-label mb-4">{end}</p>
              <a href={`mailto:${site.email}`} className="accent-underline break-all font-serif text-2xl text-text sm:text-4xl">
                {site.email}
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-6">
              {back === "agenda" ? (
                <Link href="/agenda" className="tap link-quiet font-mono text-xs">
                  ← Back to the agenda
                </Link>
              ) : back === "index" ? null : (
                <Link href="/agenda/privacy" className="tap link-quiet font-mono text-xs">
                  Privacy
                </Link>
              )}
              <Link href="/" className="tap link-quiet font-mono text-xs">
                ← Back to the index
              </Link>
            </div>
          </Container>
        </section>
      </main>
    </>
  );
}
