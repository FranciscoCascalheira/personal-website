// Runs the KeyBlitz port on a <canvas>: fixed 60 Hz ticks, keyboard and pointer
// input, scores in localStorage. Loaded only after the visitor clicks "Play it".
import {
  createGame, tick, press, release, input, pointer, mulberry32, SCREEN_H, SCREEN_W, type Game, type Input,
} from "./engine.ts";
import { draw, type Extra, type Sprites } from "./render.ts";

const KEY = "keyblitz:v1";
export interface Stored { last: { score: number; wpm: number; accuracy: number; when: string } | null; best: number }

/** The RTC format of the original: DD MM YY HH MM, spaces as separators (the font has no punctuation). */
export const stamp = (d: Date) =>
  [d.getDate(), d.getMonth() + 1, d.getFullYear() % 100, d.getHours(), d.getMinutes()]
    .map((n) => String(n).padStart(2, "0")).join(" ");

export function readStored(): Stored {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (s && Number.isFinite(s.best) && (s.last === null || (Number.isFinite(s.last?.wpm) && Number.isFinite(s.last?.accuracy) && Number.isFinite(s.last?.score) && typeof s.last?.when === "string"))) return s;
  } catch { /* private mode or corrupt value: start empty */ }
  return { last: null, best: 0 };
}
const writeStored = (s: Stored) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full or blocked */ } };

export interface Handle { destroy(): void; resume(): void }
export interface Hooks {
  /** a short sentence for the live region, and for the visible summary when a game ends */
  announce(msg: string, kind: "state" | "summary" | "focus"): void;
  /** the menu's EXIT (or Esc in the menu) */
  exit(): void;
}

const SPECIAL: Record<string, Input> = {
  ArrowUp: "up", ArrowDown: "down", Enter: "enter", NumpadEnter: "enter", Escape: "escape", Space: "space",
};
const PHASE_SAYS = {
  menu: "Menu. Up and down to choose, Enter to confirm, Escape to leave.",
  playing: "Playing. Type the words on the asteroids.",
  scores: "Scores. Escape to go back.",
  gameover: "Game over.",
} as const;

export async function mountGame(canvas: HTMLCanvasElement, sprites: Sprites, hooks: Hooks): Promise<Handle> {
  const cx = canvas.getContext("2d")!;
  canvas.width = SCREEN_W; canvas.height = SCREEN_H;
  cx.imageSmoothingEnabled = false;

  // generate_test seeded from the clock, as the C seeded it from the RTC
  const g: Game = createGame(() => {
    const d = new Date();
    return mulberry32(d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds());
  });
  let stored = readStored();
  if (stored.last) { g.wpm = stored.last.wpm; g.accuracy = stored.last.accuracy; } // the scores screen reads the last game

  let paused = !document.hasFocus() || document.activeElement !== canvas;
  let ptr: { x: number; y: number } | null = null;
  const down = new Map<string, string>();
  let lastPhase = g.phase;
  let raf = 0, prev = 0, acc = 0, dead = false;
  const STEP = 1000 / 60;

  const extra = (): Extra => ({ best: stored.best, when: stored.last?.when ?? "" });

  const settle = () => {
    if (g.quit) { g.quit = false; hooks.exit(); return; }
    if (g.phase === lastPhase) return;
    lastPhase = g.phase;
    if (g.phase === "gameover") {
      const when = stamp(new Date());
      stored = { last: { score: g.score, wpm: g.wpm, accuracy: g.accuracy, when }, best: Math.max(stored.best, g.score) };
      writeStored(stored);
      hooks.announce(
        `Game over. Score ${g.score}, ${g.wpm} words per minute, ${g.accuracy}% accuracy, ${g.wordsTyped} ${g.wordsTyped === 1 ? "word" : "words"} shot down.`,
        "summary",
      );
    } else hooks.announce(PHASE_SAYS[g.phase], "state");
  };

  const frame = (t: number) => {
    if (dead) return;
    acc = Math.min(acc + (t - prev), STEP * 5);
    prev = t;
    if (!paused) while (acc >= STEP) { tick(g); acc -= STEP; settle(); }
    else acc = 0;
    draw(cx, sprites, g, extra(), ptr, paused);
    raf = requestAnimationFrame(frame);
  };

  const toGame = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: Math.min(SCREEN_W - 1, Math.floor(((e.clientX - r.left) * SCREEN_W) / r.width)),
      y: Math.min(SCREEN_H - 1, Math.floor(((e.clientY - r.top) * SCREEN_H) / r.height)),
    };
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // The letter the visitor typed, not the key's position: AZERTY, QWERTZ and Dvorak can play.
    const ch = /^[a-z]$/i.test(e.key) ? e.key.toUpperCase() : null;
    const sp = SPECIAL[e.code];
    if (!ch && !sp) return; // Tab and the rest keep working: the game never traps focus
    e.preventDefault();
    if (paused) return;
    if (ch) { down.set(e.code, ch); press(g, ch); } // held keys repeat, as the keyboard controller did
    else { if (e.repeat) return; input(g, sp); }
    settle();
  };
  const onKeyUp = (e: KeyboardEvent) => { const ch = down.get(e.code); down.delete(e.code); if (ch) release(g, ch); };
  const onMove = (e: PointerEvent) => { ptr = toGame(e); if (!paused) { pointer(g, ptr.x, ptr.y, false); } };
  const onDown = (e: PointerEvent) => {
    ptr = toGame(e);
    if (paused) return;
    pointer(g, ptr.x, ptr.y, true);
    settle();
  };
  const onFocus = () => { paused = false; hooks.announce(PHASE_SAYS[g.phase], "state"); };
  const onBlur = () => { paused = true; };
  const onLeave = () => { ptr = null; };

  canvas.addEventListener("keydown", onKeyDown);
  canvas.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("focus", onFocus);
  canvas.addEventListener("blur", onBlur);
  window.addEventListener("blur", onBlur);
  const io = new IntersectionObserver(([en]) => { if (!en.isIntersecting) paused = true; });
  io.observe(canvas); // scrolled out of view: pause, so lives do not drain unseen
  prev = performance.now();
  raf = requestAnimationFrame(frame);
  canvas.focus();
  if (document.activeElement === canvas) paused = false;
  hooks.announce(PHASE_SAYS.menu, "state");

  return {
    resume: () => canvas.focus(),
    destroy() {
      dead = true;
      io.disconnect();
      cancelAnimationFrame(raf);
      canvas.removeEventListener("keydown", onKeyDown);
      canvas.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("focus", onFocus);
      canvas.removeEventListener("blur", onBlur);
      window.removeEventListener("blur", onBlur);
    },
  };
}
