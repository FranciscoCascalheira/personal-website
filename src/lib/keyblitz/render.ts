// Drawing for the KeyBlitz port. Everything is drawn at the original 800x600
// with the original pixels and colours (state.c game_draw, menu.c menu_draw,
// text.c). The page chrome around the canvas follows the site's tokens; the
// inside of the canvas is the game's own.
import {
  KEYBOARD, MENU_BOX, MENU_ITEMS, SCREEN_H, SCREEN_W, DANGER_Y, mulberry32, type Game,
} from "./engine";

export interface Sprites {
  asteroid: HTMLCanvasElement; // already 38x38 by the C's nearest-neighbour rule
  laser: HTMLCanvasElement; // explosion_0 at 3/2
  explosions: HTMLCanvasElement[]; // explosion_1..3 at 3/2
  heart: HTMLImageElement;
  cursor: HTMLImageElement;
  logo: HTMLImageElement;
  logoShadow: HTMLCanvasElement;
  glyphs: Uint8Array[]; // 36 masks of 5x5 (A-Z, 0-9)
}

const NAMES = ["asteroid", "cursor", "heart", "font", "explosion_0", "explosion_1", "explosion_2", "explosion_3", "logo"] as const;

const load = (src: string) =>
  new Promise<HTMLImageElement>((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => no(new Error(`could not load ${src}`));
    i.src = src;
  });

const pixels = (img: CanvasImageSource, w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.drawImage(img, 0, 0);
  return { c, x, d: x.getImageData(0, 0, w, h) };
};

/** draw_sprite_scaled: src = (x * sw) / dw, no smoothing. */
function scaleNearest(img: HTMLImageElement, dw: number, dh: number) {
  const { d: src } = pixels(img, img.width, img.height);
  const out = document.createElement("canvas");
  out.width = dw; out.height = dh;
  const ox = out.getContext("2d")!;
  const dst = ox.createImageData(dw, dh);
  for (let y = 0; y < dh; y++)
    for (let x = 0; x < dw; x++) {
      const s = (Math.floor((y * img.height) / dh) * img.width + Math.floor((x * img.width) / dw)) * 4;
      dst.data.set(src.data.subarray(s, s + 4), (y * dw + x) * 4);
    }
  ox.putImageData(dst, 0, 0);
  return out;
}

export async function loadSprites(base: string): Promise<Sprites> {
  const im = Object.fromEntries(
    await Promise.all(NAMES.map(async (n) => [n, await load(`${base}/${n}.png`)] as const)),
  ) as Record<(typeof NAMES)[number], HTMLImageElement>;

  const sheet = pixels(im.font, im.font.width, im.font.height).d;
  const glyphs = Array.from({ length: 36 }, (_, g) => {
    const m = new Uint8Array(25);
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) m[y * 5 + x] = sheet.data[(y * 216 + g * 6 + x) * 4 + 3] ? 1 : 0;
    return m;
  });

  const lp = pixels(im.logo, im.logo.width, im.logo.height);
  const sh = lp.x.createImageData(im.logo.width, im.logo.height);
  for (let i = 0; i < lp.d.data.length; i += 4)
    if (lp.d.data[i + 3]) sh.data.set([0x11, 0x11, 0x11, 255], i);
  const logoShadow = document.createElement("canvas");
  logoShadow.width = im.logo.width; logoShadow.height = im.logo.height;
  logoShadow.getContext("2d")!.putImageData(sh, 0, 0);

  return {
    asteroid: scaleNearest(im.asteroid, 38, 38),
    laser: scaleNearest(im.explosion_0, 72, 72),
    explosions: [1, 2, 3].map((n) => scaleNearest(im[`explosion_${n}` as "explosion_1"], 72, 72)),
    heart: im.heart, cursor: im.cursor, logo: im.logo, logoShadow, glyphs,
  };
}

const css = (c: number) => `#${c.toString(16).padStart(6, "0")}`;
const glyphIndex = (ch: string) => {
  const c = ch.toUpperCase();
  if (c >= "A" && c <= "Z") return c.charCodeAt(0) - 65;
  if (c >= "0" && c <= "9") return 26 + c.charCodeAt(0) - 48;
  return -1;
};

/** draw_text_custom / draw_text_asteroids: glyph by glyph, `scale` px per font pixel, advance 6*scale. */
export function text(
  cx: CanvasRenderingContext2D, s: Sprites, x: number, y: number, str: string, scale: number,
  color: number, typed = 0,
) {
  let px = x;
  for (let i = 0; i < str.length; i++) {
    const g = glyphIndex(str[i]);
    if (g >= 0) {
      cx.fillStyle = i < typed ? "#00ff00" : css(color);
      const m = s.glyphs[g];
      for (let gy = 0; gy < 5; gy++)
        for (let gx = 0; gx < 5; gx++) if (m[gy * 5 + gx]) cx.fillRect(px + gx * scale, y + gy * scale, scale, scale);
    }
    px += 6 * scale;
  }
}
const textW = (str: string, scale: number) => str.length * 6 * scale;

// The stars come from srand(12345) in the C; here a PRNG with the same shape.
const stars = (() => {
  const r = mulberry32(12345);
  return Array.from({ length: 150 }, () => {
    const x = Math.floor(r() * 800), y = Math.floor(r() * 600), b = Math.floor(r() * 3);
    return { x, y, c: b === 0 ? 0x555555 : b === 1 ? 0xaaaaaa : 0xffffff };
  });
})();

export interface Extra { // what the C screens don't have: the stored best and the clock
  best: number;
  when: string; // "DD MM YY HH MM", the RTC format of the original
}

