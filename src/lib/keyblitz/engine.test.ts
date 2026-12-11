import test from "node:test";
import assert from "node:assert/strict";
import {
  createGame, tick, press, release, input, pointer, menuHit, resetGame, mulberry32, generateTest,
  avgWpm, accuracyPct, AST_H, DANGER_Y, LIVES, MENU_ITEMS, type Game,
} from "./engine.ts";
import { WORD_POOL } from "./words.ts";

const mk = (seed = 1) => createGame(() => mulberry32(seed));
const play = (seed = 1) => { const g = mk(seed); input(g, "enter"); return g; };
const run = (g: Game, n: number) => { for (let i = 0; i < n; i++) tick(g); };
const typeWord = (g: Game, w: string) => { for (const c of w.toUpperCase()) { press(g, c); release(g, c); } };

test("word pool is the original's 1000 words", () => {
  assert.equal(WORD_POOL.length, 1000);
  assert.equal(WORD_POOL[0], "the");
  assert.equal(WORD_POOL[999], "universe");
});

test("a game's word list is 200 distinct pool words", () => {
  const w = generateTest(mulberry32(7));
  assert.equal(w.length, 200);
  assert.equal(new Set(w).size, 200);
  assert.ok(w.every((x) => WORD_POOL.includes(x)));
});

test("stats formulas: wpm and accuracy truncate, zero denominators give 0", () => {
  assert.equal(avgWpm(3, 0), 0);
  assert.equal(avgWpm(5, 30000), 10);
  assert.equal(avgWpm(1, 7000), 8); // 8.57 truncated
  assert.equal(accuracyPct(1, 0), 0);
  assert.equal(accuracyPct(2, 3), 66);
});

test("menu: arrows wrap, hit-test matches the boxes, EXIT and Esc quit", () => {
  const g = mk();
  input(g, "up"); assert.equal(g.menuSelected, MENU_ITEMS.length - 1);
  input(g, "down"); assert.equal(g.menuSelected, 0);
  assert.equal(menuHit(400, 375), 0);
  assert.equal(menuHit(400, 445), 1);
  assert.equal(menuHit(400, 402), -1); // gap between boxes
  assert.equal(menuHit(249, 375), -1);
  pointer(g, 400, 515, false); assert.equal(g.menuSelected, 2); // hover selects
  assert.equal(g.phase, "menu");
  pointer(g, 400, 515, true); assert.equal(g.quit, true);
  const h = mk(); input(h, "escape"); assert.equal(h.quit, true);
});

test("PLAY resets the state; SCORES and Esc round-trip", () => {
  const g = mk();
  input(g, "down"); input(g, "enter"); assert.equal(g.phase, "scores");
  input(g, "escape"); assert.equal(g.phase, "menu");
  input(g, "up"); input(g, "enter"); // selection stayed on SCORES, one up is PLAY
  assert.equal(g.phase, "playing"); assert.equal(g.lives, LIVES);
});

test("an asteroid spawns every 60 ticks, at y 0, speed 1, inside the margins", () => {
  const g = play();
  run(g, 59); assert.equal(g.asteroids.filter((a) => a.active).length, 0);
  run(g, 1);
  const [a] = g.asteroids.filter((s) => s.active);
  assert.equal(g.asteroids.filter((s) => s.active).length, 1);
  assert.equal(a.word, g.testWords[0]);
  assert.ok(a.x >= 30 && a.x <= 800 - 30 - 38);
  // the spawn tick also moves it once: y = 1 on tick 60
  assert.equal(a.y, 1);
  run(g, 60); assert.equal(g.asteroids.filter((s) => s.active).length, 2);
});

test("a missed asteroid costs a life when its bottom edge reaches y=420, three lives end the game", () => {
  const g = play();
  run(g, 60); // spawned, y = 1
  const a = g.asteroids.find((s) => s.active)!;
  run(g, DANGER_Y - AST_H - 1 - 2); // y = 380 - 1 ... stay just above
  assert.equal(g.lives, LIVES);
  assert.ok(a.active);
  run(g, 2);
  assert.equal(a.active, false);
  assert.equal(g.lives, LIVES - 1);
  // ticks = 60 + 379 + 2 = 441 (first loss); two more asteroids fall at ticks 120/180
  run(g, 1000);
  assert.equal(g.lives, 0);
  assert.equal(g.phase, "gameover");
});

