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

if sys.argv[1:2] != ["--selftest"]:  # the selftest needs no arrays, so it runs without numpy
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
# the plate under the flights: the Peninsula to Benelux at about 4 km a cell
BASE = ((-10.0, 36.0, 8.5, 52.0), (370, 320), 60)


def run(*args):
    subprocess.run(args, check=True, stdout=subprocess.DEVNULL)


def relief(name, bbox, size, max_kb, tiles_dir=SRC):
    tiles = [os.path.join(tiles_dir, f) for f in sorted(os.listdir(tiles_dir)) if f.endswith("_DEM.tif")]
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



# ───────────────────────── Layers: what makes a place legible ─────────────────────────
# Water, buildings with their real heights, bridges, main streets, landmarks and
# rail, per station, from OpenStreetMap (ODbL) extracts by Geofabrik. Overpass is
# banned on these machines; every query here reads a local extract.
#
# File format (<station>-layers.bin, gzipped like the relief):
#   uint32 n, then n bytes of UTF-8 JSON (the header), padded to 4 bytes, then the
#   body. Header: {v, origin: [lon, lat], q, bbox, layers: [...]}. Each layer is
#   {kind, rings, verts, ringOff, coordOff, attrOff?, attr?, ...}: `rings` ring
#   lengths as uint16 at ringOff, then 2*verts int16 at coordOff (x, y in units of
#   q metres east/north of origin, each ring's first vertex absolute, the rest as
#   deltas, which is what lets gzip shrink them), then an optional per-ring uint16
#   attribute at attrOff (buildings: height in decimetres; water: 1 for a hole that
#   belongs to the outer ring before it).

LAYER_STATIONS = {
    # name: osm source, centre (lon, lat), radius m for buildings, radius m for streets, bbox
    "porto": {"gpkg": "porto", "centre": (-8.6105, 41.1462), "bld_r": 1000, "road_r": 3800,
              "bbox": (-8.700, 41.115, -8.540, 41.195), "relief": "porto"},
    "feup": {"gpkg": "porto", "centre": (-8.5963, 41.1779), "bld_r": 1200, "road_r": 2200,
             "bbox": (-8.640, 41.155, -8.555, 41.195), "relief": "porto"},
    "alges": {"gpkg": "alges", "centre": (-9.2310, 38.6985), "bld_r": 1600, "road_r": 2800,
              "bbox": (-9.262, 38.688, -9.206, 38.716), "relief": "alges"},
}
LAYER_MAX_KB = 150
DEFAULT_FLOORS, FLOOR_M = 3, 3.5
# The tower of the Paços do Concelho is not in OpenStreetMap as a part. It stands
# at the centre of the façade over the Avenida dos Aliados and is 70 m high
# (pt.wikipedia, "Paços do Concelho do Porto"); its 11 m square footprint is read
# off the OSM outline's façade, so it is placed, not surveyed.
CAMARA_TOWER = {"centre": (-8.61066, 41.14988), "side_m": 11.0, "height_m": 70.0}


def _osm():
    from osgeo import ogr, osr
    ogr.UseExceptions()
    return ogr, osr


def _metres(origin):
    lon0, lat0 = origin
    kx = 111320.0 * np.cos(np.radians(lat0))
    ky = 110540.0
    return (lambda lon, lat: ((lon - lon0) * kx, (lat - lat0) * ky)), kx, ky


def _tag(tags, key):
    import re
    m = re.search(r'"' + re.escape(key) + r'"=>"([^"]*)"', tags or "")
    return m.group(1) if m else None


def _num(v):
    import re
    if not v:
        return None
    m = re.match(r"\s*([\d.]+)", v.replace(",", "."))
    try:
        return float(m.group(1)) if m else None
    except ValueError:
        return None


def _polys(geom):
    """Every polygon of a geometry as [outer, *holes] lists of (lon, lat)."""
    t = geom.GetGeometryName()
    if t == "POLYGON":
        return [[geom.GetGeometryRef(i).GetPoints() for i in range(geom.GetGeometryCount())]]
    if t in ("MULTIPOLYGON", "GEOMETRYCOLLECTION"):
        out = []
        for i in range(geom.GetGeometryCount()):
            out += _polys(geom.GetGeometryRef(i))
        return out
    return []


def _lines(geom):
    t = geom.GetGeometryName()
    if t == "LINESTRING":
        return [geom.GetPoints()] if geom.GetPointCount() >= 2 else []
    if t in ("MULTILINESTRING", "GEOMETRYCOLLECTION"):
        out = []
        for i in range(geom.GetGeometryCount()):
            out += _lines(geom.GetGeometryRef(i))
        return out
    return []


