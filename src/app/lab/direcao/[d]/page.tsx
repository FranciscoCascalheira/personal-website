import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import "../../lab.css";
import { LabAtlas, type Callout } from "../../LabAtlas";
import { InfluenceStrip } from "../../InfluenceStrip";
import { Fig0Plate } from "@/components/Fig0Plate";
import { Reveal } from "@/components/Reveal";
import { projects } from "@/lib/data";
import { site } from "@/lib/site";
import type { LabPalette, LabView } from "@/lib/atlas/lab-scene";

export const metadata: Metadata = { title: "Laboratório", robots: { index: false, follow: false } };
export function generateStaticParams() {
  return [{ d: "a" }, { d: "b" }, { d: "c" }];
}

const paper: LabPalette = {
  low: "#f2ebdb", high: "#ddd0b3", water: "#86aeb0", shore: "#24484a",
  building: "#fbf7ee", roof: "#fffdf7", edge: "#2a2216", landmark: "#e3a83c",
  road: "#3e3526", rail: "#9a5f09", ambient: "#fff4de", ambientK: 1.1, sunK: 2.1,
};
const night: LabPalette = {
  low: "#2b2117", high: "#5a4a35", water: "#16272c", shore: "#5d8a90",
  building: "#d9cfbb", roof: "#f3ecdc", edge: "#120d08", landmark: "#e8ae45",
  road: "#9c8b6c", rail: "#e8ae45", ambient: "#7a6650", ambientK: 0.7, sunK: 2.6,
};

const cityView: LabView = { relief: "porto", layers: "porto", lon: -8.632, lat: 41.152, w: 13, tilt: 34, bearing: 0 };
const camaraView: LabView = { relief: "porto", layers: "porto", lon: -8.6100, lat: 41.1442, w: 2.9, tilt: 52, bearing: -8 };

const cityCallouts: Callout[] = [
  { text: "Câmara Municipal do Porto", lon: -8.6107, lat: 41.1502, liftM: 70, accent: true, dx: 50, dy: -80 },
  { text: "FEUP", lon: -8.5963, lat: 41.1779, liftM: 20, dx: 30, dy: -50 },
  { text: "Rio Douro", lon: -8.64, lat: 41.1445, dx: -30, dy: 50 },
];
const camaraCallouts: Callout[] = [
  { text: "Câmara Municipal do Porto", lon: -8.6107, lat: 41.1502, liftM: 70, accent: true, dx: 60, dy: -90 },
  { text: "Ponte Luís I", lon: -8.6094, lat: 41.1399, liftM: 45, dx: 70, dy: 40 },
  { text: "Rio Douro", lon: -8.6185, lat: 41.1403, dx: -40, dy: 50 },
];

const tera = projects.find((p) => p.slug === "tera-linkr")!;

function Masthead() {
  return (
    <header className="sheet items-center py-5">
      <p className="col-span-2 font-medium text-text md:col-span-3">Francisco Cascalheira</p>
      <nav className="col-span-2 flex justify-end gap-6 text-sm text-text md:col-span-9">
        <span className="hidden md:inline">Places</span>
        <span className="hidden md:inline">Work</span>
        <span className="hidden md:inline">About</span>
        <span>Appendix</span>
        <span className="hidden md:inline">Contact</span>
      </nav>
    </header>
  );
}

function Actions() {
  return (
    <div className="mt-8 flex flex-wrap gap-3">
      <Link href="/work/opportonities" className="bg-text px-6 py-3.5 text-[0.95rem] font-medium text-bg">
        Read the case study →
      </Link>
      {["CV (PDF)", "GitHub", "Email"].map((l) => (
        <span key={l} className="border border-border-strong px-5 py-3.5 text-[0.95rem] font-medium text-text">
          {l}
        </span>
      ))}
    </div>
  );
}

const lede = (
  <>
    I&apos;m Francisco Cascalheira, a software engineer in my final year at the University of Porto. In 2026 I built that
    platform alone, led the console that ran eighteen bars at a three-day festival, and built most of a public-transport
    planner in three weeks.
  </>
);

const ledger = [
  { v: "294", l: "commits, sole author" },
  { v: "99", l: "positions in production" },
  { v: "19.07.27", l: "free to start, full-time" },
  { v: "EU", l: "citizen, no visa needed" },
];

function Ledger({ cols = "md:col-span-3" }: { cols?: string }) {
  return (
    <dl className="sheet border-t border-border-strong">
      {ledger.map((x) => (
        <div key={x.l} className={`col-span-2 border-border pt-5 pb-8 ${cols} md:border-l md:pl-5 first:md:border-l-0 first:md:pl-0`}>
          <dt className="t-num">{x.v}</dt>
          <dd className="t-label mt-3">{x.l}</dd>
        </div>
      ))}
    </dl>
  );
}

