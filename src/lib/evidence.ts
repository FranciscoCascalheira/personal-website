// How each ledger check is made: the command or source verify-claims.mjs uses.
// The ledger records only name, detail and date; this adds the method, the case
// the check belongs to, and the public source when there is one. Keyed by the
// ledger name; evidence.test.ts keeps the two in step and keeps private paths,
// addresses and repository names out of the strings.
import { abstractChecks, cardChecks, checks } from "./claims.ts";

export type EvidenceGroup =
  | "opportonities" | "unispot" | "engineher" | "keyblitz" | "network-planner" | "site" | "other";

type Entry = { group: EvidenceGroup; method: string; source?: string /* a publicRecord id */ };

const GIT = "git shortlog -sn master";

export const evidence: Record<string, Entry> = {
  "planner · strip figures match the documentation": { group: "network-planner", method: "the two percentages on the case page’s strip, against the repository README" },
  "ledger card · bars run": { group: "unispot", method: "the home page card against the case study’s figure, itself checked against production" },
  "ledger card · staff rostered": { group: "unispot", method: "the home page card against the case study’s figure, itself checked against production" },
  "ledger card · clock events": { group: "unispot", method: "the home page card against the case study’s figure, itself checked against production" },
  "ledger card · lines of C": { group: "keyblitz", method: "the home page card against the case study’s figure, itself counted with wc -l" },
  "ledger card · cost-model error": { group: "network-planner", method: "the home page card against the case study’s figure, itself checked against the README" },
  "ledger card · page proposal": { group: "network-planner", method: "the home page card against the case study’s figure, itself checked with pdfinfo" },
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

/** What each check shows, in a sentence a reader can take in; only what the ledger detail and the method prove. */
export const says: Record<string, string> = {
  "planner · strip figures match the documentation": "9.9% error and 85.9% of routes within 10% — the case page states them as the repository’s README does.",
  "ledger card · bars run": "18 bars — the home page card says what the case study says.",
  "ledger card · staff rostered": "209 staff — the home page card says what the case study says.",
  "ledger card · clock events": "944 clock events — the home page card says what the case study says.",
  "ledger card · lines of C": "4.8k lines of C — the home page card says what the case study says.",
  "ledger card · cost-model error": "9.9% cost-model error — the home page card says what the case study says.",
  "ledger card · page proposal": "51-page proposal — the home page card says what the case study says.",
  "sole author on master": "One author wrote all of master — git lists 294 commits, all under one name.",
  "commit count · abstract metric": "294 commits — the case study’s figure matches the git history.",
  "commit count · data.ts metric": "294 commits — the project card’s figure matches the git history.",
  "commit count · hero docket": "294 commits — the cover’s ledger matches the git history.",
  "commit count · fig. 0 cartouche": "294 commits — the figure engraved on fig. 0 matches the git history.",
  "note · unmerged work exists": "14 more commits sit on branches that never merged; the site counts master’s 294 on purpose.",
  "fig. 0 programme name": "The programme name engraved on fig. 0 appears 45 times in the platform’s source.",
  "model count · abstract": "12 data models — the schema defines exactly 12.",
  "model count · fig. 0 cartouche": "12 data models — the figure on fig. 0 matches the schema.",
  "fig. 3 docket · matches git": "The audit commit’s docket (date, 34 files, +628 −193) matches what git reports.",
  "decisions · every cited commit exists on master": "All 4 commits the decision log cites exist on master.",
  "audit commit a380592 is history, not an advisory": "The audit commit is part of master’s history, with 74 commits after it.",
  "positions · footnote names the count and a date": "The footnote on 99 positions names its query and the date, 16 Jul 2026.",
  "placements · PLACEMENTS.placed agrees with the allocation minutes": "60 young people placed — the council’s allocation minutes list 60 places filled.",
  "positions · every claim site agrees": "99 positions — all 3 places that state it say the same number.",
  "positions · checked against production": "99 positions — the production database holds 99 vacancy rows.",
  "positions · slot_number is still an ordinal, not a count": "Counting rows gives the right number: all 60 companies number their slots 1 to n.",
  "public record · every cited source is still the document cited": "All 4 public sources the case study cites still answer with the text it quotes.",
  "nav · flagship links to its case study": "The flagship project on the home page links to its case study.",
  "nav · every case-study route exists": "All 5 case-study pages the site links to exist.",
  "availability · re-stated within 90 days": "“Available for work” was last stated on 11 Dec 2026, inside the 90-day limit.",
  "unispot commits · case study": "523 of 596 commits are mine — the case study’s split matches git.",
  "unispot commits · ledger": "523 of 596 commits are mine — the cover’s ledger matches git.",
  "unispot · collaborative, not solo": "Three people committed; two colleagues wrote the other 73.",
  "unispot · model count": "18 data models — the caption matches the schema.",
  "unispot · bars run": "18 bars run — the festival database holds 18 bar stations for NOS 2026.",
  "unispot · staff rostered": "209 staff rostered — the festival database holds 209 distinct employees.",
  "unispot · shifts": "614 shifts — the festival database holds 614 shift rows.",
  "unispot · clock events": "944 clock events — the festival database holds 944 time records.",
  "unispot · database bars are the map's green set": "The 12 numbered bars in the database are exactly the green nodes on the festival map.",
  "unispot public record · every cited source is still the document cited": "Both public sources the UniSpot case cites still answer with the text it quotes.",
  "engineher · commit split": "I wrote 109 of 320 commits in a team of five; no one wrote more than 34.1%.",
  "engineher releases · abstract metric": "4 releases — the case study matches the repository’s tags.",
  "engineher releases · data.ts metric": "4 releases — the project card matches the repository’s tags.",
  "engineher tests · abstract metric": "127 automated tests — the case study matches a count of the test calls.",
  "engineher tests · data.ts metric": "127 automated tests — the project card matches a count of the test calls.",
  "engineher · CI workflow present": "The repository has a continuous-integration workflow file.",
  "engineher · fig. 3 cadence matches git": "Fig. 3’s five lanes over three months add up to git’s 320 commits.",
  "engineher · assessment matches the rubric": "The team’s 4.3 and 0.538 of 0.600 match the course’s grading sheet.",
  "engineher · fig. 4 activity scores match the rubric": "All 9 activity scores on fig. 4 match the team’s grading sheet.",
  "engineher · fig. 4 climb is the real sequence": "The climb on fig. 4 (5, 8, 17, 19) is the grading sheet’s own sequence.",
  "engineher · pull requests (§4.2)": "All 5 pull requests I opened are accounted for; teammates merged 12 of 35.",
  "keyblitz · lines of C": "4.8k lines of C — a count of the project’s source files gives 4,830.",
  "keyblitz · four interrupt lines": "Four devices subscribe to interrupts in main.c: timer, keyboard, mouse and clock.",
  "keyblitz · the RTC driver is mine": "I wrote 92 of the 146 lines in the clock driver (63%), by git blame.",
  "keyblitz · the interface layer is mine": "I wrote all 35 lines of the interface layer, by git blame.",
  "keyblitz · fig. 2 · the RTC decodes BCD": "The clock driver converts BCD to binary, as fig. 2 shows.",
  "planner commits · case study": "172 of 215 commits are mine — the case study matches git.",
  "planner commits · ledger": "172 of 215 commits are mine — the cover’s ledger matches git.",
  "planner · two colleagues": "Two other people committed to the planner before the code stop.",
  "planner · figures match the repository's documentation": "All 12 figures quoted for the planner appear in the repository’s own README.",
  "planner · every cited commit exists and is mine": "All 5 commits the case study cites exist, and I authored them.",
  "planner · tests": "363 backend tests and 33 front-end test files, counted on 8 Dec 2026.",
  "planner · proposal length": "The technical proposal runs 51 pages and the requirements matrix 13.",
  "student app · commits, sole author": "The student app has 517 commits, all by one author.",
  "student app · test files": "The student app has 52 test files.",
  "atlas · stations found": "All 6 places the atlas shows are in its station table.",
  "atlas · porto on its relief": "Each Porto station sits inside the area its relief model covers.",
  "atlas · alges on its relief": "Alges sits inside the area its relief model covers.",
  "atlas · luxembourg on its relief": "Luxembourg sits inside the area its relief model covers.",
  "atlas · feup on its relief": "FEUP sits inside the area its relief model covers.",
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
    return { ...c, id: n > 1 ? `${base}-${n}` : base, ...e, says: says[c.name] };
  });
}

/** where the numeral a check stands behind is printed, if the page prints it */
export function pageOf(name: string): string | undefined {
  for (const [c, m] of Object.entries(abstractChecks)) if (Object.values(m).includes(name)) return `/work/${c}`;
  if (Object.values(cardChecks).includes(name)) return "/";
}
