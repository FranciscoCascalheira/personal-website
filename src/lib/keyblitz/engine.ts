// KeyBlitz game rules, ported from the C original (game/state.c, game/menu.c,
// utils/stats.c). Pure state, no drawing and no DOM: `tick` is one timer
// interrupt (60 Hz), `press`/`release` are keyboard scancodes. Every constant
// and quirk below carries its origin in ../../../../frente7/regras.md.
import { WORD_POOL } from "./words.ts";

export const SCREEN_W = 800;
export const SCREEN_H = 600;
export const MAX_ASTEROIDS = 10;
export const MAX_PROJECTILES = 10;
export const WORDS_PER_GAME = 200; // MODE_30S
export const LIVES = 3;
export const DANGER_Y = 420;
export const SPAWN_EVERY = 60; // ticks
export const AST_W = 38; // 48 * 4 / 5
export const AST_H = 38;
export const EXPLOSION_TICKS = 15;
export const PROJECTILE_FRAMES = 8;
export const MS_PER_TICK = 16;

export const MENU_ITEMS = ["PLAY", "SCORES", "EXIT"] as const;
export const MENU_BOX = { w: 300, h: 50, x: 250, firstY: 350, gapY: 70 } as const;

// On-screen keyboard geometry (init_keyboard).
const KEY = { w: 40, h: 40, gap: 10, startY: 420 } as const;
const ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"] as const;
export interface Key { letter: string; x: number; y: number; w: number; h: number }
export const KEYBOARD: readonly Key[] = (() => {
  const out: Key[] = new Array(26);
  ROWS.forEach((row, r) => {
    const x0 = (SCREEN_W - (row.length * KEY.w + (row.length - 1) * KEY.gap)) / 2;
    [...row].forEach((letter, i) => {
      out[letter.charCodeAt(0) - 65] = {
        letter, x: x0 + i * (KEY.w + KEY.gap), y: KEY.startY + r * (KEY.h + KEY.gap), w: KEY.w, h: KEY.h,
      };
    });
  });
  return out;
})();

export type Phase = "menu" | "playing" | "gameover" | "scores";

export interface Asteroid {
  x: number; y: number; w: number; h: number; speed: number;
  word: string; active: boolean; typed: number; target: boolean;
  exploding: boolean; explosionFrame: number;
}
export interface Projectile {
  x: number; y: number; destX: number; destY: number; vx: number; vy: number;
  active: boolean; fatal: boolean; targetIdx: number;
}

export type Rng = () => number; // [0, 1)

export interface Game {
  phase: Phase;
  menuSelected: number;
  asteroids: Asteroid[];
  projectiles: Projectile[];
  pressed: boolean[];
  lives: number;
  score: number;
  ticks: number;
  timeMs: number;
  wordsTyped: number;
  keystrokes: number;
  correct: number;
  wpm: number; // last values, kept for the scores screen (not reset)
  accuracy: number;
  testWords: string[];
  wordIndex: number;
  quit: boolean;
  rng: Rng;
  reseed: () => Rng; // generate_test seeds from the clock every time it runs
}

const f32 = Math.fround; // the C state is `float`

/** utils/stats.c */
export const avgWpm = (words: number, ms: number) => (ms === 0 ? 0 : Math.trunc(words / (ms / 60000)));
export const accuracyPct = (correct: number, total: number) =>
  total === 0 ? 0 : Math.trunc((correct / total) * 100);

/** Small deterministic PRNG (the C code used libc rand(), not reproducible here). */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const randInt = (rng: Rng, n: number) => Math.floor(rng() * n);

/** generate_test: a partial Fisher-Yates over the pool, first n picks. */
export function generateTest(rng: Rng, n = WORDS_PER_GAME): string[] {
  const idx = WORD_POOL.map((_, i) => i);
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const j = i + randInt(rng, idx.length - i);
    [idx[i], idx[j]] = [idx[j], idx[i]];
    out.push(WORD_POOL[idx[i]]);
  }
  return out;
}