const claim = (
  <>
    The City of Porto runs its youth-internship programme on software <em className="italic text-accent-text">I built alone</em>.
  </>
);

/* ─────────────── A ─────────────── */
function HeroA() {
  return (
    <section className="pb-6">
      <div className="sheet pt-10 md:pt-16">
        <p className="t-label col-span-4 md:col-span-12">Software engineer · Porto · from {site.availability.from}</p>
        <h1 className="t-hero col-span-4 mt-6 md:col-span-10">{claim}</h1>
      </div>
      <div className="sheet mt-10 md:mt-14">
        <div className="col-span-4 md:col-span-4 md:pr-4">
          <p className="t-body">{lede}</p>
          <Actions />
        </div>
        <div className="col-span-4 mt-10 md:col-span-8 md:mt-0">
          <div className="neatline relative">
            <LabAtlas view={cityView} palette={{ ...paper, bg: "#f2ebdb" }} callouts={cityCallouts} className="aspect-[16/10]" labelClass="bg-bg px-1.5 py-0.5 text-[0.82rem] font-medium text-text" />
            <span className="t-label absolute -top-7 left-0">41.19° N</span>
            <span className="t-label absolute -bottom-7 right-0">8.67° W · 10 km wide · relief ×2.6</span>
          </div>
        </div>
      </div>
      <div className="mt-16">
        <Ledger />
      </div>
    </section>
  );
}

