"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import Link from "next/link";
import { Container } from "@/components/Section";
import { Reveal } from "@/components/Reveal";
import { site } from "@/lib/site";
import { DayPlate } from "./DayPlate";
import {
  agenda,
  byDay,
  dayKey,
  dayLong,
  dayShort,
  lengthWords,
  nowStatus,
  time,
  until,
  visitorZone,
  whenLong,
  type Availability,
  type Booking as BookingView,
  type Length,
} from "@/lib/agenda";

type Phase = "loading" | "ready" | "down" | "empty" | "gone" | "done";
type Result =
  | { kind: "booked"; when: string; email: string; meet?: string; manage?: string }
  | { kind: "moved"; when: string; meet?: string }
  | { kind: "cancelled" };

const errorFor = (status: number) =>
  status === 409
    ? "Someone just took that time. Pick another one."
    : status === 429
      ? "Too many tries in a row. Give it a minute."
      : "That didn’t go through. Try again in a moment.";

/** One numbered part of the agenda — the same margin/rule/body grammar as the
 *  case studies' DocSection, so the page reads as another sheet of the dossier. */
function Part({ id, n, label, title, children }: { id: string; n?: string; label: string; title?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 border-t border-border">
      <Container>
        <div className="grid gap-y-8 py-14 sm:py-20 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-y-0 xl:grid-cols-[260px_minmax(0,1fr)]">
          <Reveal as="aside" className="flex items-baseline gap-4 lg:sticky lg:top-24 lg:block lg:self-start lg:pr-10">
            {n ? <p className="folio" aria-hidden data-folio={n} /> : null}
            <p className={`mono-label ${n ? "lg:mt-5" : ""}`}>{label}</p>
          </Reveal>
          <div className="min-w-0 lg:border-l lg:border-border lg:pl-12 xl:pl-16">
            {title ? (
              <Reveal>
                <h2 tabIndex={-1} style={{ outline: "none" }} className="display text-[clamp(1.9rem,3.4vw,3.1rem)]">
                  {title}
                </h2>
              </Reveal>
            ) : null}
            <div className={title ? "mt-10" : ""}>{children}</div>
          </div>
        </div>
      </Container>
    </section>
  );
}

const primary = "group inline-flex items-center gap-2 bg-text px-6 py-3 text-sm font-medium text-bg transition-opacity disabled:cursor-progress disabled:opacity-60";
const secondary = "inline-flex items-center border border-border-strong px-6 py-3 text-sm font-medium text-text transition-colors hover:bg-bg-elevated";
const Arrow = () => (
  <span className="transition-transform group-hover:translate-x-0.5" aria-hidden>
    →
  </span>
);

/* ── 01 · the register: weeks as ruled rows, days as cells ── */

