"""Draws the two relief maps of the weather course: src/labs/wx/img/{cr,region}.webp. Run by hand; the build does not use it.

  python3 scripts/build-weather-maps.py <folder for the downloads>

Heights: https://registry.opendata.aws/terrain-tiles/ (here NASA SRTM and NOAA ETOPO1, public domain). Coasts and borders:
Natural Earth, public domain. Needs Pillow, NumPy and network access. The limits must match src/labs/wx/lib/map.js.
"""
import io, json, math, os, sys, urllib.request
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../src/labs/wx/img'); TMP = sys.argv[1]
MAPS = {  # west, east, south, north, zoom of the tiles, width in pixels, vertical exaggeration
    'cr': (-86.3, -82.3, 7.9, 11.4, 9, 1280, 5.0),
    'region': (-104.0, -58.0, 3.0, 33.0, 6, 1100, 26.0),
}

def get(url, name):
    path = os.path.join(TMP, name)
    if not os.path.exists(path):
        with urllib.request.urlopen(url) as r, open(path, 'wb') as f: f.write(r.read())
    return path

def merc(lat): return (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2

def ramp(v, stops):
    xs = [s[0] for s in stops]
    return np.stack([np.interp(v, xs, [s[1][c] for s in stops]) for c in range(3)], -1)

LAND = [(0, (92, 122, 78)), (150, (104, 132, 84)), (600, (122, 140, 90)), (1200, (142, 143, 98)), (2000, (150, 134, 104)), (3000, (164, 150, 130)), (4500, (205, 200, 192))]
SEA = [(-6000, (13, 38, 58)), (-3000, (18, 50, 74)), (-1000, (26, 68, 94)), (-200, (38, 90, 116)), (0, (58, 116, 138))]

for name, (w, e, s, n, z, width, boost) in MAPS.items():
    world = 256 * 2 ** z; x0, x1 = (w + 180) / 360 * world, (e + 180) / 360 * world; y0, y1 = merc(n) * world, merc(s) * world
    tx, ty = range(int(x0) >> 8, (int(x1) >> 8) + 1), range(int(y0) >> 8, (int(y1) >> 8) + 1)
    h = np.zeros((len(ty) * 256, len(tx) * 256), np.float32)
    for j, b in enumerate(ty):
        for i, a in enumerate(tx):
            p = get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{a}/{b}.png', f'{z}-{a}-{b}.png')
            t = np.asarray(Image.open(p).convert('RGB'), np.float32); h[j * 256:j * 256 + 256, i * 256:i * 256 + 256] = t[..., 0] * 256 + t[..., 1] + t[..., 2] / 256 - 32768
    ox, oy = tx[0] * 256, ty[0] * 256; height = round(width * (y1 - y0) / (x1 - x0))
    h = np.asarray(Image.fromarray(h).resize((width, height), Image.LANCZOS, box=(x0 - ox, y0 - oy, x1 - ox, y1 - oy)))
    with open(get('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson', 'ne_10m_admin_0_countries.geojson')) as f: world_map = json.load(f)
    K = 2; at = lambda p: (((p[0] + 180) / 360 * world - x0) / (x1 - x0) * width * K, (merc(max(-85, min(85, p[1]))) * world - y0) / (y1 - y0) * height * K)
    land = Image.new('L', (width * K, height * K)); home = land.copy(); lines = land.copy(); dl, dh, dd = ImageDraw.Draw(land), ImageDraw.Draw(home), ImageDraw.Draw(lines)
    for c in world_map['features']:
        g = c['geometry']; polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        for poly in polys:
            lon = [p[0] for p in poly[0]]; lat = [p[1] for p in poly[0]]
            if max(lon) < w or min(lon) > e or max(lat) < s or min(lat) > n: continue
            for k, ring in enumerate(poly):
                pts = [at(p) for p in ring]; dl.polygon(pts, fill=0 if k else 255); dd.line(pts + pts[:1], fill=255, width=2)
                if c['properties']['ADM0_A3'] == 'CRI': dh.polygon(pts, fill=0 if k else 255)
    small = lambda im: np.asarray(im.resize((width, height), Image.LANCZOS), np.float32) / 255
    land, home, lines = small(land)[..., None], small(home)[..., None], small(lines)[..., None]
    # Light from the north-west, plus a softer one, so that valleys keep some shape.
    m = (e - w) / width * 111320 * math.cos(math.radians((n + s) / 2)); gy, gx = np.gradient(np.maximum(h, 0)); gx, gy = gx / m * boost, gy / m * boost; k = 1 / np.sqrt(1 + gx * gx + gy * gy)
    lit = lambda x, y, zz: np.clip((-gx * x - gy * y + zz) * k / math.sqrt(x * x + y * y + zz * zz), 0, 1)
    shade = 0.72 * lit(-1, -1, 1.1) + 0.28 * lit(0.4, -1, 1.6)
    rgb = ramp(np.maximum(h, 0), LAND) * (0.42 + 0.86 * shade[..., None])
    if name == 'cr': grey = rgb.mean(-1, keepdims=True); rgb = rgb * home + (rgb * 0.35 + grey * 0.4 + 6) * (1 - home)
    sea = ramp(np.minimum(h, -1), SEA)
    # A pale shelf hugging the coast.
    near = np.asarray(Image.fromarray((land[..., 0] * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(9 if name == 'cr' else 5)), np.float32)[..., None] / 255
    sea = sea + near * np.array([22, 40, 42])
    out = sea * (1 - land) + rgb * land; out = out * (1 - 0.35 * lines) + np.array([235, 242, 240]) * 0.35 * lines
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(os.path.join(OUT, f'{name}.webp'), quality=80, method=6)
    print(name, width, height, os.path.getsize(os.path.join(OUT, f'{name}.webp')) // 1024, 'kB')