function PanelA() {
  return (
    <section className="relative">
      <LabAtlas view={camaraView} palette={{ ...paper, bg: "#f2ebdb" }} callouts={camaraCallouts} className="h-[92vh] min-h-[560px] w-full" labelClass="bg-bg px-2 py-1 text-[0.95rem] font-medium text-text" />
      <div className="pointer-events-none absolute inset-0">
        <div className="sheet h-full items-end pb-10">
          <div className="pointer-events-auto col-span-4 border border-border-strong bg-bg p-6 md:col-span-5 md:p-9">
            <p className="t-label text-accent-text">Porto · 41.15° N 8.61° W</p>
            <h3 className="t-title mt-4">opPORTOnities</h3>
            <p className="t-body mt-3">{tera.tagline}, built alone from the requirements meetings to production.</p>
            <dl className="mt-7 grid grid-cols-2 gap-6 border-t border-border pt-5">
              {tera.metrics.slice(0, 2).map((m) => (
                <div key={m.label}>
                  <dt className="t-num">{m.value}</dt>
                  <dd className="t-label mt-2">{m.label}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}

function WorkA({ zone = "" }: { zone?: string }) {
  return (
    <section className={`${zone} py-20 md:py-28`}>
      <div className="sheet">
        <p className="t-label col-span-4 md:col-span-12">01 · The evidence</p>
        <h2 className="t-section col-span-4 mt-5 md:col-span-9">A year of software other people depend on.</h2>
      </div>
      <div className="sheet mt-14">
        <article className="col-span-4 grid bg-field text-field-ink md:col-span-12 md:grid-cols-12">
          <div className="p-7 md:col-span-5 md:p-12">
            <p className="t-label !text-field-ink-muted">Exhibit A · in production</p>
            <h3 className="mt-5 font-serif text-[clamp(2.6rem,5vw,5.25rem)] leading-[0.9] text-field-ink">opPORTOnities</h3>
            <p className="mt-6 text-[1.15rem] leading-relaxed text-field-ink-muted">
              A recruitment platform for the City of Porto, built alone from the requirements meetings to production. The
              case study has the 12-model schema as a map you can walk.
            </p>
            <dl className="mt-10 grid grid-cols-2 gap-6 border-t border-field-rule pt-6">
              {tera.metrics.slice(0, 4).map((m) => (
                <div key={m.label}>
                  <dt className="font-serif text-[clamp(2.5rem,4vw,4rem)] leading-none text-field-ink">{m.value}</dt>
                  <dd className="t-label mt-2 !text-field-ink-muted">{m.label}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="bg-bg p-4 md:col-span-7 md:m-3 md:p-8">
            <Reveal><Fig0Plate /></Reveal>
          </div>
        </article>
      </div>
    </section>
  );
}

function InfluencesA({ zone = "" }: { zone?: string }) {
  return (
    <section className={`${zone} border-t border-border-strong py-20 md:py-28`}>
      <div className="sheet">
        <p className="t-label col-span-4 md:col-span-12">Appendix · the other system I run on</p>
        <h2 className="t-section col-span-4 mt-5 md:col-span-10">
          Plato&apos;s cave and Turing&apos;s machine, 2,300 years apart.
        </h2>
      </div>
      <div className="sheet mt-16 md:mt-28">
        <div className="col-span-4 md:col-span-12">
          <InfluenceStrip />
        </div>
      </div>
    </section>
  );
}

/* ─────────────── B ─────────────── */
function HeroB() {
  return (
    <section className="relative min-h-[100svh] overflow-hidden">
      <div className="spot absolute inset-0">
        <LabAtlas view={{ ...cityView, lon: -8.64, w: 11 }} palette={night} callouts={cityCallouts} className="size-full" labelClass="text-[0.85rem] font-medium text-text" />
      </div>
      <div className="relative">
        <Masthead />
        <div className="sheet pointer-events-none pt-[30vh] md:pt-[22vh]">
          <h1 className="t-hero col-span-4 md:col-span-8">{claim}</h1>
          <div className="pointer-events-auto col-span-4 mt-8 md:col-span-5">
            <p className="t-body">{lede}</p>
            <Actions />
          </div>
        </div>
        <div className="mt-16">
          <Ledger />
        </div>
      </div>
    </section>
  );
}

function PanelB() {
  return (
    <section className="py-10">
      <div className="sheet items-center">
        <div className="spot col-span-4 md:col-span-8">
          <LabAtlas view={camaraView} palette={night} callouts={camaraCallouts} className="h-[80vh] min-h-[480px]" labelClass="text-[0.95rem] font-medium text-text" />
        </div>
        <div className="col-span-4 md:col-span-4">
          <p className="t-label text-accent-text">Porto · 41.15° N 8.61° W</p>
          <h3 className="t-title mt-4">opPORTOnities</h3>
          <p className="t-body mt-3">{tera.tagline}, built alone from the requirements meetings to production.</p>
          <dl className="mt-8 space-y-6 border-t border-border pt-6">
            {tera.metrics.slice(0, 2).map((m) => (
              <div key={m.label}>
                <dt className="t-num text-accent-text">{m.value}</dt>
                <dd className="t-label mt-2">{m.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

function WorkB() {
  return (
    <section className="py-20 md:py-28">
      <div className="sheet">
        <p className="t-label col-span-4 md:col-span-12">01 · The evidence</p>
        <h2 className="t-section col-span-4 mt-5 md:col-span-9">A year of software other people depend on.</h2>
      </div>
      <div className="sheet mt-14">
        <article className="col-span-4 grid border border-accent/60 bg-bg-elevated md:col-span-12 md:grid-cols-12">
          <div className="p-7 md:col-span-5 md:p-12">
            <p className="t-label text-accent-text">Exhibit A · in production</p>
            <h3 className="mt-5 font-serif text-[clamp(2.6rem,5vw,5.25rem)] leading-[0.9] text-text">opPORTOnities</h3>
            <p className="t-body mt-6">
              A recruitment platform for the City of Porto, built alone from the requirements meetings to production. The
              case study has the 12-model schema as a map you can walk.
            </p>
            <dl className="mt-10 grid grid-cols-2 gap-6 border-t border-border pt-6">
              {tera.metrics.slice(0, 4).map((m) => (
                <div key={m.label}>
                  <dt className="font-serif text-[clamp(2.5rem,4vw,4rem)] leading-none text-accent-text">{m.value}</dt>
                  <dd className="t-label mt-2">{m.label}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="zone-paper p-4 md:col-span-7 md:m-3 md:p-8">
            <Reveal><Fig0Plate /></Reveal>
          </div>
        </article>
      </div>
    </section>
  );
}

function InfluencesB() {
  return (
    <section className="border-t border-border py-20 md:py-28">
      <div className="sheet">
        <p className="t-label col-span-4 md:col-span-12">Appendix · the other system I run on</p>
        <h2 className="t-section col-span-4 mt-5 md:col-span-10">
          Plato&apos;s cave and Turing&apos;s machine, 2,300 years apart.
        </h2>
      </div>
      <div className="sheet mt-16 md:mt-28">
        <div className="col-span-4 md:col-span-12">
          <InfluenceStrip dark />
        </div>
      </div>
    </section>
  );
}

export default async function Page({ params }: { params: Promise<{ d: string }> }) {
  const { d } = await params;
  if (d === "a")
    return (
      <div className="lab dir-a">
        <Masthead />
        <HeroA />
        <PanelA />
        <WorkA />
        <InfluencesA />
      </div>
    );
  if (d === "b")
    return (
      <div className="lab dir-b">
        <HeroB />
        <PanelB />
        <WorkB />
        <InfluencesB />
      </div>
    );
  if (d === "c")
    return (
      <div className="lab dir-b">
        <HeroB />
        <PanelB />
        <div className="zone-paper sheet-edge">
          <WorkA />
          <InfluencesA />
        </div>
      </div>
    );
  notFound();
}
