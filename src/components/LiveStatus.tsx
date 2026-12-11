"use client";

import { useEffect, useState } from "react";

/**
 * A genuinely live Porto local-time readout. Its dot is neutral: in the
 * header the green is kept for "the production API answered" (the Hero stamp).
 * Renders nothing until mounted to avoid an SSR/client mismatch.
 */
export function LiveClock({ className = "" }: { className?: string }) {
  const [time, setTime] = useState<string | null>(null);

  useEffect(() => {
    const fmt = () =>
      new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
        timeZone: "Europe/Lisbon",
      }).format(new Date());
    const kick = setTimeout(() => setTime(fmt()), 0);
    const id = setInterval(() => setTime(fmt()), 1000);
    return () => {
      clearTimeout(kick);
      clearInterval(id);
    };
  }, []);

  return (
    <span className={className} suppressHydrationWarning>
      {time ?? "··:··:··"}
    </span>
  );
}

export function LiveStatusHeader() {
  return (
    <p className="mono-label flex items-center gap-2">
      <span className="size-1.5 rounded-full bg-text-faint" aria-hidden />
      Local time
      <span className="text-text-faint">·</span>
      <LiveClock className="font-mono tabular-nums normal-case tracking-normal" />
      <span className="text-text-faint">Porto</span>
    </p>
  );
}