const blankAsteroid = (): Asteroid => ({
  x: 0, y: 0, w: 0, h: 0, speed: 0, word: "", active: false, typed: 0, target: false,
  exploding: false, explosionFrame: 0,
});
const blankProjectile = (): Projectile => ({
  x: 0, y: 0, destX: 0, destY: 0, vx: 0, vy: 0, active: false, fatal: false, targetIdx: -1,
});

/** game_init. `reseed` plays the role of srand(hh*3600+mm*60+ss) from the RTC. */
export function createGame(reseed: () => Rng): Game {
  return {
    phase: "menu", menuSelected: 0,
    asteroids: Array.from({ length: MAX_ASTEROIDS }, blankAsteroid),
    projectiles: Array.from({ length: MAX_PROJECTILES }, blankProjectile),
    pressed: new Array(26).fill(false),
    lives: LIVES, score: 0, ticks: 0, timeMs: 0, wordsTyped: 0, keystrokes: 0, correct: 0,
    wpm: 0, accuracy: 0,
    testWords: generateTest(reseed()), wordIndex: 0,
    quit: false, rng: mulberry32(12345), reseed, // C: one libc stream, srand(12345) at the first draw
  };
}

/** reset_game_state. Keeps wpm/accuracy for the scores screen, and keeps the words
 *  already sitting in the asteroid slots (the C code never clears them). */
export function resetGame(g: Game) {
  for (const a of g.asteroids) { a.active = false; a.target = false; a.exploding = false; a.typed = 0; }
  for (const p of g.projectiles) p.active = false;
  g.ticks = 0; g.lives = LIVES; g.score = 0; g.keystrokes = 0; g.correct = 0;
  g.wordIndex = 0; g.timeMs = 0; g.wordsTyped = 0;
}

function spawn(g: Game) {
  const a = g.asteroids.find((s) => !s.active);
  if (!a) return;
  a.active = true;
  a.w = AST_W; a.h = AST_H;
  // Quirk kept: the margin is sized from the word the slot held BEFORE the new one.
  const margin = Math.max(30, (a.word.length * 18) / 2 | 0);
  const minX = margin;
  const maxX = SCREEN_W - margin - a.w;
  a.x = minX + randInt(g.rng, maxX - minX + 1);
  a.y = 0; a.speed = 1; a.typed = 0; a.target = false; a.exploding = false; a.explosionFrame = 0;
  if (g.wordIndex >= g.testWords.length) { const r = g.reseed(); g.testWords = generateTest(r); g.rng = r; g.wordIndex = 0; } // generate_test re-seeds the shared stream
  a.word = g.testWords[g.wordIndex++].slice(0, 15);
}

/** game_handle_timer: one tick. */
export function tick(g: Game) {
  if (g.phase !== "playing") return;
  g.ticks++;
  g.timeMs += MS_PER_TICK;
  g.wpm = avgWpm(g.wordsTyped, g.timeMs);
  g.accuracy = accuracyPct(g.correct, g.keystrokes);

  if (g.ticks % SPAWN_EVERY === 0) spawn(g);

  for (const a of g.asteroids) {
    if (!a.active) continue;
    if (a.exploding) {
      a.explosionFrame++;
      if (a.explosionFrame >= EXPLOSION_TICKS) {
        a.active = false; a.exploding = false; g.score += 10; g.wordsTyped++;
      }
    } else {
      a.y = f32(a.y + a.speed);
      if (a.y + a.h >= DANGER_Y) {
        a.active = false; a.target = false; a.typed = 0;
        g.lives--;
        if (g.lives <= 0) g.phase = "gameover";
      }
    }
  }

  for (const p of g.projectiles) {
    if (!p.active) continue;
    p.x = f32(p.x + p.vx);
    p.y = f32(p.y + p.vy);
    if (p.y <= p.destY) {
      p.active = false;
      if (p.fatal) {
        const t = g.asteroids[p.targetIdx]; // quirk kept: the slot may hold another asteroid by now
        if (t.active && !t.exploding) { t.exploding = true; t.explosionFrame = 0; }
      }
    }
  }
}

