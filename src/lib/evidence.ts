// How each ledger check is made: the command or source verify-claims.mjs uses.
// The ledger records only name, detail and date; this adds the method, the case
// the check belongs to, and the public source when there is one. Keyed by the
// ledger name; evidence.test.ts keeps the two in step and keeps private paths,
// addresses and repository names out of the strings.
import { abstractChecks, cardChecks, checks } from "./claims";

export type EvidenceGroup =
  | "opportonities" | "unispot" | "engineher" | "keyblitz" | "network-planner" | "site" | "other";

type Entry = { group: EvidenceGroup; method: string; source?: string /* a publicRecord id */ };

const GIT = "git shortlog -sn master";

export const evidence: Record<string, Entry> = {
  "sole author on master": { group: "opportonities", method: GIT },
  "commit count · abstract metric": { group: "opportonities", method: `${GIT}, against the figure in the case study` },
  "commit count · data.ts metric": { group: "opportonities", method: `${GIT}, against the figure on the project card` },
  "commit count · hero docket": { group: "opportonities", method: `${GIT}, against the figure in the cover’s ledger` },
  "commit count · fig. 0 cartouche": { group: "opportonities", method: `${GIT}, against the figure engraved on fig. 0` },
  "note · unmerged work exists": { group: "opportonities", method: "git rev-list --count --all, minus the master count" },
  "fig. 0 programme name": { group: "opportonities", method: "grep -rioF the engraved name through the platform’s source" },
  "model count · abstract": { group: "opportonities", method: "count of `model` blocks in schema.prisma" },
  "model count · fig. 0 cartouche": { group: "opportonities", method: "count of `model` blocks in schema.prisma" },
  "fig. 3 docket · matches git": { group: "opportonities", method: "git log -1 and git show --numstat on the audit commit" },
  "decisions · every cited commit exists on master": { group: "opportonities", method: "git log master --grep, once per cited commit message" },
  "audit commit a380592 is history, not an advisory": { group: "opportonities", method: "git merge-base --is-ancestor, then git rev-list --count" },
  "positions · footnote names the count and a date": { group: "opportonities", method: "the footnote must name count(*), carry a date, and never name sum(slot_number)" },
  "placements · PLACEMENTS.placed agrees with the allocation minutes": {
    group: "opportonities", method: "the placed count in the site’s source against “places filled” in the transcribed minutes", source: "allocation",
  },
  "positions · every claim site agrees": { group: "opportonities", method: "every place that states the count, compared with every other" },
  "positions · checked against production": { group: "opportonities", method: "select count(*) from vacancies, on the production Postgres" },
  "positions · slot_number is still an ordinal, not a count": {
    group: "opportonities", method: "max(slot_number) = count(*) and distinct, per company, on the production Postgres",
  },
  "public record · every cited source is still the document cited": {
    group: "opportonities", method: "curl each cited URL; it must answer 200 and contain its proof string", source: "programme",
  },
  "nav · flagship links to its case study": { group: "site", method: "the flagship entry in data.ts must carry a caseStudyHref" },
  "nav · every case-study route exists": { group: "site", method: "each caseStudyHref must have a page.tsx under src/app" },
  "availability · re-stated within 90 days": { group: "site", method: "site.availability.asOf must be within 90 days of the run" },
  "unispot commits · case study": { group: "unispot", method: "git shortlog -sne HEAD, the three authors counted" },
  "unispot commits · ledger": { group: "unispot", method: "git shortlog -sne HEAD, the three authors counted" },
  "unispot · collaborative, not solo": { group: "unispot", method: "git shortlog -sne HEAD: three authors, none of them all" },
  "unispot · model count": { group: "unispot", method: "count of `model` blocks in schema.prisma" },
  "unispot · bars run": { group: "unispot", method: "count(*) from \"Posto\" where kind = 'BAR', event NOS-2026" },
  "unispot · staff rostered": { group: "unispot", method: "count(distinct \"employeeId\") from \"EventAssignment\", event NOS-2026" },
  "unispot · shifts": { group: "unispot", method: "count(*) from \"Shift\", event NOS-2026" },
  "unispot · clock events": { group: "unispot", method: "count(*) from \"TimeEvent\", event NOS-2026" },
  "unispot · database bars are the map's green set": { group: "unispot", method: "the numbered BAR codes in the database against the green nodes of fig. 0" },
  "unispot public record · every cited source is still the document cited": {
    group: "unispot", method: "curl each cited URL; it must answer 200 and contain its proof string", source: "festival",
  },
  "engineher · commit split": { group: "engineher", method: "git shortlog -sne main, the five people’s addresses mapped to five names" },
  "engineher releases · abstract metric": { group: "engineher", method: "git tag, counted" },
  "engineher releases · data.ts metric": { group: "engineher", method: "git tag, counted" },
  "engineher tests · abstract metric": { group: "engineher", method: "test( and testWidgets( calls in the Dart tests, plus the Firestore rules suite" },
  "engineher tests · data.ts metric": { group: "engineher", method: "test( and testWidgets( calls in the Dart tests, plus the Firestore rules suite" },
  "engineher · CI workflow present": { group: "engineher", method: "the workflow file exists in the repository" },
  "engineher · fig. 3 cadence matches git": { group: "engineher", method: "git log main --format=%ae|%ad, counted per person per month" },
  "engineher · assessment matches the rubric": { group: "engineher", method: "the course’s grading spreadsheet, this team’s own sheet only" },
  "engineher · fig. 4 activity scores match the rubric": { group: "engineher", method: "the course’s grading spreadsheet, this team’s own sheet only" },
  "engineher · fig. 4 climb is the real sequence": { group: "engineher", method: "the course’s grading spreadsheet, the “Manage issues” row" },
  "engineher · pull requests (§4.2)": { group: "engineher", method: "one GitHub GraphQL call: author and mergedBy of every pull request" },
  "keyblitz · lines of C": { group: "keyblitz", method: "find project/src -name '*.c' -o -name '*.h' | xargs cat | wc -l" },
  "keyblitz · four interrupt lines": { group: "keyblitz", method: "count of _subscribe_int( calls in main.c" },
  "keyblitz · the RTC driver is mine": { group: "keyblitz", method: "git blame --line-porcelain devices/rtc.c; the majority of lines must be mine" },
  "keyblitz · the interface layer is mine": { group: "keyblitz", method: "git blame --line-porcelain game/ui.c; the majority of lines must be mine" },
  "keyblitz · fig. 2 · the RTC decodes BCD": { group: "keyblitz", method: "devices/rtc.c must contain the BCD conversion fig. 2 draws" },
  "planner commits · case study": { group: "network-planner", method: "git log origin/main --no-merges --until=2026-11-14 --format=%an" },
  "planner commits · ledger": { group: "network-planner", method: "git log origin/main --no-merges --until=2026-11-14 --format=%an" },
  "planner · two colleagues": { group: "network-planner", method: "the distinct authors in that same log" },
  "planner · figures match the repository's documentation": { group: "network-planner", method: "each quoted figure must appear verbatim in the backend’s README" },
  "planner · every cited commit exists and is mine": { group: "network-planner", method: "git log origin/main --no-merges --author, by subject line" },
  "planner · tests": { group: "network-planner", method: "grep for `def test_` in the backend; the front end’s *.test.ts(x) files, counted" },
  "planner · proposal length": { group: "network-planner", method: "pdfinfo on the proposal and the compliance matrix that went in" },
  "student app · commits, sole author": { group: "other", method: "git shortlog -sn HEAD and git rev-list --count HEAD" },
  "student app · test files": { group: "other", method: "find src -name '*.test.ts*' | wc -l" },
  "atlas · stations found": { group: "site", method: "the station table in the atlas source must list all six" },
  "atlas · porto on its relief": { group: "site", method: "the station’s coordinates against the bounds in the relief file’s header" },
  "atlas · alges on its relief": { group: "site", method: "the station’s coordinates against the bounds in the relief file’s header" },
  "atlas · luxembourg on its relief": { group: "site", method: "the station’s coordinates against the bounds in the relief file’s header" },
  "atlas · feup on its relief": { group: "site", method: "the station’s coordinates against the bounds in the relief file’s header" },
};

/** the groups of the register, in the order the dossier numbers them */
export const groups: { id: EvidenceGroup; title: string; href?: string }[] = [
  { id: "opportonities", title: "opPORTOnities", href: "/work/opportonities" },
  { id: "unispot", title: "UniSpot", href: "/work/unispot" },
  { id: "engineher", title: "EngineHER", href: "/work/engineher" },
  { id: "keyblitz", title: "KeyBlitz", href: "/work/keyblitz" },
  { id: "network-planner", title: "Network planner", href: "/work/network-planner" },
  { id: "site", title: "The site itself" },
  { id: "other", title: "Other work" },
];

/** ledger rows with their method and group, ids unique ("-2", "-3" for repeats) */
export function register() {
  const seen = new Map<string, number>();
  return checks.map((c) => {
    const base = c.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    const e = evidence[c.name];
    return { ...c, id: n > 1 ? `${base}-${n}` : base, ...e };
  });
}

/** where the numeral a check stands behind is printed, if the page prints it */
export function pageOf(name: string): string | undefined {
  for (const [c, m] of Object.entries(abstractChecks)) if (Object.values(m).includes(name)) return `/work/${c}`;
  if (Object.values(cardChecks).includes(name)) return "/";
}
