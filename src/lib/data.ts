// Structured content. Every metric here is defensible from real evidence
// (solo commit counts, production status, aggregate vacancy counts). No repo
// links to employer IP; case studies describe, they don't expose.

/** Five states, and each one is a fact about who depends on the thing:
 *
 *    In production  — people who are not me depend on it today.
 *    In development — it is being written now.
 *    Submitted      — handed in as part of a public tender bid.
 *    Public         — the code and a running instance are open to anyone.
 *    Delivered      — handed over and accepted; nobody is adding to it.
 *
 *  The rungs used to be "In production | Shipped | Delivered", which read like a
 *  ladder and defined nothing. "Shipped" was the worst of them: it dressed a
 *  demo on a generated subdomain in the same word as a municipal platform with
 *  real users, and it sat on a card whose own summary said "ready to deploy".
 *  A word that flatters every rung equally is not a status. It is decoration. */
export type Status = "In production" | "In development" | "Submitted" | "Public" | "Delivered";

// The ledger's key. The status term is the data token (mono, like the column
// it defines); its gloss is a sentence, so it is set in sans — mono is for
// glancing at, never for reading.
export const statusLegend: { term: Status; gloss: string }[] = [
  { term: "In production", gloss: "someone other than me depends on it today" },
  { term: "In development", gloss: "being written now" },
  { term: "Submitted", gloss: "handed in with a public tender bid" },
  { term: "Public", gloss: "code and a running instance anyone can open" },
  { term: "Delivered", gloss: "handed over, accepted, finished" },
];

export type Project = {
  slug: string;
  index: string;
  name: string;
  tagline: string;
  client?: string;
  year: string;
  role: string;
  status: Status;
  summary: string;
  contributions: string[];
  stack: string[];
  metrics: { value: string; label: string }[];
  flagship?: boolean;
  /** When set, the exhibit row links to its own deep-dive case study. */
  caseStudyHref?: string;
  /** Promotes the exhibit from a ledger row to the ruled SecondaryCase tier.
   *  A project can have a case study (and link to it from the ledger) without
   *  this — EngineHER does, deliberately: a team academic project reads
   *  quieter than the solo/lead ones, so it stays a linked ledger row. */
  secondaryCase?: boolean;
  /** Outside links a reader can open from the ledger row (public code, a
   *  running instance). Only for work whose source is mine to publish. */
  links?: { label: string; href: string }[];
};