/** One letter key going down while playing (the Type-to-Pop block). */
function typeLetter(g: Game, letter: string) {
  g.keystrokes++;
  let ti = g.asteroids.findIndex((a) => a.active && a.target);
  if (ti === -1) {
    let maxY = -1;
    g.asteroids.forEach((a, i) => {
      if (a.active && a.word[0]?.toUpperCase() === letter && a.y > maxY) { maxY = a.y; ti = i; }
    });
    if (ti !== -1) g.asteroids[ti].target = true;
  }
  if (ti === -1) return;
  const a = g.asteroids[ti];
  if (a.word[a.typed]?.toUpperCase() !== letter) return; // a miss costs keystroke accuracy only
  g.correct++;
  a.typed++;
  const p = g.projectiles.find((q) => !q.active);
  if (!p) return;
  const k = KEYBOARD[letter.charCodeAt(0) - 65];
  p.active = true;
  p.x = f32(k.x + k.w / 2);
  p.y = k.y;
  p.destX = f32(a.x + a.w / 2);
  p.destY = f32(a.y + a.h / 2);
  p.vx = f32((p.destX - p.x) / PROJECTILE_FRAMES);
  p.vy = f32((p.destY - p.y) / PROJECTILE_FRAMES);
  p.targetIdx = ti;
  p.fatal = a.typed === a.word.length;
  if (p.fatal) a.target = false;
}

export type Input = "up" | "down" | "enter" | "escape" | "space";

function menuConfirm(g: Game) {
  if (g.menuSelected === 0) { resetGame(g); g.phase = "playing"; }
  else if (g.menuSelected === 1) g.phase = "scores";
  else g.quit = true;
}

/** Index of the menu box under (x, y), or -1 (menu_hit_test). */
export function menuHit(x: number, y: number) {
  for (let i = 0; i < MENU_ITEMS.length; i++) {
    const by = MENU_BOX.firstY + i * MENU_BOX.gapY;
    if (x >= MENU_BOX.x && x < MENU_BOX.x + MENU_BOX.w && y >= by && y < by + MENU_BOX.h) return i;
  }
  return -1;
}

/** Mouse: hover selects, a click confirms (game_handle_mouse, menu state only). */
export function pointer(g: Game, x: number, y: number, click: boolean) {
  if (g.phase !== "menu") return;
  const h = menuHit(x, y);
  if (h < 0) return;
  g.menuSelected = h;
  if (click) menuConfirm(g);
}

/** Non-letter keys (make codes 0x48 0x50 0x1C 0x81 0x39). */
export function input(g: Game, k: Input) {
  if (g.phase === "menu") {
    if (k === "up") g.menuSelected = (g.menuSelected + MENU_ITEMS.length - 1) % MENU_ITEMS.length;
    else if (k === "down") g.menuSelected = (g.menuSelected + 1) % MENU_ITEMS.length;
    else if (k === "enter") menuConfirm(g);
    else if (k === "escape") g.quit = true;
  } else if (g.phase === "playing") {
    if (k === "escape") g.phase = "menu"; // no reset: PLAY resets
  } else if (g.phase === "scores") {
    if (k === "escape") g.phase = "menu";
  } else if (k === "space") {
    resetGame(g); g.phase = "playing";
  } else if (k === "escape") {
    resetGame(g); g.phase = "menu";
  }
}

export function press(g: Game, letter: string) {
  if (g.phase !== "playing" || !/^[A-Z]$/.test(letter)) return;
  g.pressed[letter.charCodeAt(0) - 65] = true;
  typeLetter(g, letter);
}
export function release(g: Game, letter: string) {
  if (g.phase !== "playing" || !/^[A-Z]$/.test(letter)) return; // the C ignores releases outside play
  g.pressed[letter.charCodeAt(0) - 65] = false;
}