def _relief_sampler(name):
    raw = gzip.decompress(open(os.path.join(OUT, f"{name}.bin"), "rb").read())
    cols, rows, w, s, e, n, off, step = struct.unpack("<ii4dff", raw[:48])
    h = np.frombuffer(raw, dtype=np.uint8, offset=48, count=cols * rows).reshape(rows, cols) * step + off

    def at(lon, lat):
        i = int((lon - w) / (e - w) * cols)
        j = int((n - lat) / (n - s) * rows)
        if 0 <= i < cols and 0 <= j < rows:
            return float(h[j, i])
        return None
    return at


def sea_polygons(ds, bbox, relief):
    """The sea inside bbox: the box cut along OSM's coastline, keeping the faces
    whose ground the relief puts at sea level (GLO-30 reads water as 0 m)."""
    ogr, _ = _osm()
    w, s, e, n = bbox
    box = ogr.CreateGeometryFromWkt(f"POLYGON(({w} {s},{e} {s},{e} {n},{w} {n},{w} {s}))")
    lay = ds.GetLayerByName("lines")
    lay.SetAttributeFilter("other_tags LIKE '%\"natural\"=>\"coastline\"%'")
    lines = ogr.Geometry(ogr.wkbMultiLineString)
    for f in lay:
        g = f.GetGeometryRef().Intersection(box)
        for pts in _lines(g):
            ls = ogr.Geometry(ogr.wkbLineString)
            for x, y, *_ in pts:
                ls.AddPoint_2D(x, y)
            lines.AddGeometry(ls)
    lay.SetAttributeFilter(None)
    if lines.GetGeometryCount() == 0:
        return []
    noded = lines.Union(box.GetBoundary())
    faces = noded.Polygonize()
    sea = []
    for i in range(faces.GetGeometryCount()):
        face = faces.GetGeometryRef(i)
        fw, fe, fs, fn = face.GetEnvelope()
        vals = []
        for gx in np.linspace(fw, fe, 14):
            for gy in np.linspace(fs, fn, 14):
                p = ogr.CreateGeometryFromWkt(f"POINT({gx} {gy})")
                if face.Contains(p):
                    v = relief(gx, gy)
                    if v is not None:
                        vals.append(v)
        if vals and np.median(vals) <= 0.5:
            sea.append(face.Clone())
    return sea


