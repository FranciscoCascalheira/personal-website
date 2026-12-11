#!/usr/bin/env python3
"""Convert the KeyBlitz XPM sprites (from the original C project) to PNG.

Run once; the PNGs and sprites.json are committed. Usage:
    python3 scripts/keyblitz-sprites.py [path/to/keyblitz/src/xpms]
Only the sprites the C code actually loads are converted (menu_bg, gameover_bg
and speedtype-background are never used by the game). The menu logo is left out on
purpose: it carries another product's name, so the port draws the title in the
game's own bitmap font instead.
"""
import json, re, sys
from pathlib import Path
from PIL import Image

SRC = Path(sys.argv[1] if len(sys.argv) > 1 else Path.home() / "pessoal/site/fontes/keyblitz/src/xpms")
OUT = Path(__file__).resolve().parent.parent / "public/keyblitz"
FILES = ["asteroid", "cursor", "heart", "font", "explosion"]

def parse(text):
    """Yield (array_name, width, height, rgba bytes) for every xpm array in text."""
    for m in re.finditer(r"xpm_row_t const (\w+)\[\]\s*=\s*\{(.*?)\};", text, re.S):
        rows = re.findall(r'"((?:[^"\\]|\\.)*)"', m.group(2))
        w, h, n, cpp = map(int, rows[0].split())
        pal = {}
        for r in rows[1 : 1 + n]:
            key, spec = r[:cpp], r[cpp:].split()
            col = spec[spec.index("c") + 1]
            pal[key] = (0, 0, 0, 0) if col.lower() == "none" else (*bytes.fromhex(col.lstrip("#")), 255)
        px = []
        for r in rows[1 + n : 1 + n + h]:
            assert len(r) == w * cpp, (m.group(1), len(r), w)
            px += [pal[r[i : i + cpp]] for i in range(0, len(r), cpp)]
        assert len(px) == w * h
        yield m.group(1), w, h, px

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = {}
    for f in FILES:
        for name, w, h, px in parse((SRC / f"{f}.h").read_text()):
            img = Image.new("RGBA", (w, h))
            img.putdata(px)
            key = name.removesuffix("_xpm")
            img.save(OUT / f"{key}.png", optimize=True)
            manifest[key] = {"w": w, "h": h}
    (OUT / "sprites.json").write_text(json.dumps(manifest, indent=1, sort_keys=True) + "\n")
    print(json.dumps(manifest))

main()
