// The transit network planner case study — FC-DOSSIER 03.
//
// The frame, held everywhere below:
//   - The employer and the buyer stay unnamed, exactly as on the CV: "a data
//     and AI company for the public sector" and "a Luxembourg transport
//     authority". The two colleagues are not named either.
//   - No screenshots, no demo, no client data. The code and the bid are not
//     mine to publish. Everything here is text and numbers read from the
//     private repository, and verify-claims re-reads each one.
//   - The data sources named (the national GTFS feed, OpenStreetMap, the Court
//     of Auditors' report, award notices) are public documents.
//   - I built most of it, not all of it: 172 of 215 commits up to the code
//     stop. The repository started from the company's platform skeleton.

export const caseMeta = {
  title: "Transit network planner",
  docId: "FC-DOSSIER 03",
  period: "24 Oct — 13 Nov 2026",
  status: "Submitted · bid went in November 2026",
  client: "A Luxembourg transport authority, through a public tender",
  employer: "A data and AI company for the public sector, unnamed here as on my CV",
  role: "Built most of the platform — 172 of 215 commits, with two colleagues",
  stack: "Python · FastAPI · PostgreSQL · Next.js · TypeScript · MapLibre",
} as const;

export const abstract = {
  claim:
    "In three weeks I built most of a planning platform for a national bus network, with a cost model I checked against contracts it had never seen.",
  body: "A transport authority in Luxembourg put out a tender for a tool its planners could use to redraw bus lines on a map and see at once what each change costs and who it serves. I joined the bid on 24 October 2026 and the code stopped on 13 November. In those three weeks I wrote the line editor's routing, the timetable and fleet calculations, the cost model and the population coverage of stops, on open data only, and then the 51-page technical proposal that went in with the bid.",
  metrics: [
    {
      value: "172",
      label: "of 215 commits",
      footnote: "git log main, no merges, up to the code stop of 13 Nov 2026 · two colleagues wrote the other 43",
    },
    {
      value: "9.9%",
      label: "cost-model error",
      footnote: "mean absolute error on six known costs the model was not fitted on · 4 Nov 2026",
    },
    {
      value: "85.9%",
      label: "of routes within 10%",
      footnote: "7,458 stop-to-stop pairs driven on my road graph and compared with the official route shapes",
    },
    {
      value: "51",
      label: "page proposal",
      footnote: "the technical proposal, in French, with a 13-page requirements matrix · pdfinfo",
    },
  ],
} as const;

export const problem = {
  paragraphs: [
    "A bus network is planned by people who draw. A planner moves a line two streets over, adds a stop, cuts a branch, and needs to know straight away how long the trip now takes, how many buses it needs, what it costs a year and how many residents can still walk to a stop. The tender listed 67 functions of that kind and asked each bidder to mark, one by one, which of them its tool already did.",
    "We agreed inside the team that a function marked as done had to be a function you could use in the browser. That made the job concrete: every line of the requirements matrix was either working software or an honest blank, and I had three weeks.",
  ],
} as const;

export const constraints = [
  {
    k: "Three weeks",
    v: "I accepted the work on 24 October. The code stopped on 13 November so the proposal could be written and translated before the deadline.",
  },
  {
    k: "Open data only",
    v: "There was no operator data to lean on. The platform reads the national GTFS feed (the public timetable in the standard format transit apps use), the road and footpath network from OpenStreetMap, and public registers for where people live.",
  },
  {
    k: "A matrix that has to be true",
    v: "Each requirement in the matrix is marked as done, partly done or not done. The rule we set ourselves was that a line marked done had to be a function a planner could use in the browser.",
  },
  {
    k: "Two languages, two colleagues",
    v: "The interface and the proposal are in English and French. Two colleagues worked in the same repository, on the company's existing platform skeleton: sign-in, deployment and the map shell were there before I arrived.",
  },
] as const;

// ─── fig. 1 — the cost model, as the contracts are built ────────────────────
// backend/README.md, "POST /map/lines". The structure follows the concession
// formula published by Luxembourg's Court of Auditors (special report on the
// regional bus network, 2021, pp. 47-50).

export const costModel = {
  blocks: [
    {
      unit: "per vehicle-km",
      name: "Consumables",
      items: "energy, lubricant, tyres, maintenance",
      margin: "markup +18%",
    },
    {
      unit: "per vehicle",
      name: "Material",
      items: "annuity on the bus price, garage, insurance, road tax, spare vehicles",
      margin: "reserve +15%",
    },
    {
      unit: "per paid driver hour",
      name: "Driving",
      items: "wage, employer charges, allowance, training",
      margin: "markup +18%",
    },
    {
      unit: "on the hours they apply to",
      name: "Supplements",
      items: "night +15% · Sunday +70% · public holiday +100%",
      margin: "",
    },
    {
      unit: "on the total",
      name: "Overheads",
      items: "administration 9.90% · management 4.50%",
      margin: "",
    },
  ],
  parameters: { total: 31, sourced: 18, uncertain: 13 },
  caption:
    "The cost model's structure, following the concession formula the Court of Auditors published (special report on the regional bus network, 2021).",
} as const;

// ─── fig. 2 — five ways to price a bus network, scored out of sample ────────
// backend/README.md, "atp cost-validation", run of 4 Nov 2026. Each model is
// scored on the known costs it was not fitted on (leave-one-out).

