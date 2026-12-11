// The ledger `verify-claims --ledger` writes at the Lenovo, read by name.
// A page numeral is tied to its check with <Claim check="…">; a name that is not
// in the ledger throws, at build and in claims.test.ts. Server-side only: the
// layer carries the ledger in its own chunk, loaded when the switch is first turned on.
//
// Only a check that reads the number the page prints may be tied to it. The cards
// in data.ts have their own checks for commits, positions, releases and tests; the
// other card figures are left untagged on purpose (the checks read other copies).
import ledger from "../data/claims-ledger.json" with { type: "json" };

export const checkedAt: string = ledger.checkedAt;
export const checks: readonly { name: string; detail: string }[] = ledger.checks;

/** every ledger row with this name (the atlas checks repeat one) */
export function ledgerRows(name: string) {
  return checks.filter((c) => c.name === name);
}

/** The checks behind the numerals of the cards in data.ts, by the label printed under them. */
export const cardChecks: Record<string, string> = {
  "solo commits": "commit count · data.ts metric",
  "internship positions": "positions · every claim site agrees",
  releases: "engineher releases · data.ts metric",
  "automated tests": "engineher tests · data.ts metric",
  "bars run": "ledger card · bars run",
  "staff rostered": "ledger card · staff rostered",
  "clock events": "ledger card · clock events",
  "lines of C": "ledger card · lines of C",
  "cost-model error": "ledger card · cost-model error",
  "page proposal": "ledger card · page proposal",
};

/** The checks behind each case study's abstract metrics, by the label printed under them. */
export const abstractChecks: Record<string, Record<string, string>> = {
  opportonities: {
    "commits, all mine": "commit count · abstract metric",
    "internship positions": "positions · checked against production",
    "relational models": "model count · abstract",
  },
  unispot: {
    "bars run": "unispot · bars run",
    "staff rostered": "unispot · staff rostered",
    shifts: "unispot · shifts",
    "clock events": "unispot · clock events",
  },
  engineher: {
    releases: "engineher releases · abstract metric",
    "automated tests": "engineher tests · abstract metric",
  },
  keyblitz: { "lines of C": "keyblitz · lines of C" },
  "network-planner": {
    "of 215 commits": "planner commits · case study",
    "cost-model error": "planner · strip figures match the documentation",
    "of routes within 10%": "planner · strip figures match the documentation",
    "page proposal": "planner · proposal length",
  },
};