test("typing a whole word: projectile lands in 8 ticks, explosion 15, then +10 and a word counted", () => {
  const g = play();
  run(g, 60);
  const a = g.asteroids.find((s) => s.active)!;
  const w = a.word;
  typeWord(g, w);
  assert.equal(a.typed, w.length);
  assert.equal(a.target, false); // lock released on the fatal letter
  assert.equal(g.correct, w.length);
  assert.equal(g.keystrokes, w.length);
  run(g, 9);
  assert.equal(a.exploding, true);
  assert.equal(g.score, 0);
  run(g, 15);
  assert.equal(a.active, false);
  assert.equal(g.score, 10);
  assert.equal(g.wordsTyped, 1);
  run(g, 1);
  assert.ok(g.wpm > 0);
  assert.equal(g.accuracy, 100);
});

test("a wrong key costs accuracy only, never a life", () => {
  const g = play();
  run(g, 60);
  const a = g.asteroids.find((s) => s.active)!;
  const wrong = [..."QWERTYUIOPASDFGHJKLZXCVBNM"].find((c) => c !== a.word[0].toUpperCase())!;
  press(g, wrong);
  assert.equal(g.keystrokes, 1); assert.equal(g.correct, 0);
  assert.equal(g.lives, LIVES);
  assert.equal(a.typed, 0);
  run(g, 1); assert.equal(g.accuracy, 0);
  // two letters of a word, then a wrong one: the lock holds and the progress stays
  a.word = "zebra"; a.typed = 0;
  press(g, "Z");
  assert.equal(a.target, true);
  press(g, wrong === a.word[1]?.toUpperCase() ? "Q" : wrong);
  assert.equal(a.typed, 1);
});

test("with several candidates the lowest asteroid (largest y) takes the lock", () => {
  const g = play();
  g.asteroids[0] = { ...g.asteroids[0], active: true, word: "apple", x: 100, y: 50, w: 38, h: 38, speed: 1 };
  g.asteroids[1] = { ...g.asteroids[1], active: true, word: "arrow", x: 300, y: 200, w: 38, h: 38, speed: 1 };
  g.asteroids[2] = { ...g.asteroids[2], active: true, word: "ant", x: 500, y: 200, w: 38, h: 38, speed: 1 };
  press(g, "A");
  assert.equal(g.asteroids[1].target, true); // tie at y=200 keeps the lower index
  assert.equal(g.asteroids[0].target, false);
  assert.equal(g.asteroids[2].target, false);
  press(g, "N"); // lock holds: 'n' is not arrow's second letter
  assert.equal(g.asteroids[1].typed, 1);
  assert.equal(g.asteroids[2].typed, 0);
});

test("a killed asteroid's slot fills again at the next spawn, and the word list advances", () => {
  const g = play();
  run(g, 60);
  const first = g.testWords[0];
  typeWord(g, g.asteroids[0].word);
  run(g, 24); assert.equal(g.asteroids[0].active, false);
  run(g, 60 - 24); // tick 120
  assert.equal(g.asteroids[0].word, g.testWords[1]);
  assert.notEqual(first, g.testWords[1]);
});

test("Esc while playing keeps the state; PLAY after it starts clean; keys outside play do nothing", () => {
  const g = play();
  run(g, 100);
  g.score = 30;
  input(g, "escape"); assert.equal(g.phase, "menu"); assert.equal(g.score, 30);
  press(g, "A"); assert.equal(g.keystrokes, 0);
  input(g, "enter"); assert.equal(g.score, 0); assert.equal(g.ticks, 0);
});

test("game over: Space restarts, Esc returns to the menu; the last stats survive", () => {
  const g = play();
  run(g, 60);
  typeWord(g, g.asteroids[0].word);
  run(g, 30);
  g.lives = 1; g.asteroids[1] = { ...g.asteroids[1], active: true, word: "zzz", x: 0, y: 400, w: 38, h: 38, speed: 1 };
  run(g, 1);
  assert.equal(g.phase, "gameover");
  const wpm = g.wpm, acc = g.accuracy;
  assert.ok(wpm > 0);
  input(g, "space"); assert.equal(g.phase, "playing"); assert.equal(g.score, 0);
  assert.equal(g.wpm, wpm); // not reset (the scores screen reads it)
  g.phase = "gameover";
  input(g, "escape"); assert.equal(g.phase, "menu"); assert.equal(g.accuracy, acc);
});

test("resetGame keeps the word sitting in each slot (the C code never clears it)", () => {
  const g = play();
  run(g, 60);
  const w = g.asteroids[0].word;
  resetGame(g);
  assert.equal(g.asteroids[0].word, w);
  assert.equal(g.wordIndex, 0);
});
