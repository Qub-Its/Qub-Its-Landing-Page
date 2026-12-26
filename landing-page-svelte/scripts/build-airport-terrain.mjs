// Writes the terrain picture of each real airport, src/labs/shared/world/terrain/<icao>.png, from the public elevation
// tiles at https://registry.opendata.aws/terrain-tiles/ (United States: USGS 3DEP and NOAA, public domain; credit "U.S. Geological Survey").
// Run by hand when an airport is added; the build does not use it. Needs network access.
//   node scripts/build-airport-terrain.mjs [ICAO…]
// Channels, north up, centred on the airport: red = water within NEAR_M, green = water within FAR_M, blue = height within
// FAR_M, as 255·√(metres above the airport / TOP_M), or with the scale of RELIEF where the ground also falls below the airport.
// Outside the United States the tiles hold SRTM and GMTED2010 (credit "U.S. Geological Survey").
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';
import { AIRPORTS, LIGHT_AIRPORTS, offset } from '../src/labs/shared/world/airports.js';
import { FAR_M, NEAR_M, RELIEF, SIZE, TOP_M, zeroOf } from '../src/labs/shared/world/terrain.js';

const FT = 0.3048, RAD = Math.PI / 180, R = 6371008.8;
/** Sheltered water keeps the level it had on the day of the survey: up to this height it is water. */
const WATER_M = 0.6;