def station_layers(name, cfg):
    ogr, _ = _osm()
    ds = ogr.Open(os.path.join(SRC, "osm", cfg["gpkg"] + ".gpkg"))
    w, s, e, n = cfg["bbox"]
    box = ogr.CreateGeometryFromWkt(f"POLYGON(({w} {s},{e} {s},{e} {n},{w} {n},{w} {s}))")
    to_m, kx, ky = _metres(cfg["centre"])
    relief = _relief_sampler(cfg["relief"])
    clon, clat = cfg["centre"]

    def within(lon, lat, r):
        # inside the radius and on the relief, or it would hang off the ground
        x, y = to_m(lon, lat)
        return x * x + y * y <= r * r and w <= lon <= e and s <= lat <= n

    # water: the sea, then rivers, lakes and the river's own polygon
    water_polys = []
    for face in sea_polygons(ds, cfg["bbox"], relief):
        water_polys += _polys(face.SimplifyPreserveTopology(4 / kx))
    mp = ds.GetLayerByName("multipolygons")
    mp.SetAttributeFilter("natural = 'water' OR other_tags LIKE '%\"water\"=>\"river\"%' OR other_tags LIKE '%riverbank%'")
    mp.SetSpatialFilter(box)
    for f in mp:
        g = f.GetGeometryRef()
        if g is None:
            continue
        g = g.Intersection(box)
        if g.GetArea() * kx * ky < 400:  # ponds smaller than 20 x 20 m do not read
            continue
        water_polys += _polys(g.SimplifyPreserveTopology(3 / kx))
    mp.SetAttributeFilter(None)
    river = ogr.Geometry(ogr.wkbMultiPolygon)
    for poly in water_polys:
        pg = ogr.Geometry(ogr.wkbPolygon)
        for ring in poly:
            lr = ogr.Geometry(ogr.wkbLinearRing)
            for x, y, *_ in ring:
                lr.AddPoint_2D(x, y)
            pg.AddGeometry(lr)
        river.AddGeometry(pg)

    # buildings: real height where OSM has it, else floors, else the default
    blds, defaulted, landmark_ids = [], 0, []
    mp.SetAttributeFilter("building IS NOT NULL")
    r = cfg["bld_r"]
    mp.SetSpatialFilterRect(clon - r / kx, clat - r / ky, clon + r / kx, clat + r / ky)
    for f in mp:
        g = f.GetGeometryRef()
        if g is None:
            continue
        c = g.Centroid()
        if not within(c.GetX(), c.GetY(), r):
            continue
        tags = f.GetField("other_tags")
        hgt = _num(_tag(tags, "height"))
        lv = _num(_tag(tags, "building:levels"))
        if hgt is None and lv is not None:
            hgt = lv * FLOOR_M + 1.0
        if hgt is None:
            kind = f.GetField("building")
            hgt = (1 if kind in ("roof", "garage", "garages", "shed", "kiosk") else DEFAULT_FLOORS) * FLOOR_M
            defaulted += 1
        is_camara = f.GetField("osm_id") == "3012085"
        for poly in _polys(g.SimplifyPreserveTopology(1.2 / kx)):
            if len(poly[0]) < 4:
                continue
            blds.append((poly[0], hgt, 1 if is_camara else 0))
    mp.SetSpatialFilter(None)
    mp.SetAttributeFilter(None)
    if name == "porto":
        lon0, lat0 = CAMARA_TOWER["centre"]
        hx = CAMARA_TOWER["side_m"] / 2 / kx
        hy = CAMARA_TOWER["side_m"] / 2 / ky
        blds.append(([(lon0 - hx, lat0 - hy), (lon0 + hx, lat0 - hy), (lon0 + hx, lat0 + hy), (lon0 - hx, lat0 + hy), (lon0 - hx, lat0 - hy)], CAMARA_TOWER["height_m"], 1))
        assert any(b[2] for b in blds[:-1]), "the Câmara's outline (OSM relation 3012085) is missing"

    # streets: the network that makes a city read as a city, by rank
    ranks = {"motorway": 3, "trunk": 3, "primary": 3, "secondary": 2, "tertiary": 2, "residential": 1, "living_street": 1, "unclassified": 1, "pedestrian": 1}
    roads = {1: [], 2: [], 3: []}
    bridges, rail = [], {"rail": [], "light_rail": [], "tram": [], "funicular": []}
    ln = ds.GetLayerByName("lines")
    rr = cfg["road_r"]
    ln.SetSpatialFilterRect(clon - rr / kx, clat - rr / ky, clon + rr / kx, clat + rr / ky)
    for f in ln:
        g = f.GetGeometryRef()
        if g is None:
            continue
        hw = f.GetField("highway")
        rw = f.GetField("railway")
        tags = f.GetField("other_tags") or ""
        if hw not in ranks and rw not in rail:
            continue
        g2 = g.SimplifyPreserveTopology(2 / kx)
        pts_all = _lines(g2)
        keep = [[p[:2] for p in pts if within(p[0], p[1], rr)] for pts in pts_all]
        keep = [k for k in keep if len(k) >= 2]
        if '"bridge"=>' in tags and g.Intersects(river):
            bridges += keep
        if rw in rail:
            rail[rw] += keep
        elif hw in ranks:
            # side streets only near the centre; the main ones carry the outskirts
            if ranks[hw] == 1:
                keep = [[p for p in k if within(p[0], p[1], cfg["bld_r"] * 1.5)] for k in keep]
                keep = [k for k in keep if len(k) >= 2]
            roads[ranks[hw]] += keep
    ln.SetSpatialFilter(None)

    # the festival ground (Algés) and FEUP's own buildings stay in geo.ts
    return {
        "water": [(ring, 1 if k else 0) for poly in water_polys for k, ring in enumerate(poly) if len(ring) >= 4],
        "building": [(b[0], int(round(b[1] * 10))) for b in blds],
        "landmark": [(b[0], int(round(b[1] * 10))) for b in blds if b[2]],
        "bridge": [(l, 0) for l in bridges],
        "road3": [(l, 0) for l in roads[3]],
        "road2": [(l, 0) for l in roads[2]],
        "road1": [(l, 0) for l in roads[1]],
        "rail": [(l, 0) for l in rail["rail"]],
        "light_rail": [(l, 0) for l in rail["light_rail"] + rail["funicular"]],
        "tram": [(l, 0) for l in rail["tram"]],
    }, {"defaulted": defaulted, "buildings": len(blds)}, to_m


