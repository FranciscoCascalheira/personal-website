"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Handle } from "@/lib/keyblitz/play";

type Phase = "poster" | "loading" | "running" | "error";

const BASE = "/keyblitz";

/** fig. 5 — KeyBlitz, playable. A port of the C game to a canvas: before the
 *  click it is the captured menu and a button, and none of the game's code is
 *  loaded. After it, the game mounts and takes the keys only while it has
 *  focus; Escape in its menu leaves and gives the focus back to the button.
 *  Without a physical keyboard (a phone) it stays the capture, with a note. */
export function KeyBlitzPlay() {
  const [phase, setPhase] = useState<Phase>("poster");
  const [live, setLive] = useState("");
  const [summary, setSummary] = useState("");
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const handle = useRef<Handle | null>(null);
  const start = useRef<HTMLButtonElement | null>(null);
  const alive = useRef(false);

  const leave = useCallback(() => {
    handle.current?.destroy();
    handle.current = null;
    setPhase("poster");
    setLive("Left KeyBlitz.");
    requestAnimationFrame(() => start.current?.focus());
  }, []);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      handle.current?.destroy();
      handle.current = null;
    };
  }, []);

  const play = async () => {
    setPhase("loading");
    setSummary("");
    try {
      const [{ mountGame }, { loadSprites }] = await Promise.all([import("@/lib/keyblitz/play"), import("@/lib/keyblitz/render")]);
      const sprites = await loadSprites(BASE);
      if (!alive.current) return;
      setPhase("running"); // the canvas renders now; wait one frame for it
      await new Promise((r) => requestAnimationFrame(r));
      if (!alive.current || !canvas.current) return;
      const h = await mountGame(canvas.current, sprites, {
        exit: leave,
        announce: (msg, kind) => {
          setLive(msg);
          if (kind === "summary") setSummary(msg);
          else if (kind === "state") setSummary("");
        },
      });
      if (alive.current) handle.current = h;
      else h.destroy();
    } catch {
      setPhase("error");
      setLive("The game did not load.");
      requestAnimationFrame(() => start.current?.focus());
    }
  };

  const running = phase === "running";
  return (
    <figure id="fig-play" aria-labelledby="fig3-caption" className="scroll-mt-24 border-y border-border-strong">
      <div className="py-6 sm:py-8">
        <div
          className="relative mx-auto aspect-[4/3] w-full max-w-[800px] bg-black"
        >
          {running ? (
            <canvas
              ref={canvas}
              tabIndex={0}
              role="application"
              aria-label="KeyBlitz, the game. Type the words on the falling asteroids. Escape in the menu leaves; Tab moves on."
              className="block h-full w-full outline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              style={{ imageRendering: "pixelated", cursor: "none", touchAction: "none" }}
            />
          ) : (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`${BASE}/menu.png`}
                width={800}
                height={600}
                loading="lazy"
                decoding="async"
                alt="The KeyBlitz menu: the logo (it carries the game’s working name, SpeedType), and PLAY, SCORES and EXIT in boxes, over a field of stars."
                className="block h-full w-full"
                style={{ imageRendering: "pixelated" }}
              />
              <div className="absolute inset-0 flex items-end justify-center bg-gradient-to-t from-black/70 via-transparent to-transparent pb-5 sm:pb-8">
                {(
                  <button
                    ref={start}
                    type="button"
                    onClick={play}
                    disabled={phase === "loading"}
                    className="tap inline-flex min-h-11 pointer-coarse:hidden items-center gap-2 bg-field px-6 py-3 text-sm font-medium text-field-ink disabled:opacity-70"
                  >
                    {phase === "loading" ? "Loading…" : phase === "error" ? "Try again" : "Play it"}
                    <span aria-hidden>→</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>
        {!running ? (
          <p className="mt-4 hidden text-sm leading-relaxed text-text-muted pointer-coarse:block">
            KeyBlitz is typed on a keyboard, so it does not start on a phone. This is the menu, captured from the original.
          </p>
        ) : null}
        <p className="sr-only" role="status" aria-live="polite">
          {live}
        </p>
        {phase === "error" ? (
          <p className="mt-4 text-sm text-text-muted">The game did not load. The menu above is a capture of it.</p>
        ) : null}
        {summary ? (
          <p className="mt-4 font-mono text-[0.78rem] text-text" data-testid="kb-summary">
            {summary}
          </p>
        ) : null}
        {running ? (
          <p className="mt-4 text-sm leading-relaxed text-text-muted">
            One asteroid a second, about 60 words a minute to hold the line. Type the lowest word first; Space restarts after a game.
          </p>
        ) : null}
        <noscript>
          <p className="mt-4 text-sm text-text-muted">The game needs JavaScript; this is a capture of its menu.</p>
        </noscript>
      </div>
      <figcaption id="fig3-caption" className="border-t border-border py-3">
        <span className="mono-label">
          fig. 3 — KeyBlitz, playable · a port of the original C game to the browser: the rules and sprites are read from
          the project’s repository, and the game belongs to the four of us (my part is the RTC driver and the interface
          layer) · the logo carries the game’s working name, SpeedType · the best score and the date of your last game are
          additions of the port and stay in your browser; the original’s scores screen shows only the last game’s WPM and
          accuracy · Escape in the game’s menu leaves
        </span>
      </figcaption>
    </figure>
  );
}
