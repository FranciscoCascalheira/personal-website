// The agenda: the booking page reads Francisco's free times from a small API
// (~/dev/agenda, on Railway) that sits on his Google Calendar. The browser talks
// to it directly — CORS, not a proxy — so its rate limit sees each visitor.

export const AGENDA_API =
  process.env.NEXT_PUBLIC_AGENDA_API ?? "https://agenda.franciscocascalheira.com";

export const LENGTHS = [15, 30, 45, 60] as const;
export type Length = (typeof LENGTHS)[number];

export const lengthIn = (raw: string | null): Length =>
  (LENGTHS as readonly number[]).includes(Number(raw)) ? (Number(raw) as Length) : 30;

/** How the cover says it: "Book thirty minutes", "Book an hour". */
export const lengthWords: Record<Length, string> = {
  15: "fifteen minutes",
  30: "thirty minutes",
  45: "forty-five minutes",
  60: "an hour",
};

export type Booking = {
  start: string;
  len: number;
  name: string;
  meet?: string;
  past: boolean;
};

export async function agenda<T>(path: string, body?: unknown): Promise<{ status: number; data: T }> {
  try {
    const r = await fetch(`${AGENDA_API}${path}`, body === undefined ? { cache: "no-store" } : {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return { status: r.status, data: (await r.json().catch(() => ({}))) as T };
  } catch {
    return { status: 0, data: {} as T };
  }
}

/* ── time, always in the visitor's own zone ── */

export const visitorZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

const fmt = (o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: visitorZone(), ...o });

export const dayKey = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: visitorZone() }).format(d);
export const time = (iso: string) => fmt({ hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
export const hourOf = (iso: string) =>
  Number(new Intl.DateTimeFormat("en-GB", { timeZone: visitorZone(), hour: "2-digit", hourCycle: "h23" }).format(new Date(iso)));
export const dayLong = (d: Date) => fmt({ weekday: "long", day: "numeric", month: "long" }).format(d);
export const dayShort = (d: Date) => fmt({ weekday: "short", day: "numeric", month: "short" }).format(d);
export const whenLong = (iso: string) => `${dayLong(new Date(iso))}, ${time(iso)}`;
export const until = (iso: string, len: number) =>
  `${time(iso)}–${time(new Date(Date.parse(iso) + len * 60_000).toISOString())}`;

export function byDay(slots: string[]) {
  const days = new Map<string, string[]>();
  for (const iso of slots) {
    const k = dayKey(new Date(iso));
    days.set(k, [...(days.get(k) ?? []), iso]);
  }
  return days;
}

/** The first open time on each of the next `n` days that have one. */
export const firstPerDay = (slots: string[], n: number) =>
  [...byDay(slots).values()].slice(0, n).map((list) => list[0]);

/* ── Porto, the zone the working day is defined in ── */

export const PORTO = "Europe/Lisbon";

export type Availability = { slots: string[]; taken: [string, string][]; noticeHours: number };

function offsetMin(t: number, zone: string) {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longOffset" })
    .formatToParts(new Date(t))
    .find((p) => p.type === "timeZoneName")!.value;
  const m = name.match(/([+-])(\d\d):(\d\d)/);
  return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
}

/** The instant of a Porto wall-clock time on day `ymd` (two passes settle DST days). */
export function portoAt(ymd: string, h: number, m = 0) {
  const [y, mo, d] = ymd.split("-").map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, m);
  const t = guess - offsetMin(guess, PORTO) * 60_000;
  return guess - offsetMin(t, PORTO) * 60_000;
}

export const portoTime = (t: number) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: PORTO, hour: "2-digit", minute: "2-digit" }).format(t);

/** What the calendar says about right now, in a few words for the cover. */
export function nowStatus(taken: [string, string][], at = Date.now()) {
  const span = taken.find(([a, b]) => Date.parse(a) <= at && at < Date.parse(b));
  if (span) return `Busy until ${time(span[1])}`;
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: PORTO, weekday: "short", hour: "2-digit", hourCycle: "h23" }).formatToParts(at);
  const wd = parts.find((p) => p.type === "weekday")!.value;
  const h = Number(parts.find((p) => p.type === "hour")!.value);
  return wd !== "Sat" && wd !== "Sun" && h >= 9 && h < 19 ? "Free right now" : "Off the clock";
}