def write_layers(name, cfg, layers, to_m, q=1.0):
    head = {"v": 1, "origin": list(cfg["centre"]), "q": q, "bbox": list(cfg["bbox"]), "layers": []}
    body = bytearray()

    def pad():
        while len(body) % 4:
            body.append(0)

    for kind, rings in layers.items():
        if not rings:
            continue
        lens, coords, attr = [], [], []
        for ring, a in rings:
            pts = [to_m(x, y) for x, y in ring]
            qs = [(int(round(x / q)), int(round(y / q))) for x, y in pts]
            # drop repeats the quantisation made
            ded = [qs[0]] + [p for i, p in enumerate(qs[1:], 1) if p != qs[i - 1]]
            if len(ded) < 2 or len(ded) > 65535:
                continue
            lens.append(len(ded))
            px, py = ded[0]
            coords += [px, py]
            for x, y in ded[1:]:
                coords += [x - px, y - py]
                px, py = x, y
            attr.append(a)
        arr = np.array(coords, dtype=np.int64)
        assert arr.min() >= -32768 and arr.max() <= 32767, f"{name}/{kind} overflows int16 at q={q}"
        L = {"kind": kind, "rings": len(lens), "verts": len(coords) // 2}
        pad(); L["ringOff"] = len(body); body += np.array(lens, dtype="<u2").tobytes()
        pad(); L["coordOff"] = len(body); body += arr.astype("<i2").tobytes()
        if any(attr):
            pad(); L["attrOff"] = len(body); body += np.array(attr, dtype="<u2").tobytes()
        head["layers"].append(L)
    hj = json.dumps(head, separators=(",", ":")).encode()
    hj += b" " * ((4 - (4 + len(hj)) % 4) % 4)
    raw = struct.pack("<I", len(hj)) + hj + bytes(body)
    data = gzip.compress(raw, 9)
    with open(os.path.join(OUT, f"{name}-layers.bin"), "wb") as f:
        f.write(data)
    kb = len(data) / 1024
    per = ", ".join(f"{L['kind']} {L['rings']}/{L['verts']}" for L in head["layers"])
    print(f"{name}-layers: {kb:.1f} kB gzip ({len(raw)/1024:.0f} raw) · {per}")
    assert kb <= LAYER_MAX_KB, f"{name}-layers is {kb:.1f} kB, over {LAYER_MAX_KB}"


def rail_kind(railway, other_tags):
    """Which atlas kind a Luxembourg OSM line belongs to, or None.
    Heavy rail in service is ink, the tram is amber; sidings, yards,
    disused and construction lines stay off the plate."""
    tags = other_tags or ""
    if any(f'"service"=>"{s}"' in tags for s in ("yard", "siding", "spur", "crossover")):
        return None
    if railway == "rail":
        return "rail"
    if railway in ("tram", "light_rail"):
        return "tram"
    return None


def selftest():
    assert rail_kind("rail", None) == "rail"
    assert rail_kind("rail", '"service"=>"yard"') is None
    assert rail_kind("tram", '"electrified"=>"contact_line"') == "tram"
    assert rail_kind("light_rail", "") == "tram"
    assert rail_kind("disused", "") is None
    assert rail_kind("construction", '"construction"=>"tram"') is None
    assert rail_kind(None, "") is None
    print("selftest ok")


LUX_RAIL = {"centre": (6.13, 49.81), "bbox": (5.70, 49.43, 6.55, 50.20)}


def luxembourg_rail_layers():
    ogr, _ = _osm()
    ds = ogr.Open(os.path.join(SRC, "osm", "luxembourg-rail.gpkg"))
    ln = ds.GetLayerByName("lines")
    to_m, kx, _ = _metres(LUX_RAIL["centre"])
    out = {"rail": [], "tram": []}
    for f in ln:
        kind = rail_kind(f.GetField("railway"), f.GetField("other_tags"))
        g = f.GetGeometryRef()
        if kind is None or g is None:
            continue
        for pts in _lines(g.SimplifyPreserveTopology(8 / kx)):
            if len(pts) >= 2:
                out[kind].append(([p[:2] for p in pts], 0))
    return out, to_m


def layers_main(only=None):
    for name, cfg in LAYER_STATIONS.items():
        if only and name not in only:
            continue
        layers, stats, to_m = station_layers(name, cfg)
        print(f"{name}: {stats['buildings']} buildings, {stats['defaulted']} at the default {DEFAULT_FLOORS} floors")
        write_layers(name, cfg, layers, to_m)
    if not only or "luxembourg" in only:
        layers, to_m = luxembourg_rail_layers()
        write_layers("luxembourg", LUX_RAIL, layers, to_m, q=4.0)

def main():
    results = {k: relief(k, *v) for k, v in STATIONS.items()}
    relief("base", *BASE, tiles_dir=os.path.join(SRC, "glo90"))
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
    if len(sys.argv) > 1 and sys.argv[1] == "--selftest":
        selftest()
        sys.exit(0)
    if len(sys.argv) > 1 and sys.argv[1] == "--layers":
        layers_main(sys.argv[2:])
    else:
        main()
