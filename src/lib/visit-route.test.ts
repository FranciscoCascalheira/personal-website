// /api/v keeps only validated fields, drops crawlers, never logs IP or full UA.
import assert from "node:assert";
import { test } from "node:test";
import { POST } from "../app/api/v/route.ts";

test("visit route validates and logs one clean line", async () => {
  const logs: string[] = []; const orig = console.log; console.log = (s: string) => logs.push(s);
  const req = (body: string, ua = "Mozilla/5.0 (Macintosh; Mac OS X) Chrome/131.0 Safari/537.36") => new Request("http://x/api/v", { method: "POST", body, headers: { "user-agent": ua } });
  assert.equal((await POST(req(JSON.stringify({ v: "ab12", r: "sierra", p: "/work/unispot", s: 95 })))).status, 204);
  assert.equal((await POST(req(JSON.stringify({ v: "ab12", p: "/", e: "cv", from: "linkedin.com" })))).status, 204);
  assert.equal((await POST(req(JSON.stringify({ v: "ab12", p: "/" }), "Googlebot/2.1"))).status, 204);
  assert.equal((await POST(req("not json"))).status, 400);
  assert.equal((await POST(req(JSON.stringify({ v: "AB!", p: "/" })))).status, 400);
  assert.equal((await POST(req(JSON.stringify({ v: "ab", p: "/", r: "<script>", e: "hack", s: -4 })))).status, 204);
  assert.equal((await POST(req("x".repeat(700)))).status, 413);
  console.log = orig;
  assert.equal(logs.length, 3, "bot dropped, 3 logged");
  const l = logs.map((x) => JSON.parse(x));
  assert.deepEqual([l[0].r, l[0].p, l[0].s, l[0].ua], ["sierra", "/work/unispot", 95, "chrome/mac"]);
  assert.deepEqual([l[1].e, l[1].from], ["cv", "linkedin.com"]);
  assert.deepEqual([l[2].r, l[2].e, l[2].s], [undefined, undefined, undefined]);
});
