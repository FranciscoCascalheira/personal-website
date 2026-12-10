#!/usr/bin/env python3
"""The atlas's data. Cuts Copernicus GLO-30 relief, CAOP parish boundaries and
Natural Earth outlines down to the few kilobytes each station needs, and writes
them to public/atlas/ (relief, gzipped under the .bin name; next.config serves
them with Content-Encoding: gzip) and src/lib/atlas/geo.ts (vectors).

Sources (all open; attributions in the colophon):
  Copernicus DEM GLO-30  © DLR e.V. 2010-2014 and © Airbus 2017-2018, provided
                         under COPERNICUS by the European Union and ESA
  CAOP 2025              Direção-Geral do Território
  Natural Earth 10m      public domain

Inputs live in .data-src/ (git-ignored): the six GLO-30 tiles, caop/, ne/.
Relief file: 48-byte header, then cols*rows uint8, rows north to south.
  int32 cols, int32 rows, float64 west, south, east, north,
  float32 offset_m, float32 step_m        height = offset + value * step

Usage: python3 scripts/atlas-data.py      (needs gdal CLI + numpy)
"""

import gzip
import json
import os
import struct
import subprocess
import sys
import tempfile

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, ".data-src")
OUT = os.path.join(ROOT, "public", "atlas")

STATIONS = {
    # name: (west, south, east, north), (cols, rows), max gzip kB
    "porto": ((-8.700, 41.115, -8.540, 41.195), (256, 170), 45),
    "alges": ((-9.262, 38.688, -9.206, 38.716), (192, 122), 30),
    "luxembourg": ((5.700, 49.430, 6.550, 50.200), (184, 256), 45),
}


def run(*args):
    subprocess.run(args, check=True, stdout=subprocess.DEVNULL)


def relief(name, bbox, size, max_kb):
    tiles = [os.path.join(SRC, f) for f in sorted(os.listdir(SRC)) if f.endswith("_DEM.tif")]
    with tempfile.TemporaryDirectory() as tmp:
        vrt = os.path.join(tmp, "all.vrt")
        raw = os.path.join(tmp, "cut.bin")
        run("gdalbuildvrt", "-q", vrt, *tiles)
        w, s, e, n = bbox
        run("gdalwarp", "-q", "-te", str(w), str(s), str(e), str(n), "-ts", str(size[0]), str(size[1]),
            "-r", "average", "-ot", "Float32", "-of", "ENVI", "-overwrite", vrt, raw)
        h = np.fromfile(raw, dtype="<f4").reshape(size[1], size[0])
    h = np.where(np.isfinite(h), h, 0.0)
    h = np.maximum(h, 0.0)  # sea and the Douro sit at 0; GLO-30 has small negatives on water
    lo, hi = float(h.min()), float(h.max())
    step = max((hi - lo) / 255.0, 0.25)
    q = np.clip(np.round((h - lo) / step), 0, 255).astype(np.uint8)
    head = struct.pack("<ii4dff", size[0], size[1], w, s, e, n, lo, step)
    data = gzip.compress(head + q.tobytes(), 9)
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, f"{name}.bin"), "wb") as f:
        f.write(data)
    kb = len(data) / 1024
    print(f"{name}: {size[0]}x{size[1]}, {lo:.1f}-{hi:.1f} m, step {step:.2f} m, {kb:.1f} kB gzip")
    assert kb <= max_kb, f"{name} is {kb:.1f} kB, over its {max_kb} kB budget"
    return lo, hi


def ogr_geojson(src, layer, where, bbox=None, simplify=None, extra=()):
    with tempfile.TemporaryDirectory() as tmp:
        out = os.path.join(tmp, "out.geojson")
        args = ["ogr2ogr", "-q", "-f", "GeoJSON", "-t_srs", "EPSG:4326", "-lco", "COORDINATE_PRECISION=5"]
        if where:
            args += ["-where", where]
        if bbox:
            args += ["-spat", *map(str, bbox), "-spat_srs", "EPSG:4326"]
        if simplify:
            args += ["-simplify", str(simplify)]
        args += [*extra, out, src]
        if layer:
            args.append(layer)
        run(*args)
        with open(out) as f:
            return json.load(f)


def rings(geom):
    t, c = geom["type"], geom["coordinates"]
    if t == "Polygon":
        return [c[0]]
    if t == "MultiPolygon":
        return [p[0] for p in c]
    if t == "LineString":
        return [c]
    if t == "MultiLineString":
        return list(c)
    return []