export const projects: Project[] = [
  {
    slug: "tera-linkr",
    index: "01",
    name: "opPORTOnities",
    tagline: "A recruitment platform for the City of Porto",
    client: "Câmara Municipal do Porto · TERA",
    year: "2026",
    role: "Sole developer — requirements to deployment",
    status: "In production",
    flagship: true,
    caseStudyHref: "/work/opportonities",
    summary:
      "A full-stack recruitment platform for TERA, a youth-employment programme of Câmara Municipal do Porto. It connects young candidates with companies through profiles, vacancy listings and an end-to-end application pipeline. I own the entire system: I sat in requirements meetings with municipal stakeholders, designed the architecture, built it, and shipped it to production.",
    contributions: [
      "Designed the full data model — candidates, companies, vacancies and applications across 12 relational models.",
      "Built the API (Express + Prisma) and the React SPA, with auth, file uploads and transactional email.",
      "Ran the whole cycle solo: requirements gathering, architecture, implementation, deployment and maintenance.",
    ],
    stack: [
      "React",
      "TypeScript",
      "Node.js",
      "Express",
      "PostgreSQL",
      "Prisma",
      "Tailwind",
      "Zod",
      "Azure Blob",
    ],
    metrics: [
      { value: "294", label: "solo commits" },
      { value: "99", label: "internship positions" },
      { value: "12", label: "data models" },
      { value: "Live", label: "in production" },
    ],
  },
  {
    slug: "unispot",
    index: "02",
    name: "UniSpot",
    tagline: "A staffing console for festival bars",
    client: "FR Eventos",
    year: "2026",
    // The old card said "Sole developer / 223 solo commits" — both false. It is
    // collaborative: `git shortlog` on the repo (30 Sep 2026) says 596 commits
    // on main, 523 mine (two identities), 68 João Ferreira's, 5 André
    // Grasslin's. The engine (concurrency, tenancy, time) is mine; two
    // colleagues wrote interface. On a site whose headline is one thing built
    // alone, overclaiming a second is the cheapest way to make the true claim
    // worthless. See /work/unispot.
    role: "Lead developer — 523 of 596 commits, with two colleagues",
    status: "In development",
    caseStudyHref: "/work/unispot",
    secondaryCase: true,
    summary:
      "A staffing console for event bar operators: managers roster each bar, clock staff in and out, correct the record on the spot, and read off billable hours. It ran live at NOS Alive 2026 for FR Eventos — eighteen bars, 209 staff, three nights, from a container behind the main stage — and is still being built.",
    contributions: [
      "Ran the floor at NOS Alive 2026 for FR Eventos: 18 bars, 209 staff, 944 clock events over three nights.",
      "Designed the 18-model schema and wrote the concurrency, tenancy and operational-day logic.",
      "Made the console idempotent against a festival's dropping network, so a lost-acknowledgement retry no longer duplicates people or their hours.",
    ],
    stack: [
      "Next.js 15",
      "React 19",
      "TypeScript",
      "Prisma",
      "PostgreSQL",
      "iron-session",
      "Zod",
      "Railway",
    ],
    metrics: [
      { value: "18", label: "bars run" },
      { value: "209", label: "staff rostered" },
      { value: "944", label: "clock events" },
    ],
  },
  {
    slug: "network-planner",
    index: "03",
    name: "Transit network planner",
    tagline: "A public-transport planning platform for a tender bid",
    // The company and the buyer stay unnamed, as on the CV. Numbers come from
    // the private repository and are checked by verify-claims; no screenshots,
    // demo or client data appear on this site.
    client: "A Luxembourg transport authority (tender)",
    year: "2026",
    role: "Built most of it — 172 of 215 commits, with two colleagues",
    status: "Submitted",
    caseStudyHref: "/work/network-planner",
    secondaryCase: true,
    summary:
      "A planning platform for bus networks, built on open GTFS timetable data for a Luxembourg transport authority's tender: a line editor with routing, timetables and fleet sizing, a cost model, and population coverage of stops, in English and French.",
    contributions: [
      "Built most of the platform in three weeks on open GTFS data, at a data and AI company for the public sector.",
      "Wrote a bottom-up cost model and validated it against operator contracts it had not seen: 9.9% mean error.",
      "Wrote the 51-page technical proposal and the requirements matrix for the bid.",
    ],
    stack: ["Python", "FastAPI", "Next.js", "TypeScript", "PostgreSQL", "MapLibre"],
    metrics: [
      { value: "3", label: "weeks to the bid" },
      { value: "9.9%", label: "cost-model error" },
      { value: "51", label: "page proposal" },
    ],
  },
  {
    slug: "student-app",
    index: "04",
    name: "Unilinkr student app",
    tagline: "A student-work app, rebuilt in React Native",
    year: "2026",
    role: "Sole developer — 517 commits",
    status: "In development",
    summary:
      "The React Native (Expo) rebuild of the Unilinkr student app, launching next to replace the Flutter app in production since 2023.",
    contributions: [
      "I rebuilt it alone to replace the Flutter app in production since 2023: 52 test files under the Node test runner, and token refresh by session generation.",
    ],
    stack: ["React Native", "Expo", "TypeScript"],
    metrics: [],
  },
  {
    slug: "platform-security",
    index: "05",
    name: "Core platform security",
    tagline: "Security and reliability work on Unilinkr's main platform",
    year: "2026",
    role: "Security and reliability",
    status: "In production",
    summary:
      "Security and reliability work on the main Unilinkr platform, a student-work marketplace with 45,000 student accounts.",
    contributions: [
      "Closed an authentication bypass, removed SQL-injection vectors from analytics and search, added rate limiting and a CORS allowlist, wrapped the critical writes in transactions, and rebuilt the integration suite to run in CI.",
    ],
    stack: ["Node.js", "Express", "PostgreSQL"],
    metrics: [],
  },
  {
    slug: "veto",
    index: "06",
    name: "VETO",
    tagline: "An LLM agent that argues against an investment thesis",
    year: "2026",
    role: "Personal project — public code",
    status: "Public",
    links: [
      { label: "Open it", href: "https://veto-production.up.railway.app" },
      { label: "Code", href: "https://github.com/FranciscoCascalheira/veto" },
    ],
    summary:
      "An LLM agent that splits an investment thesis into falsifiable premises, verifies each with server-side web search, runs the bear case and issues a BLESSED or REFUSED verdict it defends or amends when contested.",
    contributions: [
      "It splits the thesis into falsifiable premises, checks each against fresh web sources, runs the bear case and issues a BLESSED or REFUSED verdict that it defends or amends when contested.",
    ],
    stack: ["Next.js", "TypeScript", "Claude API"],
    metrics: [],
  },
  {
    slug: "engineher",
    index: "07",
    name: "EngineHER",
    tagline: "A mentorship app tackling the gender gap in engineering",
    // 2025 was wrong: the repository was created 25 Feb 2026 and its four
    // releases are dated April and May 2026. The course is LEIC-ES 2025/26 —
    // the academic year, not the calendar one. An off-by-one that quietly aged
    // the work by twelve months in the wrong direction.
    year: "2026",
    // nbsp: "team of 5" broke across lines and left "OF 5" orphaned on its own
    role: "Architecture & integration — team of 5",
    status: "Delivered",
    caseStudyHref: "/work/engineher",
    summary:
      "A Flutter mobile app connecting female engineering students with mentors and role models. Built across three Agile sprints by a team of five, with a real CI pipeline and a thorough automated test suite. My focus was the architecture — data flow, system structure and the integration between components.",
    contributions: [
      "Owned data flow and system structure; integrated the pieces the team built.",
      "Shipped iteratively across three sprints to four tagged releases.",
      "Backed the app with GitHub Actions CI and 127 unit, widget, integration and rules tests.",
    ],
    stack: ["Flutter", "Dart", "Firebase", "Firestore", "GitHub Actions"],
    metrics: [
      { value: "4", label: "releases" },
      { value: "127", label: "automated tests" },
      { value: "5", label: "person team" },
    ],
  },
  {
    slug: "keyblitz",
    index: "08",
    name: "KeyBlitz",
    tagline: "A typing game on the metal — C on MINIX 3",
    // The register counterweight: the only case study that lives at the bottom
    // of the stack. Team of four, I was one; the grade (16.5) stays off the
    // page — the corroboration is that it runs. See /work/keyblitz.
    year: "2026",
    role: "RTC driver + interface layer — team of 4",
    status: "Delivered",
    caseStudyHref: "/work/keyblitz",
    summary:
      "A typing-speed game for MINIX 3, built for FEUP's Computer Laboratory course from raw device drivers up — no engine, no graphics library, every frame written to the VBE framebuffer by hand. My part was the interrupt-driven RTC driver and the game's whole interface layer; three teammates wrote the keyboard, mouse, timer and video drivers.",
    contributions: [
      "Wrote an interrupt-driven RTC driver and the game's interface layer — menu, on-screen keyboard, and text rendered glyph by glyph into the framebuffer.",
      "Worked in C on MINIX 3, driving hardware through interrupts and reading device registers directly — no libraries underneath.",
      "One of four; the counterweight to a dossier that otherwise lives at the top of the stack.",
    ],
    stack: ["C", "MINIX 3", "VBE framebuffer", "i8042 / PS-2", "Interrupts"],
    metrics: [
      { value: "5", label: "devices driven" },
      { value: "0", label: "graphics libraries" },
      { value: "4.8k", label: "lines of C" },
    ],
  },
];

