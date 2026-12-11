import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const DIR = path.join(process.cwd(), "public/keyblitz");
const manifest: Record<string, { w: number; h: number }> = JSON.parse(
  fs.readFileSync(path.join(DIR, "sprites.json"), "utf8"),
);

const png = (name: string) => {
  const b = fs.readFileSync(path.join(DIR, `${name}.png`));
  assert.equal(b.subarray(1, 4).toString(), "PNG");
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
};

test("every PNG has the dimensions recorded from its XPM", () => {
  assert.ok(Object.keys(manifest).length >= 8);
  for (const [name, d] of Object.entries(manifest)) assert.deepEqual(png(name), d, name);
});

// The original repo is not part of this one: compare against the XPM headers
// when it is on this machine, skip when it is not.
const SRC = path.join(os.homedir(), "pessoal/site/fontes/keyblitz/src/xpms");
test("dimensions match the XPM headers in the original source", { skip: !fs.existsSync(SRC) }, () => {
  const seen = new Map<string, [number, number]>();
  for (const f of fs.readdirSync(SRC).filter((x) => x.endsWith(".h"))) {
    const t = fs.readFileSync(path.join(SRC, f), "utf8");
    for (const m of t.matchAll(/xpm_row_t const (\w+)_xpm\[\]\s*=\s*\{\s*"(\d+) (\d+) /g))
      seen.set(m[1] === "logo" ? "logo" : m[1], [Number(m[2]), Number(m[3])]);
  }
  for (const [name, d] of Object.entries(manifest)) {
    assert.deepEqual(seen.get(name), [d.w, d.h], name);
    assert.deepEqual(png(name), d, name);
  }
});