def caop_layer(gpkg):
    out = subprocess.run(["ogrinfo", "-q", "-so", gpkg], capture_output=True, text=True, check=True).stdout
    names = [l.split(":", 1)[1].split("(")[0].strip() for l in out.splitlines() if ":" in l]
    for n in names:
        if "freguesia" in n.lower():
            return n
    sys.exit(f"no freguesias layer in {gpkg}: {names}")


def area_centroid(ring):
    a = cx = cy = 0.0
    for (x0, y0), (x1, y1) in zip(ring, ring[1:] + ring[:1]):
        k = x0 * y1 - x1 * y0
        a += k
        cx += (x0 + x1) * k
        cy += (y0 + y1) * k
    return cx / (3 * a), cy / (3 * a), abs(a) / 2


def plate_affine(parishes):
    import re
    src = open(os.path.join(ROOT, "src", "lib", "porto-plate.ts")).read()
    plate = re.findall(r'name: "([^"]+)",.*?cx: ([\d.]+), cy: ([\d.]+)', src, re.S)
    # one centroid per parish: the largest ring's
    best = {}
    for p in parishes:
        cx, cy, a = area_centroid([tuple(c) for c in p["ring"]])
        if p["name"] not in best or a > best[p["name"]][2]:
            best[p["name"]] = (cx, cy, a)
    rows, lon, lat = [], [], []
    for name, px, py in plate:
        key = name.split(",")[0].split(" e ")[0].strip()
        match = [v for k, v in best.items() if key.lower() in (k or "").lower()]
        assert len(match) == 1, f"no single CAOP match for {name}"
        rows.append([float(px), float(py), 1.0])
        lon.append(match[0][0])
        lat.append(match[0][1])
    A = np.array(rows)
    cl, *_ = np.linalg.lstsq(A, np.array(lon), rcond=None)
    ct, *_ = np.linalg.lstsq(A, np.array(lat), rcond=None)
    err = np.hypot((A @ cl - lon) * 111320 * np.cos(np.radians(41.15)), (A @ ct - lat) * 110540)
    return [*cl, *ct], float(err.max())