export type Experience = {
  role: string;
  org: string;
  period: string;
  note: string;
  kind: "work" | "leadership" | "education" | "cert";
};

export const trajectory: Experience[] = [
  {
    role: "Head of Product",
    org: "Universal Linker (Unilinkr)",
    period: "Jan 2026 — Present",
    note: "A student-work marketplace with 45,000 student accounts. Head of Product since May 2026, software engineer before that. Sole developer of the City of Porto's internship platform and of the new React Native student app; lead developer of UniSpot; security and reliability work on the main platform.",
    kind: "work",
  },
  {
    role: "Software Engineer, project-based",
    org: "Data and AI company for the public sector",
    period: "Oct 2026 — Present",
    note: "Project-based, alongside my final year; the company is in Lisbon and I work remotely. Built most of a public-transport network planner for a Luxembourg transport authority's tender, and wrote the 51-page technical proposal; the bid went in in November 2026.",
    kind: "work",
  },
  {
    role: "Founding Engineer",
    org: "Monolítica",
    period: "Aug — Oct 2026",
    note: "One of five founders of an early-stage data and AI company, part-time alongside Universal Linker.",
    kind: "work",
  },
  {
    role: "Finalist, University category (1 of 6)",
    org: "Santander X Portugal Award 2026",
    period: "2026",
    note: "Representing Unilinkr.",
    kind: "leadership",
  },
  {
    role: "Secretary",
    org: "ACM FEUP — Porto Student Chapter",
    period: "Sep 2025 — Sep 2026",
    note: "Student events and capture-the-flag security activities at the University of Porto's engineering faculty.",
    kind: "leadership",
  },
  {
    role: "Software Developer",
    org: "Cascalheira & Filho Lda",
    period: "Jul — Sep 2025",
    note: "My family's machinery business, running since 1985. I built the internal software it uses to track sales and invoicing, replacing paper and spreadsheets.",
    kind: "work",
  },
  {
    role: "BSc, Computer Engineering",
    org: "Faculty of Engineering, University of Porto (FEUP)",
    period: "2024 — 2027 (expected)",
    note: "In the third and final year; graduating July 2027.",
    kind: "education",
  },
];

export const skills: { group: string; items: string[] }[] = [
  {
    group: "Languages",
    items: ["TypeScript", "Python", "Java", "C", "SQL", "Dart"],
  },
  {
    group: "Web & Backend",
    items: ["React", "Next.js", "React Native", "Node.js", "Express", "Prisma"],
  },
  {
    group: "Data & Infra",
    items: ["PostgreSQL", "Firebase", "Git", "Linux", "Azure Blob", "Railway"],
  },
  {
    group: "Practice",
    items: ["System design", "Testing", "CI/CD", "Agile / Scrum", "REST APIs"],
  },
];

export const interests = [
  "Bitcoin & Austrian economics",
  "Cybersecurity",
  "Philosophy",
  "Ancient history",
  "Literature",
  "Startups",
];

export const languages: { name: string; level: string }[] = [
  { name: "Portuguese", level: "Native" },
  { name: "English", level: "professional working proficiency" },
  { name: "Spanish", level: "B1" },
];
