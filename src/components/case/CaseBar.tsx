"use client";
import type { ReactNode } from "react";
import { useZoneUnder } from "../useZoneUnder";

/** The case page's fixed top bar: takes the register of the zone under it. */
export function CaseBar({ children }: { children: ReactNode }) {
  const night = useZoneUnder(72);
  return (
    <>
    <header
      className={`${night ? "zone-night " : ""}no-print fixed inset-x-0 top-0 z-40 border-b border-border bg-bg transition-colors duration-300 ease-[var(--ease-press)]`}
    >
      {children}
    </header>
    <div id="evidence-root" className="evidence-root" />
    </>
  );
}
