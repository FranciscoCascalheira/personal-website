import test from "node:test";
import assert from "node:assert/strict";
import hours from "./atlas/alges-hours.json" with { type: "json" };
import { operationalDay, splitByDay } from "./operational-day.ts";

const total = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);

test("a 06:00 exit belongs to the night before, 07:00 starts the day", () => {
  assert.equal(operationalDay("2026-07-12T06", 7), "2026-07-11");
  assert.equal(operationalDay("2026-07-12T07", 7), "2026-07-12");
  assert.equal(operationalDay("2026-07-12T06", 0), "2026-07-12");
  assert.equal(operationalDay("2026-07-01T00", 1), "2026-06-30");
});

test("at the product's 07:00 cutoff the real punches fall into three nights", () => {
  const r = splitByDay(hours.hours, 7);
  assert.deepEqual(r, { "2026-07-08": 3, "2026-07-09": 354, "2026-07-10": 336, "2026-07-11": 251 });
});

test("at midnight the last night's small hours become a day of their own", () => {
  const r = splitByDay(hours.hours, 0);
  assert.equal(Object.keys(r).length, 5);
  assert.equal(r["2026-07-12"], 95);
});

test("no cutoff loses or invents a punch", () => {
  for (let c = 0; c <= 12; c++) assert.equal(total(splitByDay(hours.hours, c)), hours.total);
});
