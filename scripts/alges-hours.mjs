#!/usr/bin/env node
// Aggregated hourly NOS-2026 clock counts for the Algés clock. Counts only: no people, no bar names.
// Needs railway logged in; runs read-only SQL inside the ponto repo like verify-claims.mjs does.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const PONTO = process.env.PONTO_PATH ?? join(homedir(), "business/unilinkr/ponto");
const OUT = new URL("../src/lib/atlas/alges-hours.json", import.meta.url);

const sql = `
select json_build_object(
  'total', (select count(*) from "TimeEvent" t join "OperationalEvent" e on e.id = t."eventId" where e.code = 'NOS-2026'),
  'hours', (select json_agg(json_build_object('h', h, 'n', n) order by h) from (
      select to_char(date_trunc('hour', t."timestamp" at time zone 'UTC' at time zone 'Europe/Lisbon'), 'YYYY-MM-DD"T"HH24') h, count(*) n
      from "TimeEvent" t join "OperationalEvent" e on e.id = t."eventId" where e.code = 'NOS-2026' group by 1) x),
  'opened', (select json_agg(json_build_object('bar', rn, 'h', h) order by rn) from (
      select row_number() over (order by min(t."timestamp")) rn,
             to_char(date_trunc('hour', min(t."timestamp") at time zone 'UTC' at time zone 'Europe/Lisbon'), 'YYYY-MM-DD"T"HH24') h
      from "TimeEvent" t join "OperationalEvent" e on e.id = t."eventId"
      join "Shift" s on s.id = t."shiftId" join "Posto" p on p.id = s."postId"
      where e.code = 'NOS-2026' and p.kind = 'BAR' group by p.id) y)
);`;

const out = execFileSync(
  "railway",
  ["run", "--service", "Postgres", "--", "bash", "-c", 'psql "$DATABASE_PUBLIC_URL" -At -f -'],
  { cwd: PONTO, input: sql, encoding: "utf8", stdio: ["pipe", "pipe", "ignore"], timeout: 120_000 },
).trim().split("\n").pop();
const d = JSON.parse(out);

if (d.total !== 944) throw new Error(`total is ${d.total}, expected 944`);
if (d.opened?.length !== 18) throw new Error(`opened has ${d.opened?.length} bars, expected 18`);

const source = "UniSpot production database, NOS-2026 clock events, counted per hour (Europe/Lisbon). No people, no bar names.";
writeFileSync(OUT, JSON.stringify({ source, total: d.total, hours: d.hours, opened: d.opened }, null, 2) + "\n");
console.log(`total ${d.total}, hours ${d.hours.length}, ${d.hours[0].h} .. ${d.hours.at(-1).h}, opened ${d.opened.length}`);