// ---- PNG, 8 bits per channel ----
function decode(buf) {
  let at = 8, w = 0, h = 0, n = 3; const idat = [];
  while (at < buf.length) {
    const len = buf.readUInt32BE(at), type = buf.toString('latin1', at + 4, at + 8), d = buf.subarray(at + 8, at + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); if (d[8] !== 8 || d[12] || ![2, 6].includes(d[9])) throw new Error('unexpected PNG'); n = d[9] === 6 ? 4 : 3; }
    if (type === 'IDAT') idat.push(d);
    at += len + 12;
  }
  const raw = inflateSync(Buffer.concat(idat)), row = w * n, px = new Uint8Array(row * h);
  for (let y = 0, i = 0; y < h; y++) {
    const f = raw[i++];
    for (let x = 0; x < row; x++, i++) {
      const o = y * row + x, a = x >= n ? px[o - n] : 0, b = y ? px[o - row] : 0, c = x >= n && y ? px[o - row - n] : 0, p = a + b - c;
      const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      px[o] = raw[i] + (f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : f === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) : 0);
    }
  }
  return { w, h, n, px };
}
function encode(w, h, rgb) {
  const crcOf = (b) => { let c = -1; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); } return (c ^ -1) >>> 0; };
  const chunk = (type, d) => { const o = Buffer.alloc(d.length + 12); o.writeUInt32BE(d.length); o.write(type, 4, 'latin1'); d.copy(o, 8); o.writeUInt32BE(crcOf(o.subarray(4, d.length + 8)), d.length + 8); return o; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  // "Up" filter: neighbouring rows are alike.
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { const o = y * (w * 3 + 1); raw[o] = 2; for (let x = 0; x < w * 3; x++) raw[o + 1 + x] = rgb[y * w * 3 + x] - (y ? rgb[(y - 1) * w * 3 + x] : 0); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---- elevation ----
const tiles = new Map();
async function tile(z, x, y) {
  const key = `${z}/${x}/${y}`;
  if (!tiles.has(key)) tiles.set(key, fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${key}.png`).then(async (r) => { if (!r.ok) throw new Error(`${key}: ${r.status}`); return decode(Buffer.from(await r.arrayBuffer())); }));
  return tiles.get(key);
}
/** Elevations in metres on a square grid of n × n points, `half` metres to each side. */
async function grid(ref, half, n, z) {
  const world = 256 * 2 ** z, cols = [], rows = [], out = new Float32Array(n * n);
  for (let i = 0; i < n; i++) {
    const m = (((i + 0.5) / n) * 2 - 1) * half, lon = ref.lon + m / (R * RAD * Math.cos(ref.lat * RAD)), lat = ref.lat - m / (R * RAD);
    cols.push(Math.floor(((lon + 180) / 360) * world)); rows.push(Math.floor(((1 - Math.asinh(Math.tan(lat * RAD)) / Math.PI) / 2) * world));
  }
  for (const ty of new Set(rows.map((v) => v >> 8))) for (const got of await Promise.all([...new Set(cols.map((v) => v >> 8))].map(async (tx) => ({ tx, t: await tile(z, tx, ty) }))))
    for (let j = 0; j < n; j++) if (rows[j] >> 8 === ty) for (let i = 0; i < n; i++) if (cols[i] >> 8 === got.tx) {
      const o = ((rows[j] & 255) * 256 + (cols[i] & 255)) * got.t.n, p = got.t.px; out[j * n + i] = p[o] * 256 + p[o + 1] + p[o + 2] / 256 - 32768;
    }
  return out;
}
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

mkdirSync(new URL('../src/labs/shared/world/terrain/', import.meta.url), { recursive: true });
const only = process.argv.slice(2);
for (const a of [...AIRPORTS, ...LIGHT_AIRPORTS]) {
  if (!a.site || (only.length && !only.includes(a.id))) continue;
  const { ref } = a.site;
  // Every runway as a line, in metres east and north of the centre of the picture.
  const strips = [a.runway, ...a.others].map((r) => { const [x, y] = offset(ref, /** @type {any} */ (r)), s = Math.sin(r.hdg * RAD), c = Math.cos(r.hdg * RAD), d = r.displacedM ?? 0; return [x - s * d, y - c * d, x + s * r.lengthM, y + c * r.lengthM]; });
  const toRunway = (x, y) => Math.min(...strips.map(([x0, y0, x1, y1]) => { const dx = x1 - x0, dy = y1 - y0, t = Math.min(1, Math.max(0, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - x0 - t * dx, y - y0 - t * dy); }));
  const K = 3, rgb = new Uint8Array(SIZE * SIZE * 3);
  for (const [half, z, channel] of [[NEAR_M, 14, 0], [FAR_M, 12, 1]]) {
    const e = await grid(ref, half, SIZE * K, z);
    for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
      let wet = 0, high = 0;
      for (let v = 0; v < K; v++) for (let u = 0; u < K; u++) { const h = e[(j * K + v) * SIZE * K + i * K + u]; if (h <= WATER_M) wet++; high += h / (K * K); }
      const x = (((i + 0.5) / SIZE) * 2 - 1) * half, y = -(((j + 0.5) / SIZE) * 2 - 1) * half, d = toRunway(x, y), o = (j * SIZE + i) * 3;
      rgb[o + channel] = d < 90 ? 0 : Math.round((255 * wet) / (K * K));
      const r = RELIEF[a.id], level = a.runway.elevFt * FT;
      if (channel === 1 && r) {
        // The slope of the runway itself is left out: it is level in the simulators.
        const v = (high - level) * smooth(300, 900, d), zero = zeroOf(r);
        rgb[o + 2] = Math.round(v < 0 ? zero * (1 - Math.sqrt(Math.min(1, -v / r.low))) : zero + (255 - zero) * Math.sqrt(Math.min(1, v / r.top)));
      } else if (channel === 1) rgb[o + 2] = Math.round(255 * Math.sqrt(Math.min(1, (Math.max(0, high - a.runway.elevFt * FT - 2) * smooth(300, 900, d)) / TOP_M)));
    }
    tiles.clear();
  }
  const png = encode(SIZE, SIZE, rgb);
  writeFileSync(new URL(`../src/labs/shared/world/terrain/${a.id.toLowerCase()}.png`, import.meta.url), png);
  console.log(`${a.id}: ${(png.length / 1024).toFixed(0)} kB`);
}
