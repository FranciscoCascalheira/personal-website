import type { ReactNode } from "react";
import { Reveal } from "./Reveal";

/** The sheet: wide, with real margins. */
export function Container({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`mx-auto w-full max-w-[1520px] px-5 sm:px-10 ${className}`}>
      {children}
    </div>
  );
}

/** A full-bleed ruled line, the document's horizontal structure. */
export function Rule({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`h-px w-full bg-border ${className}`} />;
}

/** One numbered section of the record, set on the 12-column sheet.
 *
 *  A folio line (number and label) over a title that takes nine columns;
 *  the lede hangs in the last three, on the title's baseline. Content runs
 *  the full sheet below. A minor section (supporting matter) steps the title
 *  down to `t-title` and tightens its air, so Work stays the loud one.
 */
export function Section({
  id,
  index,
  label,
  title,
  lede,
  children,
  minor = false,
}: {
  id?: string;
  index: string;
  label: string;
  title: ReactNode;
  lede?: ReactNode;
  children: ReactNode;
  minor?: boolean;
}) {
  return (
    <section id={id} className="scroll-mt-20 border-t border-border">
      <Container className={minor ? "py-14 sm:py-20" : "py-20 sm:py-32"}>
        <Reveal className="sheet items-end gap-y-6">
          <p className="mono-label col-span-full flex items-baseline gap-3">
            <span className="text-accent-text">{index}</span>
            <span aria-hidden className="h-px w-8 self-center bg-border-strong" />
            {label}
          </p>
          <h2
            className={`col-span-full ${minor ? "t-title md:col-span-8" : "t-section md:col-span-9"}`}
          >
            {title}
          </h2>
          {lede ? (
            <p
              className={`t-body col-span-full text-text-muted md:col-span-4 lg:col-span-3 md:col-start-9 lg:col-start-10`}
            >
              {lede}
            </p>
          ) : null}
        </Reveal>
        <div className={minor ? "mt-10 sm:mt-12" : "mt-14 sm:mt-20"}>{children}</div>
      </Container>
    </section>
  );
}
