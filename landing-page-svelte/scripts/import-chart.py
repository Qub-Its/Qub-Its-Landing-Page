#!/usr/bin/env python3
"""Cuts the FAA San Diego terminal area chart into the pieces of the navigation chart course (src/labs/chart/data/*.webp).

Run by hand when the edition is renewed; the build does not use it. Needs numpy and Pillow.
  1. Download and unpack https://aeronav.faa.gov/visual/<MM-DD-YYYY>/tac-files/San_Diego_TAC.zip (56-day editions, public domain).
  2. python3 scripts/import-chart.py "<folder>/San Diego TAC.tif"
  3. Change EDITION in src/labs/chart/lib/geo.js, compare content/places.js with the new chart, run scripts/check-chart*.mjs.

The chart is a Lambert conformal conic projection; it is resampled to metres east and north of San Diego International, the
flat frame of shared/world/airports.js offset(), so that it lies on shared/world/terrain/ksan.png. Nothing is drawn on it or taken away.
"""
import os
import sys

import numpy as np
from PIL import Image

RE, RAD = 6371008.8, np.pi / 180
REF = (32.7335639, -117.1896639)          # KSAN, as in airports.data.js
HALF, PX, COLS, ROWS, TILE = 41000, 4096, 4, 4, (1024, 864)  # the same numbers as lib/geo.js
OUT = os.path.join(os.path.dirname(__file__), '../src/labs/chart/data')

Image.MAX_IMAGE_PIXELS = None
tif = Image.open(sys.argv[1])
keys = tif.tag_v2
sx, sy, _ = keys[33550]
_, _, _, x0, y0, _ = keys[33922]
lat0, lon0, par1, par2, _, _, inv_f, a = keys[34736]
f = 1 / inv_f
e = (2 * f - f * f) ** 0.5
m = lambda p: np.cos(p) / np.sqrt(1 - (e * np.sin(p)) ** 2)
t = lambda p: np.tan(np.pi / 4 - p / 2) / ((1 - e * np.sin(p)) / (1 + e * np.sin(p))) ** (e / 2)
p1, p2 = sorted((par1 * RAD, par2 * RAD))
n = (np.log(m(p1)) - np.log(m(p2))) / (np.log(t(p1)) - np.log(t(p2)))
F = m(p1) / (n * t(p1) ** n)
rho = lambda p: a * F * t(p) ** n

w, h = PX, ROWS * TILE[1]
step = 2 * HALF / PX
east = (np.arange(w) + 0.5) * step - HALF
north = HALF - (np.arange(h) + 0.5) * step
lon = REF[1] + east / (RE * RAD * np.cos(REF[0] * RAD))
lat = REF[0] + north / (RE * RAD)
LON, LAT = np.meshgrid(lon, lat)
r, th = rho(LAT * RAD), n * (LON - lon0) * RAD
u = (r * np.sin(th) - x0) / sx
v = (y0 - (rho(lat0 * RAD) - r * np.cos(th))) / sy
src = np.asarray(tif.convert('RGB'))
assert u.min() >= 0 and v.min() >= 0 and u.max() < src.shape[1] - 1 and v.max() < src.shape[0] - 1, 'the area falls outside the chart'
i, j = u.astype(int), v.astype(int)
fu, fv = (u - i)[..., None], (v - j)[..., None]
px = (src[j, i] * (1 - fu) + src[j, i + 1] * fu) * (1 - fv) + (src[j + 1, i] * (1 - fu) + src[j + 1, i + 1] * fu) * fv
chart = Image.fromarray(np.rint(px).astype('uint8'))

total = 0
def save(img, name, quality):
    global total
    path = os.path.join(OUT, name)
    img.save(path, quality=quality, method=6)
    total += os.path.getsize(path)
save(chart.resize((1280, 1080), Image.LANCZOS), 'chart.webp', 62)
print('whole chart', os.path.getsize(os.path.join(OUT, 'chart.webp')) // 1024, 'kB')
for row in range(ROWS):
    for col in range(COLS):
        x, y = col * TILE[0], row * TILE[1]
        save(chart.crop((x, y, x + TILE[0], y + TILE[1])), f'{row}{col}.webp', 66)
print('everything', total // 1024, 'kB')