function Register({ slots, day, onDay }: { slots: string[]; day: string | null; onDay: (k: string) => void }) {
  const days = byDay(slots);
  const weekend = slots.some((iso) => [0, 6].includes(new Date(iso).getDay()));
  const cols = weekend ? [1, 2, 3, 4, 5, 6, 0] : [1, 2, 3, 4, 5];
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const todayKey = dayKey(today);
  const first = new Date(today);
  first.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const last = new Date(today);
  last.setDate(today.getDate() + 21);

  const weeks: { caption?: string; cells: ReactNode[] }[] = [];
  const monthName = (c: Date) => new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" }).format(c);
  let shownMonth = -1; // a new month is named where its first visible day is, not on the 1st (which may be a Sunday)
  for (const d = new Date(first); d <= last; d.setDate(d.getDate() + 7)) {
    const cells: ReactNode[] = [];
    let live = false;
    let caption: string | undefined;
    for (const wd of cols) {
      const c = new Date(d);
      c.setDate(d.getDate() + ((wd + 6) % 7));
      const k = dayKey(c);
      const list = days.get(k) ?? [];
      const past = c < today && k !== todayKey;
      if (!past) live = true;
      const opensMonth = !past && c.getMonth() !== shownMonth;
      // The first month is named in the header. A later one gets a caption row when it
      // starts the week, or a small label on its first day when it starts mid-week.
      const laterMonth = opensMonth && shownMonth !== -1 && cells.length > 0;
      if (opensMonth) {
        if (!caption && (shownMonth === -1 || cells.length === 0)) caption = monthName(c);
        shownMonth = c.getMonth();
      }
      const picked = day === k;
      cells.push(
        past ? (
          <span key={k} className="border-b border-r border-border" aria-hidden />
        ) : (
          <button
            key={k}
            type="button"
            data-v={k}
            disabled={!list.length}
            aria-pressed={picked}
            aria-label={`${dayLong(c)}, ${list.length ? `${list.length} open times` : "nothing open"}`}
            onClick={() => onDay(k)}
            className={`flex h-[4.6rem] flex-col justify-between border-b border-r border-border p-2.5 text-left transition-colors duration-300 sm:h-[5.4rem] sm:p-3 ${
              picked
                ? "bg-field text-field-ink focus-visible:outline-field-ink"
                : list.length
                  ? "cursor-pointer text-text hover:bg-bg-inset"
                  : "cursor-default text-text-faint"
            }`}
          >
            <span className={`font-serif text-[1.6rem] leading-none sm:text-[2rem] ${list.length || picked ? "" : "opacity-60"}`}>
              {c.getDate()}
              {laterMonth ? (
                <span className={`ml-1.5 font-mono text-[0.68rem] uppercase tracking-[0.1em] ${picked ? "text-field-ink-muted" : "text-text-faint"}`}>
                  {new Intl.DateTimeFormat("en-GB", { month: "short" }).format(c)}
                </span>
              ) : null}
            </span>
            <span
              className={`font-mono text-[0.72rem] uppercase tracking-[0.1em] ${
                picked ? "text-field-ink-muted" : list.length ? "text-accent-text" : "text-text-faint"
              }`}
            >
              {list.length ? (
                <>
                  {list.length}
                  <span className="hidden sm:inline"> open</span>
                </>
              ) : (
                "—"
              )}
            </span>
          </button>
        ),
      );
    }
    if (live) weeks.push({ caption, cells });
  }

  const grid = { gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` };
  // ← → step a day, ↑ ↓ a week; full days are skipped over, like a calendar should.
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    const from = (document.activeElement as HTMLElement | null)?.dataset.v;
    if (!step || !from) return;
    e.preventDefault();
    const d = new Date(`${from}T12:00`);
    for (let i = 0; i < 28; i++) {
      d.setDate(d.getDate() + (Math.abs(step) === 7 && i > 0 ? Math.sign(step) : step));
      const el = e.currentTarget.querySelector<HTMLButtonElement>(`button[data-v="${dayKey(d)}"]:not(:disabled)`);
      if (el) return el.focus();
    }
  };
  return (
    <div role="group" aria-label="Days" onKeyDown={onKey}>
      <p className="mono-label border-b border-border pb-3 text-text">{weeks[0]?.caption}</p>
      <div className="grid pt-5" style={grid} aria-hidden>
        {cols.map((wd) => (
          <span key={wd} className="mono-label pb-3">
            {new Intl.DateTimeFormat("en-GB", { weekday: "short" }).format(new Date(2026, 9, 4 + (wd || 7)))}
          </span>
        ))}
      </div>
      {weeks.map((w, i) => (
        <div key={i}>
          {w.caption && i > 0 ? <p className="mono-label pb-3 pt-6">{w.caption}</p> : null}
          <div className={`grid border-l border-border ${i === 0 || w.caption ? "border-t" : ""}`} style={grid}>
            {w.cells}
          </div>
        </div>
      ))}
    </div>
  );
}

/** The agenda's actual rule set, stated where a visitor wonders why a time is
 *  missing. Mirrors classify() in ~/dev/agenda/lib.js — change one, change both. */
function HowRead({ className = "" }: { className?: string }) {
  const rows: [string, string][] = [
    ["Blocks", "Classes, calls and anything with a guest, a place or a video link. A trip out of Porto takes the whole day."],
    ["Doesn’t", "Reminders to send an email, apply, pay or meet a deadline, all-day notes, and anything marked free."],
    ["Around it", "15 minutes kept clear either side, and nothing in the next 12 hours."],
  ];
  return (
    <div className={className}>
      <p className="mono-label border-b border-border pb-3">How the calendar is read</p>
      <dl>
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-4 border-b border-border py-3">
            <dt className="mono-label pt-0.5">{k}</dt>
            <dd className="text-sm leading-relaxed text-text-muted">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Skeleton() {
  return (
    <div aria-hidden className="grid gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <div>
        <div className="grid grid-cols-5 pb-3">
          {["Mon", "Tue", "Wed", "Thu", "Fri"].map((d) => (
            <span key={d} className="mono-label">{d}</span>
          ))}
        </div>
        <div className="grid grid-cols-5 border-l border-t border-border">
          {Array.from({ length: 15 }, (_, i) => (
            <span key={i} className="h-[4.6rem] border-b border-r border-border p-3 sm:h-[5.4rem]">
              <span className="block h-6 w-7 animate-pulse bg-bg-inset motion-reduce:animate-none" />
            </span>
          ))}
        </div>
      </div>
      <div>
        <p className="mono-label border-b border-border pb-3">Reading the calendar…</p>
        {Array.from({ length: 8 }, (_, i) => (
          <span key={i} className="mt-3 block h-8 animate-pulse border-t border-border bg-bg-elevated motion-reduce:animate-none" />
        ))}
      </div>
    </div>
  );
}

function Field({ label, name, type = "text", value, onChange, optional, multiline, autoComplete }: {
  label: string; name: string; type?: string; value: string; onChange: (v: string) => void;
  optional?: boolean; multiline?: boolean; autoComplete?: string;
}) {
  const input = "mt-3 block w-full resize-none bg-transparent text-lg text-text outline-none placeholder:text-text-faint";
  return (
    <label className={`block border-b border-border-strong pb-2 transition-[border-color,box-shadow] duration-300 focus-within:border-accent focus-within:shadow-[0_1px_0_0_var(--accent)] ${multiline ? "sm:col-span-2" : ""}`}>
      <span className="mono-label">
        {label}
        {optional ? <span className="normal-case tracking-normal"> · optional</span> : null}
      </span>
      {multiline ? (
        <textarea name={name} rows={2} maxLength={1000} value={value} onChange={(e) => onChange(e.target.value)} className={input} />
      ) : (
        <input name={name} type={type} required={!optional} maxLength={type === "email" ? 200 : 100} autoComplete={autoComplete}
          value={value} onChange={(e) => onChange(e.target.value)} className={input} />
      )}
    </label>
  );
}

function Notice({ stamp, title, text, onRetry, action }: { stamp: string; title: string; text: string; onRetry?: () => void; action?: ReactNode }) {
  return (
    <div role="status">
      <p className="stamp">{stamp}</p>
      <h2 tabIndex={-1} style={{ outline: "none" }} className="display mt-7 max-w-[20ch] text-[clamp(1.9rem,3.4vw,3.1rem)]">{title}</h2>
      <p className="measure mt-5 text-lg leading-relaxed text-text-muted">{text}</p>
      <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-5">
        {action}
        {onRetry ? <button type="button" onClick={onRetry} className={secondary}>Try again</button> : null}
        <a href={`mailto:${site.email}`} className="group font-serif text-[clamp(1.3rem,2.4vw,2rem)] leading-tight text-text [overflow-wrap:anywhere]">
          <span className="accent-underline">{site.email}</span>
          <span className="ml-2 inline-block text-text-faint transition-transform group-hover:translate-x-1" aria-hidden>→</span>
        </a>
      </div>
    </div>
  );
}

function Receipt({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="max-w-3xl border-t border-border">
      {rows.map(([k, v]) => (
        <div key={k} className="grid gap-1 border-b border-border py-4 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-6">
          <dt className="mono-label pt-1">{k}</dt>
          <dd className="text-text [overflow-wrap:anywhere]">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** "Today", "Tomorrow", or the short date: the soonest time reads as a hook, not a lookup. */
function relativeDay(iso: string) {
  const d = new Date(iso);
  const t = new Date();
  const k = dayKey(d);
  if (k === dayKey(t)) return "Today";
  t.setDate(t.getDate() + 1);
  return k === dayKey(t) ? "Tomorrow" : dayShort(d);
}

/* ── the page ── */

export function Booking({ initialLen, token, preselect }: { initialLen: Length; token: string | null; preselect: string | null }) {
  const [phase, setPhase] = useState<Phase>("loading");
  const [slots, setSlots] = useState<string[]>([]);
  const [taken, setTaken] = useState<[string, string][]>([]);
  const [noticeHours, setNoticeHours] = useState(12);
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", email: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [booking, setBooking] = useState<BookingView | null>(null);
  const [moving, setMoving] = useState(false);
  const [asking, setAsking] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [zone, setZone] = useState("Europe/Lisbon");
  const preselected = useRef(false);

  const len = (booking?.len ?? initialLen) as Length;

  const focus = (id: string) =>
    requestAnimationFrame(() => {
      const el = document.getElementById(id);
      if (!el) return;
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
      el.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
    });

  const loadSlots = useCallback(async () => {
    const q = new URLSearchParams({ len: String(len) });
    if (token) q.set("except", token);
    const { status, data } = await agenda<Availability>(`/api/slots?${q}`);
    if (status !== 200) return setPhase("down");
    setSlots(data.slots);
    setTaken(data.taken ?? []);
    setNoticeHours(data.noticeHours ?? 12);
    setPhase(data.slots.length ? "ready" : "empty");
    // open on the first day that has room, so fig. 1 is never an empty frame
    const days = byDay(data.slots);
    setDay((d) => (d && days.has(d) ? d : (days.keys().next().value ?? null)));
    setSlot((s) => (s && data.slots.includes(s) ? s : null));
  }, [len, token]);

  const loadBooking = useCallback(async () => {
    const { status, data } = await agenda<BookingView>(`/api/booking/${encodeURIComponent(token!)}`);
    if (status === 404) return setPhase("gone");
    if (status !== 200) return setPhase("down");
    setBooking(data);
    setPhase("ready");
  }, [token]);

  useEffect(() => {
    const kick = setTimeout(() => {
      setZone(visitorZone());
      if (token) loadBooking();
      else loadSlots();
    }, 0);
    return () => clearTimeout(kick);
  }, [token, loadBooking, loadSlots]);

  // ?slot=… from the homepage (or Back after leaving): open on that time, if it is still free.
  useEffect(() => {
    if (preselected.current || !preselect || !slots.includes(preselect)) return;
    preselected.current = true;
    const kick = setTimeout(() => {
      setDay(dayKey(new Date(preselect)));
      setSlot(preselect);
      focus("details");
    }, 0);
    return () => clearTimeout(kick);
  }, [slots, preselect]);

  const retry = () => {
    setPhase("loading");
    if (token && !booking) loadBooking();
    else loadSlots();
  };

  const pickDay = (k: string) => {
    setDay(k);
    setSlot(null);
    setError("");
    // on a phone fig. 1 sits under the register; bring it up, but never jump on desktop
    if (matchMedia("(max-width: 1023px)").matches)
      requestAnimationFrame(() => document.getElementById("times")?.scrollIntoView({ block: "start", behavior: "smooth" }));
  };
  const pickSlot = (iso: string) => {
    if (!token) history.replaceState(null, "", `/agenda?${new URLSearchParams({ ...(len !== 30 ? { len: String(len) } : {}), slot: iso })}`);
    setSlot(iso);
    setError("");
    focus("details");
  };

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget;
    if (!f.reportValidity() || !slot) return;
    setBusy(true);
    setError("");
    const website = (f.elements.namedItem("website") as HTMLInputElement).value;
    const { status, data } = await agenda<{ meet?: string; manage?: string }>("/api/book", {
      start: slot, len, lang: "en", name: form.name, email: form.email, note: form.note, website,
    });
    setBusy(false);
    if (status === 200) {
      setResult({ kind: "booked", when: slot, email: form.email, meet: data.meet, manage: data.manage });
      setPhase("done");
      return focus("done");
    }
    setError(errorFor(status));
    if (status === 409) {
      setSlot(null);
      loadSlots();
    }
  }

  async function move() {
    if (!slot || !token) return;
    setBusy(true);
    setError("");
    const { status } = await agenda(`/api/booking/${encodeURIComponent(token)}/move`, { start: slot });
    setBusy(false);
    if (status === 200) {
      setResult({ kind: "moved", when: slot, meet: booking?.meet });
      setPhase("done");
      return focus("done");
    }
    setError(errorFor(status));
    if (status === 409) {
      setSlot(null);
      loadSlots();
    }
  }

  async function cancel() {
    if (!token) return;
    setBusy(true);
    setError("");
    const { status } = await agenda(`/api/booking/${encodeURIComponent(token)}/cancel`, {});
    setBusy(false);
    if (status === 200) {
      setResult({ kind: "cancelled" });
      setPhase("done");
      return focus("done");
    }
    setError(errorFor(status));
  }

  /* ── cover ── */
  const managing = !!token;
  const live =
    phase === "loading"
      ? "Reading the calendar"
      : phase === "down"
        ? "Calendar unreachable"
        : phase === "gone"
          ? "Booking not found"
          : managing && !moving
            ? "Your booking"
            : nowStatus(taken);
  const status = phase === "ready" && !managing ? nowStatus(taken) : "";
  // the dot tells the same truth as the words: free pulses, busy holds amber, off hours goes out
  const dot = phase === "down" || phase === "gone" || status === "Off the clock" ? "off" : status.startsWith("Busy") ? "busy" : "live";

  const cover = (
    <section className={`border-b border-border ${phase === "done" ? "no-print" : ""}`}>
      <Container>
        <Reveal immediate className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-border pb-5 pt-10 sm:pt-16">
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
            <p className="mono-label">{"/// FC-Agenda"}</p>
            <p className="mono-label">{site.locator}</p>
          </div>
          <p className="mono-label flex items-center gap-2" aria-live="polite">
            <span className="relative flex size-1.5" aria-hidden>
              {dot === "live" ? <span className="absolute inline-flex size-full animate-ping rounded-full bg-positive/70 motion-reduce:animate-none" /> : null}
              <span className={`relative inline-flex size-1.5 rounded-full ${dot === "live" ? "bg-positive" : dot === "busy" ? "bg-accent" : "bg-text-faint"}`} />
            </span>
            {live}
          </p>
        </Reveal>

        <div className="pb-14 pt-12 sm:pb-20 sm:pt-16">
          <Reveal immediate>
            <h1 className="line-mask">
              <span className="line-inner display max-w-[16ch] text-[clamp(2.7rem,7.4vw,7rem)] leading-[0.92]">
                {managing && booking ? (
                  <>
                    Your call on <em className="pr-[0.04em] italic text-accent-text">{dayLong(new Date(booking.start))}</em>.
                  </>
                ) : managing && phase === "gone" ? (
                  <>Nothing to manage.</>
                ) : managing ? (
                  <>Your call.</>
                ) : (
                  <>
                    Book <em className="pr-[0.08em] italic text-accent-text">{lengthWords[len]}</em> with me.
                  </>
                )}
              </span>
            </h1>
          </Reveal>

          <Reveal delay={140} immediate>
            {managing ? (
              <div className="mt-12 max-w-xl sm:mt-14">
                {phase === "gone" ? null : (
                <p className="text-lg leading-relaxed text-text-muted">
                  {booking
                    ? booking.past
                      ? "This call already happened. To talk again, book a new time."
                      : `${until(booking.start, booking.len)}, your time (${zone}). ${booking.len} minutes on Google Meet. You can move it to another open time or cancel it; Google Calendar updates the invite either way.`
                    : phase === "down"
                        ? "The calendar did not answer, so I can’t show this booking right now."
                        : "Looking up the booking from your invite."}
                </p>
                )}
                {booking && !booking.past && phase === "ready" && !moving ? (
                  asking ? (
                    <div className="no-print mt-8 border-t border-border pt-6">
                      <p className="text-text">Cancel the call on {whenLong(booking.start)}? The invite disappears from your calendar and I get a note.</p>
                      <div className="mt-5 flex flex-wrap items-center gap-3">
                        <button type="button" onClick={cancel} disabled={busy} className={primary}>
                          {busy ? "Cancelling…" : "Yes, cancel it"}
                        </button>
                        <button type="button" onClick={() => setAsking(false)} className={secondary}>Keep it</button>
                      </div>
                      {error ? <p role="alert" className="mt-4 text-sm text-accent-text">{error}</p> : null}
                    </div>
                  ) : (
                    <div className="no-print mt-8 flex flex-wrap items-center gap-3">
                      <button type="button" onClick={() => { setMoving(true); setPhase("loading"); loadSlots(); }} className={primary}>
                        Move it <Arrow />
                      </button>
                      <button type="button" onClick={() => { setAsking(true); setError(""); }} className={secondary}>Cancel the call</button>
                      {booking.meet ? (
                        <a href={booking.meet} target="_blank" rel="noreferrer" className="link-quiet ml-3 text-sm">
                          <span className="accent-underline pb-0.5">Open Google Meet ↗</span>
                        </a>
                      ) : null}
                    </div>
                  )
                ) : null}
              </div>
            ) : (
              <div className="mt-12 grid gap-10 sm:mt-14 lg:grid-cols-[minmax(0,34rem)_minmax(0,1fr)] lg:gap-16">
                <div>
                  <p className="text-lg leading-relaxed text-text-muted">
                    These times are read live from my calendar, with classes, calls and travel already taken out. Pick one and the Google Meet invite reaches your inbox; you can move or cancel it from there.
                  </p>
                  <div className="no-print mt-8 flex min-h-12 flex-wrap items-center gap-x-6 gap-y-3">
                    {slots[0] ? (
                      <>
                        <button type="button" onClick={() => { setDay(dayKey(new Date(slots[0]))); pickSlot(slots[0]); }} className={primary}>
                          Soonest: {relativeDay(slots[0])}, {time(slots[0])} <Arrow />
                        </button>
                        <a href="#time" className="link-quiet text-sm">
                          <span className="accent-underline pb-0.5">or look through three weeks ↓</span>
                        </a>
                      </>
                    ) : phase === "loading" ? (
                      <span className="mono-label">Finding the soonest time…</span>
                    ) : null}
                  </div>
                </div>
                <dl className="grid grid-cols-2 gap-x-8 gap-y-6 self-start border-t border-border pt-5 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
                  {[
                    ["Length", `${len} minutes`],
                    ["Where", "Google Meet"],
                    ["Hours", "Weekdays, 09–19 Porto"],
                    ["Shown in", zone.replaceAll("_", " ")],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt className="mono-label">{k}</dt>
                      <dd className="mt-1.5 text-sm text-text">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </Reveal>
        </div>
      </Container>
    </section>
  );

  /* ── body ── */
  let body: ReactNode = null;
  const picking = !managing || moving;

  if (phase === "done" && result) {
    const r = result;
    body =
      r.kind === "cancelled" ? (
        <Part id="done" label="Cancelled" title="The call is off.">
          <p className="measure text-lg leading-relaxed text-text-muted">Google Calendar sent you the cancellation. If you want another time, the agenda is still open.</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/agenda" className={primary}>Book another time <Arrow /></Link>
          </div>
        </Part>
      ) : (
        <Part id="done" label={r.kind === "booked" ? "Booked" : "Moved"} title={<>See you on <em className="italic text-accent-text">{dayLong(new Date(r.when))}</em>.</>}>
          <Receipt
            rows={[
              ["When", `${until(r.when, len)} · ${zone.replaceAll("_", " ")}`],
              ["Where", r.meet ? <a href={r.meet} target="_blank" rel="noreferrer" className="accent-underline">{r.meet.replace("https://", "")} ↗</a> : "Google Meet, link in the invite"],
              ...(r.kind === "booked"
                ? ([
                    ["Invite", `Sent to ${r.email}`],
                    ["Change it", r.manage ? <a href={r.manage} className="accent-underline">Move or cancel this call →</a> : "From the link in the invite"],
                  ] as [string, ReactNode][])
                : ([["Invite", "Updated in your calendar"]] as [string, ReactNode][])),
            ]}
          />
          <div className="no-print mt-9 flex flex-wrap items-center gap-3">
            {r.meet ? (
              <a href={r.meet} target="_blank" rel="noreferrer" className={primary}>
                Open Google Meet <span aria-hidden>↗</span>
              </a>
            ) : null}
            <button type="button" onClick={() => window.print()} className={secondary}>
              Print the receipt
            </button>
          </div>
          <p className="measure mt-8 text-sm leading-relaxed text-text-muted">
            The link to move or cancel is also in the invite, so you don’t need to keep this page.
          </p>
        </Part>
      );
  } else if (phase === "down") {
    body = (
      <Part id="status" label="Status">
        <Notice stamp="Calendar unreachable" title="I can’t read my calendar right now." text="It is usually back within a minute. If it isn’t, write to me and we’ll settle a time by email." onRetry={retry} />
      </Part>
    );
  } else if (phase === "empty") {
    body = (
      <Part id="status" label="Status">
        <Notice stamp="Nothing open" title="The next three weeks are full." text="Write to me and we’ll find a time outside the agenda." />
      </Part>
    );
  } else if (phase === "gone") {
    body = (
      <Part id="status" label="Status">
        <Notice
          stamp="Not found"
          title="This booking no longer exists."
          text="It may have been cancelled, or the link was cut short when it was copied. Book a new time, or write to me."
          action={<Link href="/agenda" className={primary}>Book a new time <Arrow /></Link>}
        />
      </Part>
    );
  } else if (picking && (phase === "loading" || phase === "ready")) {
    const list = day ? byDay(slots).get(day) ?? [] : [];
    body = (
      <>
        <Part id="time" n="01" label={moving ? "New time" : "Time"} title={moving ? "Pick the new time." : "When suits you?"}>
          {phase === "loading" ? (
            <Skeleton />
          ) : (
            <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14">
              <div className="lg:sticky lg:top-24 lg:self-start">
                <Register slots={slots} day={day} onDay={pickDay} />
                <HowRead className="mt-12 hidden lg:block" />
              </div>
              <div id="times" className="scroll-mt-20">
                {day ? (
                  <>
                    <DayPlate day={day} open={list} taken={taken} noticeHours={noticeHours} slot={slot} len={len} zone={zone} onSlot={pickSlot} />
                    <HowRead className="mt-12 lg:hidden" />
                  </>
                ) : (
                  <div className="border-t border-border pt-5">
                    <p className="mono-label">Times</p>
                    <p className="mt-3 max-w-xs text-sm leading-relaxed text-text-muted">
                      Choose a day on the left to see its open times. Faint days are already full.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </Part>

        {slot ? (
          <Part id="details" n="02" label={moving ? "Confirm" : "Details"} title={<>{whenLong(slot)}.</>}>
            <p className="mono-label -mt-6 mb-10">
              {until(slot, len)} · {zone.replaceAll("_", " ")} · Google Meet
            </p>
            {moving && booking ? (
              <div>
                <Receipt rows={[["Was", <s key="was" className="text-text-faint decoration-accent">{whenLong(booking.start)}</s>], ["Becomes", `${until(slot, len)} · ${zone.replaceAll("_", " ")}`]]} />
                <div className="mt-9 flex flex-wrap items-center gap-3">
                  <button type="button" onClick={move} disabled={busy} className={primary}>
                    {busy ? "Moving…" : "Move the call"} {busy ? null : <Arrow />}
                  </button>
                  <button type="button" onClick={() => { setMoving(false); setSlot(null); setDay(null); setPhase("ready"); }} className={secondary}>
                    Keep the current time
                  </button>
                </div>
                {error ? <p role="alert" className="mt-4 text-sm text-accent-text">{error}</p> : null}
              </div>
            ) : (
              <form onSubmit={submit} noValidate={false} className="grid max-w-3xl gap-x-10 gap-y-9 sm:grid-cols-2">
                <Field label="Name" name="name" autoComplete="name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
                <Field label="Email" name="email" type="email" autoComplete="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
                <Field label="What is it about" name="note" optional multiline value={form.note} onChange={(v) => setForm({ ...form, note: v })} />
                <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] size-px" />
                <div className="sm:col-span-2">
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
                    <button type="submit" disabled={busy} className={primary}>
                      {busy ? "Booking…" : `Book ${dayShort(new Date(slot))}, ${time(slot)}`} {busy ? null : <Arrow />}
                    </button>
                    <button type="button" onClick={() => { setSlot(null); focus("time"); }} className="link-quiet text-sm">
                      Change the time
                    </button>
                  </div>
                  {error ? <p role="alert" className="mt-4 text-sm text-accent-text">{error}</p> : null}
                  <p className="mt-6 max-w-xl text-sm leading-relaxed text-text-muted">
                    The invite comes from {site.email} with the Meet link. Your name, email and note go into that calendar event and nowhere else. Details in the <Link href="/agenda/privacy" target="_blank" rel="noopener" className="underline decoration-border-strong underline-offset-2 hover:text-text">privacy notice ↗</Link>.
                  </p>
                </div>
              </form>
            )}
          </Part>
        ) : null}
      </>
    );
  }

  return (
    <>
      {cover}
      {body}
    </>
  );
}
