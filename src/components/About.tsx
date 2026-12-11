import Link from "next/link";
import { Section } from "./Section";
import { Reveal } from "./Reveal";
import { AuthorPlate } from "./AuthorPlate";
import { interests, languages } from "@/lib/data";

export function About() {
  return (
    <Section
      id="about"
      index="03"
      label="The author"
      title="Who is behind the work."
    >
      <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-12 lg:gap-x-6">
        {/* the plate: the author engraved in the document's own ink; the
            photograph stays one press away */}
        <Reveal className="lg:col-span-4 xl:col-span-3">
          <AuthorPlate />
        </Reveal>

        <Reveal delay={100} className="lg:col-span-7 lg:col-start-6 xl:col-start-5">
          <blockquote className="t-title italic [hanging-punctuation:first]">
            “A CV is a claim. A system in production is proof.”
          </blockquote>

          <div className="t-body mt-10 max-w-[36rem] space-y-5 text-text-muted">
            <p>
              That conviction comes from the Austrian economists I read for
              fun: value isn&apos;t declared, it&apos;s demonstrated in
              exchange. It&apos;s why this site is built like a dossier rather
              than a portfolio, with work in production examined honestly, and
              why I care more about who depends on my software than what
              the course syllabus says.
            </p>
            <p>
              I&apos;m in my final year of Computer Engineering in Porto. I
              like owning a product end to end: sitting in the requirements
              meeting, designing the data model, and being the person who
              deploys it and answers for it when it breaks. Away from the
              editor: philosophy, ancient history, cybersecurity, and
              Porto&apos;s tech and startup meetups.
            </p>
            <p>
              <Link href="#appendix" className="accent-underline text-text">
                What I read, and where the habit comes from,
              </Link>{" "}
              is filed in the appendix.
            </p>
            <p>
              I hold this page to the same rule:{" "}
              <Link href="/notes/checking-the-claims" className="accent-underline text-text">
                how this site checks what it claims
              </Link>
              .
            </p>
          </div>

          <dl className="mt-12">
            <div className="grid gap-2 border-t border-border py-4 sm:grid-cols-[140px_1fr] sm:gap-6">
              <dt className="mono-label">Into</dt>
              <dd className="text-base leading-relaxed text-text">
                {interests.join(" · ")}
              </dd>
            </div>
            <div className="grid gap-2 border-t border-border py-4 sm:grid-cols-[140px_1fr] sm:gap-6">
              <dt className="mono-label">Languages</dt>
              <dd className="text-base leading-relaxed text-text">
                {languages.map((l, i) => (
                  <span key={l.name}>
                    {i > 0 ? " · " : ""}
                    {l.name}{" "}
                    <span className="font-mono text-xs text-text-faint">
                      {l.level}
                    </span>
                  </span>
                ))}
              </dd>
            </div>
            <div aria-hidden className="h-px w-full bg-border" />
          </dl>
        </Reveal>
      </div>
    </Section>
  );
}
