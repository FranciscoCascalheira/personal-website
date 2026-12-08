"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { agenda, dayShort, firstPerDay, time } from "@/lib/agenda";

/** The Contact section's second way in: the next open times, read live from
 *  the calendar. Renders the plain "Book a call" link first and fills the times
 *  in only if the calendar answers — so a dead API costs the page nothing. */
export function NextSlots() {
  const [next, setNext] = useState<string[]>([]);

  useEffect(() => {
    let alive = true;
    agenda<{ slots?: string[] }>("/api/slots?len=30").then(({ status, data }) => {
      if (alive && status === 200 && data.slots) setNext(firstPerDay(data.slots, 3));
    });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="mt-10">
      <p className="mono-label">
        {"/// Or book a call"}
        {next.length ? (
          <>
            {" · next open"}
            <span className="hidden sm:inline">, read live from my calendar</span>
          </>
        ) : null}
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {next.map((iso) => (
          <Link
            key={iso}
            href={`/agenda?slot=${encodeURIComponent(iso)}`}
            className="group inline-flex items-baseline gap-2 border border-border-strong px-4 py-2 text-sm text-text transition-colors hover:bg-bg-elevated"
          >
            {dayShort(new Date(iso))}
            <span className="font-mono text-xs tabular-nums text-accent-text">{time(iso)}</span>
          </Link>
        ))}
        <Link href="/agenda" className="group inline-flex items-center gap-2 bg-text px-4 py-2 text-sm font-medium text-bg">
          {next.length ? "All open times" : "Book a call"}
          <span className="transition-transform group-hover:translate-x-0.5" aria-hidden>
            →
          </span>
        </Link>
      </div>
    </div>
  );
}