export const validation = {
  models: [
    { name: "Bottom-up, published values only", error: 9.9, note: "the model in fig. 1, before any fitting", mine: true },
    { name: "Bottom-up, calibrated", error: 10.0, note: "fitted on five known costs, scored on the sixth, in turn", mine: true },
    { name: "One rate per service hour", error: 10.9, note: "the usual shortcut", mine: false },
    { name: "One rate per vehicle-km", error: 18.6, note: "the other usual shortcut", mine: false },
    { name: "Three rates by least squares", error: 9.9, note: "fits as well, and prices a kilometre at −4.02 EUR", mine: false, broken: true },
  ],
  caption:
    "Mean absolute error on six known costs, each scored by a model that had not seen it: five lots of a 2020 tender and the 2026 network budget, from public notices.",
} as const;

export const system = {
  intro:
    "The piece of the platform I would defend first is the cost model, so that is the one shown here. A line's yearly cost is built from the bottom up, in the same categories the operators' contracts use: what a kilometre consumes, what a bus costs to own, what a driver hour costs, and the supplements for nights, Sundays and holidays read from the line's own timetable.",
  after:
    "Of its 31 parameters, 18 take a value I could verify in a primary source: the collective agreement, official fuel prices, Eurostat, procurement notices. The other 13 have no published Luxembourg value, so each carries a range from the literature and the model is calibrated on the six costs that are public. Every cost the planner sees is a median with a low and a high estimate beside it, and the panel shows which uncertain parameter is responsible for most of the spread.",
} as const;

export const decisions = [
  {
    n: "4.1",
    title: "Price it the way the contracts do",
    body: "The quick way to cost a bus line is one rate per kilometre. I built the model in the categories of the real concession formula instead, because a planner who doubts a number can then open it and find the driver wage or the fuel price behind it. It is also what made the validation in fig. 2 possible.",
    evidence: "Cost bus service by category as the RGTR contracts do",
  },
  {
    n: "4.2",
    title: "Say how sure the number is",
    body: "Thirteen parameters had no source. Giving each one a single guessed value would have produced costs to the euro that nobody could defend. Each uncertain parameter has a range, the model is calibrated on the known costs by sampling 40,000 combinations, and every result is shown with its low and high estimate.",
    evidence: "Calibrate the bus cost model on known costs and cost every line with its uncertainty",
  },
  {
    n: "4.3",
    title: "Measure the road graph before trusting it",
    body: "Every distance and journey time depends on the road graph I built from OpenStreetMap, with its one-way streets and bus lanes. Before building anything on top of it I drove every pair of consecutive stops in the timetable across it and compared the result with the route shapes the operators publish: 85.9% of 7,458 pairs came within 10%.",
    evidence: "Measure the bus graph against official bus shapes, snapping stops onto road segments",
  },
  {
    n: "4.4",
    title: "Count the walk people actually make",
    body: "Coverage of a stop is usually drawn as a circle. People walk along streets, so I measured the walk from every address to its nearest stop on the footpath network. With a 400-metre limit the circle says 94.2% of residents are covered and the walk says 84.9%. The planner sees the second number.",
    evidence: "Build a walking graph from the pinned OSM extract",
  },
] as const;

export const broke = [
  {
    n: "5.1",
    title: "The best-fitting model was nonsense",
    found: "A three-rate model fitted by least squares matched the known costs as well as mine did, at 9.9% error and with far less work behind it. Its fitted price for a kilometre was −4.02 EUR. Six known costs cannot separate three rates, so the fit was arithmetic without meaning.",
    did: "I kept the bottom-up model, and the comparison is written into the repository's documentation beside the result.",
  },
  {
    n: "5.2",
    title: "Calibration did not make it more accurate",
    found: "Fitting the model on known costs ought to cut its error. Scored on costs it had not seen, the calibrated model came out at 10.0%, against 9.9% for the published values alone.",
    did: "I kept the calibration for what it does give, the range around each cost, and published both numbers side by side.",
  },
  {
    n: "5.3",
    title: "A correction factor of 37",
    found: "The demand estimate needed a factor of 37 to make tram boardings match the published count. A factor that size is a model error with a number attached. The model counted only each resident's nearest stop.",
    did: "Counting their nearest tram stop as well as their nearest bus stop brought the factor to 4.3, the day before the code stopped.",
  },
  {
    n: "5.4",
    title: "What is still wrong",
    found: "The yearly kilometres the model computes for the regional network come out 16% above the official figure of 67.9 million. Lines that run only on school days account for 4.3 million kilometres of the gap.",
    did: "The rest is open. It is written in the repository's documentation as a known limit, and I did not fix it before the deadline.",
  },
] as const;

export const outcome = {
  paragraphs: [
    "The bid went in in November 2026 with the platform, the 51-page technical proposal I wrote and a 13-page requirements matrix. On 8 December 2026 the repository had 363 backend test functions and 33 front-end test files; work on it has continued since the bid.",
    "There is nothing to click on this page, and that is deliberate. The code belongs to the company and the bid to its tender, so I show no screenshots, no demo and no client data. What I can give is the method and the numbers, each one read from the repository by the same script that checks the rest of this site.",
    "What I would point a reviewer at is section 05. The model I shipped is the one that lost nothing by being checked, and the page says which numbers are still wrong.",
  ],
} as const;
