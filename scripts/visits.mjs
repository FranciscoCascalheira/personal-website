#!/usr/bin/env node
/**
 * visits — who read what, per link tag (see src/components/Visit.tsx).
 *
 * Railway keeps logs per deployment, and a redeploy hides the old ones from a
 * plain `railway logs`. So this walks the recent deployments, pulls the
 * `fcvisit` lines from each, merges them into a local JSONL store (deduped),
 * and prints one block per tag: when it was first and last read, how many
 * tabs, the pages with seconds visible, and the clicks (cv, email, call…).
 *
 * Run: node scripts/visits.mjs [--deploys 10] [--store ~/.local/share/fc-visits.jsonl]
 * Tags starting with "teste" are self-tests and are left out of the summary.
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, appendFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { homedir } from "node:os";

const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const STORE = arg("--store", join(homedir(), ".local/share/fc-visits.jsonl"));
const DEPLOYS = Number(arg("--deploys", "10"));
const RW = ["--service", "personal-website", "--project", "0f0f6da5-9b76-4f26-88ad-737af00fb5fc", "--environment", "production"];

const railway = (args) => execFileSync("railway", [...args, ...RW], { encoding: "utf8", maxBuffer: 64 << 20 });
const key = (x) => [x.t, x.v, x.p, x.s ?? "", x.e ?? ""].join("|");

const seen = new Set();
if (existsSync(STORE)) for (const l of readFileSync(STORE, "utf8").split("\n")) if (l) seen.add(key(JSON.parse(l)));

const deploys = JSON.parse(railway(["deployment", "list", "--json"])).slice(0, DEPLOYS);
let added = 0;
for (const d of deploys) {
  let out = "";
  try {
    out = railway(["logs", d.id, "-n", "5000", "--json"]);
  } catch {
    continue; // a deployment with no runtime logs (failed build) is fine to skip
  }
  for (const line of out.split("\n")) {
    if (!line.includes('"fcvisit"')) continue;
    const { t, r, v, p, s, e, from, ua } = JSON.parse(line);
    const x = { t, r, v, p, s, e, from, ua };
    if (seen.has(key(x))) continue;
    seen.add(key(x));
    mkdirSync(dirname(STORE), { recursive: true });
    appendFileSync(STORE, JSON.stringify(x) + "\n");
    added++;
  }
}

const rows = existsSync(STORE) ? readFileSync(STORE, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
const byTag = new Map();
for (const x of rows) {
  const tag = x.r ?? "(sem tag)";
  if (tag.startsWith("teste")) continue;
  if (!byTag.has(tag)) byTag.set(tag, []);
  byTag.get(tag).push(x);
}

const day = (t) => t.slice(0, 16).replace("T", " ");
console.log(`store ${STORE} · ${rows.length} lines (+${added} new) · ${deploys.length} deployments read\n`);
for (const [tag, xs] of [...byTag].sort((a, b) => (a[1].at(-1).t < b[1].at(-1).t ? 1 : -1))) {
  xs.sort((a, b) => (a.t < b.t ? -1 : 1));
  const pages = new Map();
  for (const x of xs) if (x.s) pages.set(x.p, (pages.get(x.p) ?? 0) + x.s);
  for (const x of xs) if (!x.s && !x.e && !pages.has(x.p)) pages.set(x.p, 0);
  const clicks = xs.filter((x) => x.e).map((x) => x.e);
  const from = [...new Set(xs.map((x) => x.from).filter(Boolean))];
  console.log(`${tag}  ·  ${new Set(xs.map((x) => x.v)).size} tab(s)  ·  ${day(xs[0].t)} → ${day(xs.at(-1).t)} UTC`);
  console.log(`  pages: ${[...pages].map(([p, s]) => `${p} ${s}s`).join(", ")}`);
  if (clicks.length) console.log(`  clicks: ${clicks.join(", ")}`);
  if (from.length) console.log(`  from: ${from.join(", ")}`);
  console.log(`  browsers: ${[...new Set(xs.map((x) => x.ua))].join(", ")}\n`);
}
