import type { ReactNode } from "react";
import { Container } from "@/components/Section";
import { Reveal } from "@/components/Reveal";

/** A numbered section of the record: ghost folio numeral and mono label in
 *  the margin, serif title and content hanging off the vertical rule. Shared by the case
 *  studies and the notes. min-w-0: a grid item's min-width is auto, so a wide child would
 *  stretch the track and scroll the page sideways instead of itself. */
export function DocSection({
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
              <h2 className="t-title">{title}</h2>
            </Reveal>
            <div className="mt-8">{children}</div>
          </div>
        </div>
      </Container>
    </section>
  );
}
