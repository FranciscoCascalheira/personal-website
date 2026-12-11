import { ViewTransition } from "react";
import Link from "next/link";
import { projects } from "@/lib/data";
import { Container } from "./Section";
import { Reveal } from "./Reveal";
import { FifthPanel } from "./Fifth";

/** Where the work happened: one panel per atlas station, in the atlas's order.
 *  On a wide screen each panel is a screen tall and the atlas flies to its
 *  place as the panel reaches the middle; below that it is a short list. The
 *  numbers live in Work, once; a panel names the place and the work done there. */

const bySlug = (slug: string) => {
  const p = projects.find((x) => x.slug === slug);
  if (!p) throw new Error(`no project ${slug}`);
  return p;
};

type Panel = {
  place: string;
  coords: string;
  work: { name: string; href?: string; line: string }[];
};

function panels(): Panel[] {
  const porto = bySlug("tera-linkr");
  const unispot = bySlug("unispot");
  const planner = bySlug("network-planner");
  const engineher = bySlug("engineher");
  const keyblitz = bySlug("keyblitz");
  return [
    {
      place: "Porto",
      coords: "41.15° N · 8.61° W",
      work: [
        {
          name: porto.name,
          href: porto.caseStudyHref,
          line: `${porto.tagline}, built alone and in production.`,
        },
      ],
    },
    {
      place: "Algés, Lisbon",
      coords: "38.70° N · 9.23° W",
      work: [
        {
          name: unispot.name,
          href: unispot.caseStudyHref,
          line: `${unispot.tagline}. It ran NOS Alive 2026, 9 to 11 July.`,
        },
      ],
    },
    {
      place: "Luxembourg",
      coords: "49.80° N · 6.12° E",
      work: [
        {
          name: planner.name,
          href: planner.caseStudyHref,
          line: `${planner.tagline}, for a Luxembourg transport authority.`,
        },
      ],
    },
    {
      place: "FEUP, Porto",
      coords: "41.18° N · 8.60° W",
      work: [
        {
          name: engineher.name,
          href: engineher.caseStudyHref,
          line: `${engineher.tagline}, for a FEUP software engineering course, with four teammates.`,
        },
        {
          name: keyblitz.name,
          href: keyblitz.caseStudyHref,
          line: `${keyblitz.tagline.replace(" — ", ", ")}, for FEUP’s computer laboratory course, with three teammates.`,
        },
      ],
    },
  ];
}

export function Journey() {
  return (
    <section
      id="places"
      aria-labelledby="places-title"
      className="border-t border-border lg:border-t-0"
    >
      <Container>
        {/* on lg the section rule stops at the text column, so it never runs under the atlas */}
        <div className="journey-col lg:w-1/2 lg:border-t lg:border-border lg:pr-16">
          <Reveal>
            <p className="mono-label pt-16 sm:pt-20">Where the work happened</p>
            <h2 id="places-title" className="t-title mt-5">
              Four places, one year.
            </h2>
          </Reveal>
          <ol className="journey-list mt-6 lg:mt-0">
            {panels().map((p, i) => (
              <li
                key={p.place}
                data-atlas-station={i}
                className="journey-panel border-t border-border py-3 lg:flex lg:min-h-[92vh] lg:flex-col lg:justify-center lg:border-t-0 lg:py-0"
              >
                {/* below lg: one ruled row per place, `place  project →`; the coordinates, the line and the second link return at lg */}
                <Reveal className="max-lg:flex max-lg:items-baseline max-lg:justify-between max-lg:gap-4">
                  {/* the place is the headline; the work done there follows it */}
                  <div className="max-lg:shrink-0">
                    <p className="mono-label max-lg:hidden">{p.coords}</p>
                    <p
                      className="t-section mt-3 text-accent-text max-lg:mt-0 max-lg:text-2xl max-lg:leading-none"
                      aria-hidden
                    >
                      {p.place}
                    </p>
                  </div>
                  <div className="mt-8 space-y-6 max-lg:mt-0 max-lg:space-y-0 max-lg:text-right">
                    {p.work.map((w) => (
                      <div key={w.name}>
                        <h3 className="font-serif text-[clamp(1.75rem,2.4vw,2.5rem)] leading-[1.05] text-text max-lg:text-lg">
                          <span className="sr-only">{p.place}: </span>
                          {w.href ? (
                            <Link
                              href={w.href}
                              className="link-quiet max-lg:inline-flex max-lg:min-h-11 max-lg:items-center"
                            >
                              <ViewTransition
                                name={`case-${w.href.split("/").pop()}`}
                              >
                                <span className="inline-block">{w.name}</span>
                              </ViewTransition>
                            </Link>
                          ) : (
                            w.name
                          )}
                        </h3>
                        <p className="t-body mt-2 max-w-[30rem] text-text-muted max-lg:hidden">
                          {w.line}
                        </p>
                      </div>
                    ))}
                  </div>
                  {p.work.length === 1 && p.work[0].href && (
                    <p className="mt-6 text-sm max-lg:hidden">
                      <Link
                        href={p.work[0].href}
                        className="accent-underline inline-flex min-h-11 items-center"
                      >
                        Read the case study&nbsp;→
                      </Link>
                    </p>
                  )}
                </Reveal>
              </li>
            ))}
            <FifthPanel />
          </ol>
        </div>
      </Container>
    </section>
  );
}
