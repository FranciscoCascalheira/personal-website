// The ledger `verify-claims --ledger` writes at the Lenovo, read by name.
// A page numeral is tied to its check with <Claim check="…">; a name that is not
// in the ledger throws, at build and in claims.test.ts. Server-side only: the
// layer fetches the ledger itself when the switch is first turned on.
import ledger from "@/data/claims-ledger.json";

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
  "bars run": "unispot · bars run",
  "staff rostered": "unispot · staff rostered",
  "clock events": "unispot · clock events",
  releases: "engineher releases · data.ts metric",
  "automated tests": "engineher tests · data.ts metric",
  "lines of C": "keyblitz · lines of C",
  "page proposal": "planner · proposal length",
  "cost-model error": "planner · figures match the repository's documentation",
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
    "cost-model error": "planner · figures match the repository's documentation",
    "of routes within 10%": "planner · figures match the repository's documentation",
    "page proposal": "planner · proposal length",
  },
};
