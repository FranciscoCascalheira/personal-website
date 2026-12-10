/**
 * POST /api/v — one line per reading event, to the server log (see Visit.tsx).
 *
 * Everything is re-validated here: the body comes from anyone. What is kept is
 * the tag, a per-tab random id, the path, seconds visible or a click kind, the
 * referring host on the first view, and the browser family. Never the IP, never
 * the full user agent. Crawlers are dropped.
 */

const TAG = /^[a-z0-9-]{1,32}$/;
const ID = /^[a-z0-9]{1,12}$/;
const PATH = /^\/[\w\-./]{0,120}$/;
const HOST = /^[a-z0-9.-]{1,80}$/;
const KINDS = new Set(["cv", "email", "github", "linkedin", "call"]);
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python|java\//i;

function family(ua: string): string {
  const os = /iphone|ipad/i.test(ua) ? "ios" : /android/i.test(ua) ? "android" : /mac os/i.test(ua) ? "mac" : /windows/i.test(ua) ? "windows" : /linux/i.test(ua) ? "linux" : "other";
  const br = /edg\//i.test(ua) ? "edge" : /firefox\//i.test(ua) ? "firefox" : /chrome\//i.test(ua) ? "chrome" : /safari\//i.test(ua) ? "safari" : "other";
  return `${br}/${os}`;
}

export async function POST(req: Request): Promise<Response> {
  const ua = req.headers.get("user-agent") ?? "";
  if (!ua || BOT.test(ua)) return new Response(null, { status: 204 });
  const raw = await req.text();
  if (raw.length > 600) return new Response(null, { status: 413 });
  let b: Record<string, unknown>;
  try {
    b = JSON.parse(raw);
  } catch {
    return new Response(null, { status: 400 });
  }
  const str = (k: string, re: RegExp) => (typeof b[k] === "string" && re.test(b[k] as string) ? (b[k] as string) : undefined);
  const p = str("p", PATH);
  const v = str("v", ID);
  if (!p || !v) return new Response(null, { status: 400 });
  const s = typeof b.s === "number" && b.s > 0 && b.s < 36000 ? Math.round(b.s) : undefined;
  const e = typeof b.e === "string" && KINDS.has(b.e) ? b.e : undefined;
  console.log(
    JSON.stringify({ fcvisit: 1, t: new Date().toISOString(), r: str("r", TAG), v, p, s, e, from: str("from", HOST), ua: family(ua) }),
  );
  return new Response(null, { status: 204 });
}
