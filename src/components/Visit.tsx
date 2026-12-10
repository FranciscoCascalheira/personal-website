"use client";

/**
 * Visit — the reading log, without cookies or addresses.
 *
 * A link I send carries `?r=<tag>` (one per application). The tag is kept in
 * sessionStorage for the tab, so the pages read after the first one count
 * towards it too. Each page view, the time it stayed visible, and a click on
 * the CV, email, GitHub or "Book a call" are posted to /api/v, which writes one
 * line to the server log. No cookie, no IP, no fingerprint; closing the tab
 * forgets everything.
 *
 * /agenda is skipped on purpose: its privacy notice promises no analytics.
 */

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const TAG = /^[a-z0-9-]{1,32}$/;

function session(): { v: string; r?: string; first: boolean } {
  try {
    const s = window.sessionStorage;
    const fromUrl = new URLSearchParams(location.search).get("r")?.toLowerCase();
    if (fromUrl && TAG.test(fromUrl)) s.setItem("fc-r", fromUrl);
    let v = s.getItem("fc-v");
    if (!v) {
      v = Math.random().toString(36).slice(2, 10);
      s.setItem("fc-v", v);
    }
    const first = !s.getItem("fc-seen");
    s.setItem("fc-seen", "1");
    return { v, r: s.getItem("fc-r") ?? undefined, first };
  } catch {
    return { v: "nostore", first: false };
  }
}

function send(body: Record<string, unknown>) {
  const data = JSON.stringify(body);
  if (!navigator.sendBeacon?.("/api/v", new Blob([data], { type: "application/json" }))) {
    fetch("/api/v", { method: "POST", body: data, keepalive: true }).catch(() => {});
  }
}

function clickKind(a: HTMLAnchorElement): string | null {
  const h = a.getAttribute("href") ?? "";
  if (h.endsWith(".pdf")) return "cv";
  if (h.startsWith("mailto:")) return "email";
  if (h.includes("github.com")) return "github";
  if (h.includes("linkedin.com")) return "linkedin";
  if (h.startsWith("/agenda")) return "call";
  return null;
}

export function Visit() {
  const path = usePathname();

  useEffect(() => {
    if (path.startsWith("/agenda")) return;
    const { v, r, first } = session();
    let from: string | undefined;
    try {
      from = first && document.referrer ? new URL(document.referrer).hostname : undefined;
    } catch {}
    send({ v, r, p: path, from });

    let shown = document.visibilityState === "visible" ? Date.now() : 0;
    let seen = 0;
    const flush = () => {
      if (shown) seen += Date.now() - shown;
      shown = 0;
      if (seen >= 2000) send({ v, r, p: path, s: Math.round(seen / 1000) });
      seen = 0;
    };
    const onVis = () => {
      if (document.visibilityState === "hidden") flush();
      else shown = Date.now();
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a");
      const k = a && clickKind(a);
      if (k) send({ v, r, p: path, e: k });
    };
    document.addEventListener("visibilitychange", onVis);
    document.addEventListener("click", onClick, true);
    return () => {
      flush();
      document.removeEventListener("visibilitychange", onVis);
      document.removeEventListener("click", onClick, true);
    };
  }, [path]);

  return null;
}
