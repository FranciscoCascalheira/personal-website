import { Section } from "./Section";
import { Reveal } from "./Reveal";
import { skills } from "@/lib/data";

/** No chip soup: the stack is an inventory, so it is typeset as one —
 *  ruled rows, mono group labels, plain text separated by middots. */
export function Stack() {
  return (
    <Section
      id="stack"
      index="04"
      label="Stack"
      title="What I build with."
      lede="TypeScript on both ends and Postgres underneath for products; Python where the problem is data."
      minor
    >
      {/* fills the content column so its right edge meets the deck's — the two
          share a boundary and the deck reads as a deck, not a floating lede */}
      <dl>
        {skills.map((group, i) => (
          <Reveal
            key={group.group}
            delay={i * 50}
            className="sheet gap-y-2 border-t border-border py-5"
          >
            <dt className="mono-label col-span-full pt-1 md:col-span-3">{group.group}</dt>
            <dd className="t-body col-span-full text-text md:col-span-9">
              {group.items.join(" · ")}
            </dd>
          </Reveal>
        ))}
        <div aria-hidden className="h-px w-full bg-border" />
      </dl>
    </Section>
  );
}