def feup_buildings():
    import re
    pbf = os.path.join(SRC, "portugal-latest.osm.pbf")
    with tempfile.TemporaryDirectory() as tmp:
        out = os.path.join(tmp, "feup.geojson")
        subprocess.run(["ogr2ogr", "-q", "-f", "GeoJSON", out, pbf, "multipolygons",
                        "-spat", "-8.5995", "41.1762", "-8.5930", "41.1797", "-where", "building IS NOT NULL"],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        fs = json.load(open(out))["features"]
    res = []
    for ft in fs:
        tags = ft["properties"].get("other_tags") or ""
        m = re.search(r'"building:levels"=>"(\d+)', tags)
        kind = ft["properties"].get("building")
        levels = int(m.group(1)) if m else (1 if kind in ("roof", "guardhouse") else 3)
        for r in rings(ft["geometry"]):
            res.append({"ring": [[round(x, 6), round(y, 6)] for x, y in r], "levels": levels})
    assert len(res) >= 40, f"only {len(res)} FEUP buildings"
    return res


def alges_venue():
    """The festival ground: OSM's own polygon for the Passeio Marítimo de Algés."""
    pbf = os.path.join(SRC, "portugal-latest.osm.pbf")
    with tempfile.TemporaryDirectory() as tmp:
        out = os.path.join(tmp, "venue.geojson")
        subprocess.run(["ogr2ogr", "-q", "-f", "GeoJSON", out, pbf, "multipolygons",
                        "-spat", "-9.25", "38.69", "-9.22", "38.71", "-where", "name = 'Passeio Marítimo de Algés'"],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        fs = json.load(open(out))["features"]
    assert len(fs) == 1, f"{len(fs)} polygons named Passeio Marítimo de Algés"
    return [[round(x, 6), round(y, 6)] for x, y in rings(fs[0]["geometry"])[0]]


def main():
    results = {k: relief(k, *v) for k, v in STATIONS.items()}
    porto_lo, porto_hi = results["porto"]
    assert 100 <= porto_hi <= 200, f"Porto's highest point {porto_hi:.0f} m is implausible"

    gpkg = next(os.path.join(dp, f) for dp, _, fs in os.walk(os.path.join(SRC, "caop")) for f in fs if f.endswith(".gpkg"))
    layer = caop_layer(gpkg)
    parishes = ogr_geojson(gpkg, layer, "municipio = 'Porto'", simplify=8)
    names_field = "freguesia"
    porto_parishes = []
    for ft in parishes["features"]:
        name = ft["properties"].get(names_field) if names_field else None
        for r in rings(ft["geometry"]):
            porto_parishes.append({"name": name, "ring": r})
    assert len(porto_parishes) >= 7, f"expected seven parishes, got {len(porto_parishes)}"

    affine, resid = plate_affine(porto_parishes)
    print(f"plate to lon/lat: worst parish centroid residual {resid:.0f} m")
    assert resid < 150, "the fig. 0 plate does not fit CAOP"

    ne = os.path.join(SRC, "ne")
    countries = os.path.join(ne, "ne_10m_admin_0_countries.shp")
    coast = os.path.join(ne, "ne_10m_coastline.shp")
    lux = ogr_geojson(countries, None, "ADM0_A3 = 'LUX'")
    lux_rings = [r for ft in lux["features"] for r in rings(ft["geometry"])]
    europe = ogr_geojson(coast, None, None, simplify=0.03, extra=("-clipsrc", "-10.5", "36.5", "8.5", "51.0"))
    coast_lines = [r for ft in europe["features"] for r in rings(ft["geometry"])]
    borders = ogr_geojson(countries, None, "ADM0_A3 IN ('PRT','ESP','FRA','LUX','BEL','DEU')", simplify=0.05, extra=("-clipsrc", "-10.5", "36.5", "8.5", "51.0"))
    border_rings = [r for ft in borders["features"] for r in rings(ft["geometry"])]

    feup = feup_buildings()
    venue = alges_venue()

    def fmt(rs):
        return json.dumps([[[round(x, 5), round(y, 5)] for x, y in r] for r in rs], separators=(",", ":"))

    with open(os.path.join(ROOT, "src", "lib", "atlas", "geo.ts"), "w") as f:
        f.write("// GENERATED by scripts/atlas-data.py. Do not edit by hand.\n")
        f.write("// CAOP 2025 (DGT) parish boundaries of Porto; Natural Earth 10m outlines (public domain).\n")
        f.write("// Coordinates are [longitude, latitude].\n\n")
        f.write("export type Ring = [number, number][];\n\n")
        f.write(f"export const portoParishes: {{ name: string | null; ring: Ring }}[] = {json.dumps([{'name': p['name'], 'ring': [[round(x,5),round(y,5)] for x,y in p['ring']]} for p in porto_parishes], separators=(',', ':'), ensure_ascii=False)};\n\n")
        f.write(f"export const luxembourg: Ring[] = {fmt(lux_rings)};\n\n")
        f.write(f"export const coast: Ring[] = {fmt(coast_lines)};\n\n")
        f.write(f"export const borders: Ring[] = {fmt(border_rings)};\n\n")
        f.write("/** FEUP's buildings, OpenStreetMap (ODbL): outline and floors (3 where OSM has none). */\n")
        f.write(f"export const feupBuildings: {{ ring: Ring; levels: number }}[] = {json.dumps(feup, separators=(',', ':'))};\n\n")
        f.write("/** The Passeio Marítimo de Algés, where NOS Alive is held: OpenStreetMap's polygon (ODbL). */\n")
        f.write(f"export const algesVenue: Ring = {json.dumps(venue, separators=(',', ':'))};\n\n")
        f.write("/** fig. 0 plate (x, y) to [lon, lat]: lon = a*x + b*y + c, lat = d*x + e*y + f.\n")
        f.write(f" *  Least squares on the seven parish area centroids; worst residual {resid:.0f} m. */\n")
        f.write(f"export const plateToLonLat = {json.dumps([round(v, 10) for v in affine])} as const;\n")
    size = os.path.getsize(os.path.join(ROOT, "src", "lib", "atlas", "geo.ts"))
    gz = len(gzip.compress(open(os.path.join(ROOT, "src", "lib", "atlas", "geo.ts"), "rb").read(), 9))
    print(f"geo.ts: {size/1024:.1f} kB, {gz/1024:.1f} kB gzip, {len(porto_parishes)} parish rings")
    assert gz / 1024 <= 40, "geo.ts over 40 kB gzip"


if __name__ == "__main__":
    main()
