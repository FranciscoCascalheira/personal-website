// Two guards for the evidence layer.
//  1. Every check a page names exists in the ledger.
//  2. Every regex scripts/verify-claims.mjs uses to find a number in the site's
//     source still finds it. The script cannot run here (it needs private repos),
//     so the pairs it matched when this was written are pinned in
//     claims-regex.snapshot.json; wrapping a numeral in markup that breaks one
//     would turn the next real run red, and this goes red first.
//     Refresh the pins, after a deliberate change to the script: UPDATE_PINS=1.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { abstractChecks, cardChecks, checks, ledgerRows } from "./claims.ts";

const names = new Set(checks.map((c) => c.name));

function walk(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(f) && !/\.test\./.test(f)) out.push(p);
  }
  return out;
}
const siteFiles = walk("src");

test("the ledger is whole: 63 checks, each with a name and a detail", () => {
  assert.equal(checks.length, 63);
  for (const c of checks) assert.ok(c.name && c.detail, c.name);
});

test("every check named in the lookup maps is in the ledger", () => {
  for (const n of [...Object.values(cardChecks), ...Object.values(abstractChecks).flatMap(Object.values)])
    assert.ok(names.has(n), `no ledger check named "${n}"`);
});

test("every <Claim check=…> in the source names a ledger check", () => {
  for (const f of siteFiles.filter((f) => !/claims\.ts$/.test(f))) {
    for (const m of readFileSync(f, "utf8").matchAll(/<Claim\s+check="([^"]+)"/g)) {
      assert.ok(ledgerRows(m[1]).length, `${f}: no ledger check named "${m[1]}"`);
    }
  }
});

// ── the script's regexes ─────────────────────────────────────────────────────
const SNAPSHOT = "src/lib/claims-regex.snapshot.json";
function scriptRegexes(): RegExp[] {
  const src = readFileSync("scripts/verify-claims.mjs", "utf8");
  const sf = ts.createSourceFile("v.mjs", src, ts.ScriptTarget.ESNext, true, ts.ScriptKind.JS);
  const out: RegExp[] = [];
  const visit = (n: ts.Node) => {
    if (n.kind === ts.SyntaxKind.RegularExpressionLiteral) {
      const t = n.getText(sf);
      const i = t.lastIndexOf("/");
      out.push(new RegExp(t.slice(1, i), t.slice(i + 1)));
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  // unispot's metric(label) builds its regex at run time; the same shape, spelled out
  for (const label of ["bars run", "staff rostered", "shifts", "clock events"])
    out.push(new RegExp(`value:\\s*"(\\d+)",\\s*\\n?\\s*label:\\s*"${label}"`));
  return out;
}
const key = (re: RegExp) => `${re.source}/${re.flags}`;
const unkey = (k: string) => {
  const i = k.lastIndexOf("/");
  return new RegExp(k.slice(0, i), k.slice(i + 1).replace("g", ""));
};

function currentPairs(): { re: string; file: string }[] {
  const texts = new Map(siteFiles.map((f) => [f, readFileSync(f, "utf8")]));
  const pairs: { re: string; file: string }[] = [];
  for (const re of scriptRegexes()) {
    const hit = siteFiles.filter((f) => unkey(key(re)).test(texts.get(f)!));
    // a regex that matches everywhere pins nothing; one that matches nowhere reads another repo
    if (hit.length >= 1 && hit.length <= 3) for (const file of hit) pairs.push({ re: key(re), file });
  }
  return pairs;
}

test("each regex verify-claims uses still finds its number in the site's source", () => {
  if (process.env.UPDATE_PINS) writeFileSync(SNAPSHOT, JSON.stringify(currentPairs(), null, 1) + "\n");
  assert.ok(existsSync(SNAPSHOT), "no pins yet: run with UPDATE_PINS=1 on a tree where the script still matches");
  const pins: { re: string; file: string }[] = JSON.parse(readFileSync(SNAPSHOT, "utf8"));
  assert.ok(pins.length >= 30, `only ${pins.length} pins`);
  const lost = pins.filter(({ re, file }) => !unkey(re).test(readFileSync(file, "utf8")));
  assert.deepEqual(lost, [], "verify-claims would no longer find these numbers");
});