export function draw(
  cx: CanvasRenderingContext2D, s: Sprites, g: Game, extra: Extra, pointer: { x: number; y: number } | null,
  paused: boolean,
) {
  cx.fillStyle = "#000";
  cx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  for (const st of stars) { cx.fillStyle = css(st.c); cx.fillRect(st.x, st.y, 1, 1); }
  const T = (x: number, y: number, t: string, sc: number, c: number) => text(cx, s, x, y, t, sc, c);

  if (g.phase === "menu") {
    const lx = (800 - s.logo.width) >> 1;
    cx.drawImage(s.logoShadow, lx + 4, 30 + 4);
    cx.drawImage(s.logo, lx, 30);
    MENU_ITEMS.forEach((label, i) => {
      const by = MENU_BOX.firstY + i * MENU_BOX.gapY;
      cx.fillStyle = i === g.menuSelected ? "#e0a030" : "#283448";
      cx.fillRect(MENU_BOX.x, by, MENU_BOX.w, MENU_BOX.h);
      // colour 0 in the C means "the glyph's own colour", which is white in the font
      T(MENU_BOX.x + ((MENU_BOX.w - label.length * 18) >> 1), by + ((MENU_BOX.h - 15) >> 1), label, 3, 0xffffff);
    });
  } else if (g.phase === "playing") {
    for (let i = 0; i < g.lives; i++) cx.drawImage(s.heart, 760 - i * 30, 20);
    for (const p of g.projectiles) if (p.active) cx.drawImage(s.laser, Math.trunc(p.x) - 36, Math.trunc(p.y) - 36);
    for (const a of g.asteroids) {
      if (!a.active) continue;
      if (a.exploding) {
        const f = Math.min(Math.floor(a.explosionFrame / 5), 2);
        cx.drawImage(s.explosions[f], Math.trunc(a.x) + (a.w >> 1) - 36, Math.trunc(a.y) + (a.h >> 1) - 36);
      } else cx.drawImage(s.asteroid, Math.trunc(a.x), Math.trunc(a.y));
    }
    for (const a of g.asteroids)
      if (a.active && !a.exploding) {
        const tx = Math.trunc(a.x) - (textW(a.word, 3) >> 1) + (a.w >> 1);
        text(cx, s, tx, Math.trunc(a.y) - 20, a.word, 3, 0xffffff, a.typed);
      }
    const R = (x: number, y: number, w: number, h: number, c: number) => { cx.fillStyle = css(c); cx.fillRect(x, y, w, h); };
    R(200, DANGER_Y, 400, 4, 0x88ccff); R(150, 424, 500, 8, 0x55aaff); R(50, 432, 700, 12, 0x3388dd);
    R(0, 444, 800, 156, 0x1166bb);
    R(120, 460, 180, 50, 0x22aa44); R(160, 490, 220, 70, 0x22aa44); R(550, 450, 160, 40, 0x22aa44);
    R(480, 470, 260, 60, 0x22aa44); R(500, 510, 200, 80, 0x22aa44);
    R(80, 475, 120, 10, 0xaaddff); R(600, 500, 150, 15, 0xaaddff); R(350, 540, 180, 12, 0xaaddff);
    T(20, 20, `SCORE: ${g.score}`, 3, 0xffffff);
    T(20, 45, `WPM: ${g.wpm}`, 3, 0xffffff);
    KEYBOARD.forEach((k, i) => {
      R(k.x, k.y, k.w, k.h, g.pressed[i] ? 0x444444 : 0x111111);
      R(k.x, k.y, k.w, 3, 0x666666); R(k.x, k.y + k.h - 3, k.w, 3, 0x666666);
      R(k.x, k.y, 3, k.h, 0x666666); R(k.x + k.w - 3, k.y, 3, k.h, 0x666666);
      T(k.x + 10, k.y + 10, k.letter, 3, 0xffffff);
    });
  } else if (g.phase === "gameover") {
    T(265, 200, "GAME OVER", 5, 0xff0000);
    const sc = `SCORE ${g.score}`;
    T(400 - (textW(sc, 4) >> 1), 280, sc, 4, 0xffd700);
    T(202, 350, "PRESS SPACE TO RESTART", 3, 0xffffff);
    T(238, 400, "PRESS ESC FOR MENU", 3, 0x888888);
  } else {
    T(330, 150, "SCORES", 4, 0xffffff);
    T(265, 200, "LAST GAME STATS", 3, 0xffffff);
    const w = `WPM ${g.wpm}`, a = `ACCURACY ${g.accuracy} PCT`;
    T(400 - (textW(w, 4) >> 1), 270, w, 4, 0xffd700);
    T(400 - (textW(a, 4) >> 1), 330, a, 4, 0xffd700);
    // Not in the C (it read the RTC for the date but never drew it): the best score and the date.
    const b = `BEST SCORE ${extra.best}`;
    T(400 - (textW(b, 3) >> 1), 400, b, 3, 0xffd700);
    if (extra.when) { const w2 = `PLAYED ${extra.when}`; T(400 - (textW(w2, 3) >> 1), 440, w2, 3, 0x888888); }
    T(238, 520, "PRESS ESC TO GO BACK", 3, 0x888888);
  }

  if (paused) {
    cx.fillStyle = "rgba(0,0,0,.6)"; cx.fillRect(0, 0, SCREEN_W, SCREEN_H);
    const m = "CLICK OR TAB TO RESUME";
    T(400 - (textW(m, 3) >> 1), 285, m, 3, 0xe0a030);
  }
  if (pointer) cx.drawImage(s.cursor, pointer.x, pointer.y);
}
