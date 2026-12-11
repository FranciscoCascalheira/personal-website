import { Section } from "./Section";
import { Reveal } from "./Reveal";
import { site } from "@/lib/site";
import { NextSlots } from "./agenda/NextSlots";

function LinkButton({
  href,
  label,
  external,
}: {
  href: string;
  label: string;
  external?: boolean;
}) {
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      className="group inline-flex min-h-11 items-center gap-2 border border-border-strong px-5 py-3 text-sm text-text transition-colors hover:bg-bg-elevated"
    >
      {label}
      <span
        className="text-text-faint transition-transform group-hover:translate-x-0.5"
        aria-hidden
      >
        ↗
      </span>
    </a>
  );
}

/** No card around the ask. The email is set like a closing line of the
 *  document — serif, big, ruled above and below. */
export function Contact() {
  const stated = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${site.availability.asOf}T00:00:00Z`));

  return (
    <Section
      id="contact"
      index="04"
      label="Contact"
      title="Write to me."
      lede={`I graduate in July 2027 and can start full-time on ${site.availability.from}, as an EU citizen${site.availability.open ? `, for ${site.availability.seeking}` : ""}. Write, or take one of the open times below.`}
    >
      <Reveal>
        {site.availability.open ? (
          /* Dated, because it is the only line here that rots without anyone
             touching it — see the note in site.ts. */
          <p className="mono-label border-t border-border pt-6">
            {`Available full-time from ${site.availability.from} · ${site.availability.seekingShort} · stated ${stated}`}
          </p>
        ) : (
          <div className="border-t border-border pt-6" />
        )}
        <a
          href={`mailto:${site.email}`}
          className="tap group mt-8 block font-serif text-[clamp(1.4rem,4.8vw,5rem)] leading-[1] tracking-[-0.015em] text-text [overflow-wrap:anywhere]"
        >
          <span className="accent-underline">{site.email}</span>
          <span
            className="ml-3 hidden text-text-faint sm:inline-block transition-transform group-hover:translate-x-1"
            aria-hidden
          >
            →
          </span>
        </a>

        <NextSlots />

        <div className="mt-10 flex flex-wrap gap-3 border-y border-border py-8">
          <LinkButton href={site.socials.linkedin} label="LinkedIn" external />
          <LinkButton href={site.socials.github} label="GitHub" external />
          <LinkButton href={site.cv} label="Download CV" external />
        </div>
      </Reveal>
    </Section>
  );
}
