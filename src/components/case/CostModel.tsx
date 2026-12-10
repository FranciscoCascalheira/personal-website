import { costModel, validation } from "@/lib/case-study-planner";

/** fig. 1 — the cost model's structure, set as a ruled ledger: what each
 *  block is charged per, what is in it, and the margin the concession formula
 *  adds. Static; the structure is the content. */
export function CostModelLedger() {
  const { parameters } = costModel;
  return (
    <figure className="border-y border-border-strong" aria-labelledby="planner-fig1">
      <ol>
        {costModel.blocks.map((b, i) => (
          <li
            key={b.name}
            className={`grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[190px_150px_minmax(0,1fr)_auto] sm:items-baseline ${i > 0 ? "border-t border-border" : ""}`}
          >
            <span className="mono-label">{b.unit}</span>
            <span className="text-base font-medium text-text">{b.name}</span>
            <span className="text-sm leading-relaxed text-text-muted">{b.items}</span>
            <span className="font-mono text-xs tabular-nums text-text">{b.margin}</span>
          </li>
        ))}
      </ol>
      {/* 31 parameters as 31 marks: filled = a value read in a primary source,
          hollow = uncertain, carried as a range. */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border py-5">
        {/* two groups, so a narrow screen breaks between the kinds, never inside one */}
        <span className="flex flex-wrap gap-1" aria-hidden>
          <span className="flex gap-1">
            {Array.from({ length: parameters.sourced }, (_, i) => (
              <span key={i} className="size-2.5 bg-text" />
            ))}
          </span>
          <span className="flex gap-1">
            {Array.from({ length: parameters.uncertain }, (_, i) => (
              <span key={i} className="size-2.5 border border-text-faint" />
            ))}
          </span>
        </span>
        <span className="text-sm text-text-muted">
          <span className="text-text">{parameters.sourced}</span> parameters read in a primary source ·{" "}
          <span className="text-text">{parameters.uncertain}</span> uncertain, each carried as a range
        </span>
      </div>
      <figcaption id="planner-fig1" className="border-t border-border-strong py-3">
        <span className="mono-label mr-3">fig. 1</span>
        <span className="text-sm leading-relaxed text-text-muted">{costModel.caption}</span>
      </figcaption>
    </figure>
  );
}

/** fig. 2 — five models, each scored on costs it had not seen. One bar per
 *  model on a shared 0–20% scale. Amber marks the model that shipped; the
 *  least-squares row is struck because its fit is as good and its meaning is
 *  not (a negative price per kilometre). */
/** n: the figure's number where it stands. Off its case page fig. 1 is not
 *  beside it, so the notes stop pointing at it. */
/** topRule: false where a rule already sits directly above (the home exhibit). */
export function CostValidation({ n = 2, topRule = true }: { n?: number; topRule?: boolean }) {
  const MAX = 20;
  return (
    <figure className={`${topRule ? "border-t " : ""}border-b border-border-strong`} aria-labelledby="planner-fig2">
      <ol className="space-y-4 py-8">
        {validation.models.map((m) => (
          <li key={m.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1.5 sm:grid-cols-[250px_minmax(0,1fr)_auto] sm:items-center">
            <span className={`text-sm leading-tight ${"broken" in m && m.broken ? "text-text-muted line-through decoration-text-faint" : "text-text"}`}>
              {m.name}
            </span>
            <span className="order-3 col-span-2 sm:order-none sm:col-span-1">
              <span aria-hidden className="block h-2.5 w-full bg-border/60">
                <span
                  className={`block h-full ${m.mine ? "bg-accent" : "bg-text-faint"}`}
                  style={{ width: `${(m.error / MAX) * 100}%` }}
                />
              </span>
              <span className="mt-1 block text-sm leading-relaxed text-text-muted">{n === 2 ? m.note : m.note.replace(" in fig. 1", "")}</span>
            </span>
            <span className="w-14 text-right font-mono text-sm tabular-nums text-text">
              {m.error.toFixed(1)}%
            </span>
          </li>
        ))}
      </ol>
      <p className="mono-label border-t border-border py-3">
        model · mean absolute error, out of sample · scale 0–{MAX}%
      </p>
      <figcaption id="planner-fig2" className="border-t border-border-strong py-3">
        <span className="mono-label mr-3">fig. {n}</span>
        <span className="text-sm leading-relaxed text-text-muted">{validation.caption}</span>
      </figcaption>
    </figure>
  );
}
