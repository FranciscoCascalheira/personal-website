import { Section } from "./Section";
import { Reveal } from "./Reveal";
import { trajectory, type Experience } from "@/lib/data";

// Categories are encoded by ink weight, not hue — the one accent stays the
// law and green stays reserved for "live/OK" elsewhere on the record.
const kindDot: Record<Experience["kind"], string> = {
  work: "bg-accent",
  leadership: "bg-text",
  education: "bg-text-muted",
  cert: "bg-text-faint",
};

/** The trajectory, stacked against one drawn rule at every width: dates read
 *  down a column, and nothing hides past the edge. */
export function Path() {
  return (
    <Section
      id="path"
      index="02"
      label="Path"
      title="How I got here."
      lede="Work, study and what I took on beside them, current roles first."
      minor
    >
      <Reveal>
        <ol
          aria-label="Trajectory, in reverse chronological order"
          className="flex flex-col gap-10"
        >
          {trajectory.map((item) => (
            <li
              key={`${item.role}-${item.period}`}
              className="relative border-l border-border pl-6"
            >
              <span
                className={`absolute -left-[4.5px] top-1.5 size-2 rounded-full ${kindDot[item.kind]}`}
                aria-hidden
              />
              <p className="mono-label">{item.period}</p>
              <h3 className="mt-3 font-serif text-[1.75rem] leading-[1.05] text-text">
                {item.role}
              </h3>
              <p className="mt-1 text-sm text-accent-text">{item.org}</p>
              <p className="measure mt-3 text-[0.95rem] leading-relaxed text-text-muted">
                {item.note}
              </p>
            </li>
          ))}
        </ol>
      </Reveal>
    </Section>
  );
}
