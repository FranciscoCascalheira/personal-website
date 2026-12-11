import { test } from "node:test";
import assert from "node:assert/strict";
import { checks } from "./claims.ts";
import { evidence, register, says } from "./evidence.ts";
import { publicRecord } from "./case-study.ts";
import { publicRecord as unispotRecord } from "./case-study-unispot.ts";
import { readFileSync } from "node:fs";

test("every ledger check has a method, and every method a ledger check", () => {
  const names = new Set(checks.map((c) => c.name));
  for (const n of names) assert.ok(evidence[n], `no method for "${n}"`);
  for (const n of Object.keys(evidence)) assert.ok(names.has(n), `method for unknown check "${n}"`);
});

test("every named source is a public record", () => {
  const ids = new Set<string>([...publicRecord, ...unispotRecord].map((r) => r.id));
  for (const [n, e] of Object.entries(evidence)) if (e.source) assert.ok(ids.has(e.source), `${n}: ${e.source}`);
});

test("no method gives away an address, a local path or a private repository", () => {
  for (const [n, e] of Object.entries(evidence))
    assert.doesNotMatch(e.method, /@|\/home|~\/|TERA-LINKR|unilinkr|atp-network|\.xlsx/i, n);
});

test("register ids are unique", () => {
  const ids = register().map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
});

// every route that shows the layer must carry at least one tagged numeral
test("each of the six routes tags at least one numeral", () => {
  const read = (p: string) => readFileSync(p, "utf8");
  const files = ["src/components/Hero.tsx", "src/components/Work.tsx"];
  for (const c of ["opportonities", "unispot", "engineher", "keyblitz", "network-planner"]) files.push(`src/app/work/${c}/page.tsx`);
  for (const f of files) assert.match(read(f), /<Claim check=\{/, f);
});

test("every check has a plain sentence of at most 140 characters", () => {
  const names = new Set(checks.map((c) => c.name));
  for (const n of names) assert.ok(says[n], `no sentence for "${n}"`);
  for (const n of Object.keys(says)) assert.ok(names.has(n), `sentence for unknown check "${n}"`);
  for (const [n, s] of Object.entries(says)) assert.ok(s.length <= 140, `${n}: ${s.length}`);
  assert.ok(register().every((r) => r.says));
});
