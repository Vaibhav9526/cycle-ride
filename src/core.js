// Route, zones, terrain height field. World: X = east, Z = south, metres from Raipura Chowk.
import { REAL_ROUTE, RIVER, SIDE_ROADS } from './mapdata.js';

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.r = (a, b) => a + (b - a) * f();
  f.i = (n) => Math.floor(f() * n);
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  return f;
}
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v);
}
export const fbm = (x, y, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= 0.5; } return s; };

// ---- centreline: real OSM geometry, then an imagined continuation west of Amleshwar ----
const EXT = [
  [-3560, -3440], [-3720, -3472], [-3880, -3535], [-4040, -3560], [-4200, -3530], [-4360, -3500],
  [-4500, -3540], [-4610, -3625], [-4740, -3660], [-4860, -3600], [-4990, -3570], [-5110, -3640], [-5230, -3735], [-5370, -3765],
  [-5560, -3745], [-5800, -3760], [-6050, -3840], [-6300, -3960], [-6560, -4020], [-6800, -4010],
  [-7000, -4030], [-7300, -4110], [-7700, -4260], [-8100, -4380], [-8500, -4440],
  [-8680, -4480], [-8800, -4560], [-8870, -4690], [-8990, -4770], [-9120, -4720], [-9200, -4600], [-9320, -4530], [-9450, -4590], [-9520, -4720], [-9610, -4830], [-9750, -4855], [-9880, -4790], [-10020, -4740], [-10160, -4750]];
export const STEP = 4;
function resample(pts, step) {
  const o = [pts[0].slice()]; let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let d = step - carry;
    while (d <= L) { const t = d / L; o.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); d += step; }
    carry = L - (d - step);
  }
  return o;
}
function blur(p, k, it) {
  for (let n = 0; n < it; n++) {
    const q = p.map((v) => v.slice());
    for (let i = 1; i < p.length - 1; i++) {
      const w = Math.min(k, i, p.length - 1 - i); let x = 0, y = 0;
      for (let j = -w; j <= w; j++) { x += q[i + j][0]; y += q[i + j][1]; }
      p[i][0] = x / (2 * w + 1); p[i][1] = y / (2 * w + 1);
    }
  }
  return p;
}
const raw = blur(resample([...REAL_ROUTE, ...EXT].map(([x, y]) => [x, -y]), STEP), 4, 3);
const P = resample(raw, STEP), N = P.length;
export const LENGTH = (N - 1) * STEP;
const T = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(N - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });

// spatial hash
const CELL = 32, grid = new Map(), key = (a, b) => (a + 4096) * 8192 + b + 4096;
P.forEach((p, i) => { const k = key(Math.floor(p[0] / CELL), Math.floor(p[1] / CELL)); let g = grid.get(k); if (!g) grid.set(k, g = []); g.push(i); });
const near = { s: 0, lat: 0, d: 1e9 };
/** nearest point on route; `out.d` = Infinity when further than ~`rad` */
export function nearest(x, z, out = near, rad = 2) {
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL); let bi = -1, bd = 1e18;
  for (let r = 0; r <= rad; r++) {
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
      if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
      const g = grid.get(key(cx + a, cz + b)); if (!g) continue;
      for (const i of g) { const d = (P[i][0] - x) ** 2 + (P[i][1] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
    }
    if (bi >= 0 && Math.sqrt(bd) < r * CELL) break;
  }
  if (bi < 0) { out.d = Infinity; return out; }
  const p = P[bi], t = T[bi], dx = x - p[0], dz = z - p[1], along = dx * t[0] + dz * t[1];
  out.s = clamp(bi * STEP + clamp(along, -STEP, STEP), 0, LENGTH);
  const f = at(out.s, tmpA);
  out.lat = -(x - f.x) * f.tz + (z - f.z) * f.tx;
  out.d = (out.s <= 0 || out.s >= LENGTH) ? Math.hypot(x - f.x, z - f.z) : Math.abs(out.lat);
  return out;
}
const tmpA = {};
/** frame at arc length s (tangent tx,tz ; right = -tz,tx) */
export function at(s, o = {}) {
  const f = clamp(s / STEP, 0, N - 1.0001), i = Math.floor(f), t = f - i, a = P[i], b = P[i + 1];
  o.x = lerp(a[0], b[0], t); o.z = lerp(a[1], b[1], t);
  const tx = lerp(T[i][0], T[i + 1][0], t), tz = lerp(T[i][1], T[i + 1][1], t), l = Math.hypot(tx, tz);
  o.tx = tx / l; o.tz = tz / l; return o;
}
export const pos = (s, lat, o = {}) => { at(s, o); o.x -= o.tz * lat; o.z += o.tx * lat; return o; };
export const curvature = (s) => { const a = at(s - 8, {}), b = at(s + 8, {}); return Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz) / 16; };
const sAt = (x, y) => { nearest(x, -y); return near.s; };

// ---- water ----
const riverLine = blur(resample(RIVER.map(([x, y]) => [x, -y]), 10), 5, 3);
export const RIVERPTS = riverLine;
const sNala = 3650, nf = at(sNala), nalaLine = [];
for (let k = -30; k <= 30; k++) nalaLine.push([nf.x - nf.tz * k * 10 + nf.tx * Math.sin(k * 0.35) * Math.min(14, k * k * 0.12), nf.z + nf.tx * k * 10 + nf.tz * Math.sin(k * 0.35) * Math.min(14, k * k * 0.12)]);
export const NALAPTS = nalaLine;
export const WATER_Y = -6.2, NALA_Y = -2.7;
const lineDist = (L, x, z) => { let d = 1e18; for (let i = 0; i < L.length; i++) { const e = (L[i][0] - x) ** 2 + (L[i][1] - z) ** 2; if (e < d) d = e; } return Math.sqrt(d); };
export const riverDist = (x, z) => (x > 700 || x < -3700 || z < 300 || z > 3400) ? 1e4 : lineDist(riverLine, x, z);
const nalaDist = (x, z) => (Math.abs(x - nf.x) > 330 || Math.abs(z - nf.z) > 330) ? 1e4 : lineDist(nalaLine, x, z);

// bridge extents
let b0 = 1e9, b1 = 0; for (let s = 1700; s < 2900; s += 2) { const p = at(s); if (riverDist(p.x, p.z) < 76) { b0 = Math.min(b0, s); b1 = Math.max(b1, s); } }
export const BRIDGES = [{ s0: b0, s1: b1 }, { s0: sNala - 13, s1: sNala + 13, small: true }];
export const onBridge = (s) => BRIDGES.find((b) => s >= b.s0 && s <= b.s1);

// ---- zones ----
const sv = sAt(-3480, -3450), sr = sAt(-4400, -3505), se = sAt(-5440, -3757), sh = sAt(-6850, -4015), sg = sAt(-8530, -4447);
export const ZONES = [
  { id: 'city', a: 0, b: b0 - 170, hi: 'रायपुरा चौक', en: 'Raipura Chowk · Mahadev Ghat Road', real: 1 },
  { id: 'ghat', a: b0 - 170, b: b1 + 110, hi: 'महादेव घाट', en: 'Mahadev Ghat · Kharun River', real: 1 },
  { id: 'farm', a: b1 + 110, b: 3440, hi: 'खारून पार', en: 'Across the Kharun · Durg district', real: 1 },
  { id: 'town', a: 3440, b: 4330, hi: 'अमलेश्वर', en: 'Amleshwar', real: 1 },
  { id: 'farm', a: 4330, b: sv, hi: 'धान के खेत', en: 'Paddy country', real: 1 },
  { id: 'village', a: sv, b: sr, hi: 'हमर गांव', en: 'A Chhattisgarhi village' },
  { id: 'rough', a: sr, b: se, hi: 'कच्चा रस्ता', en: 'The kachcha trail' },
  { id: 'empty', a: se, b: sh, hi: 'सुनसान सड़क', en: 'The empty road' },
  { id: 'highway', a: sh, b: sg, hi: 'राष्ट्रीय राजमार्ग', en: 'The highway' },
  { id: 'hill', a: sg, b: LENGTH + 1, hi: 'डोंगरी', en: 'The hills' }];
export const zoneAt = (s) => { for (const z of ZONES) if (s < z.b) return z; return ZONES[ZONES.length - 1]; };
const HW = { city: 6.2, ghat: 4.6, farm: 3.6, town: 4.3, village: 2.3, rough: 1.7, empty: 3.4, highway: 10.2, hill: 3.6 };
// surface: 0 asphalt .. 1 dirt
const DIRT = { city: 0, ghat: 0, farm: 0.05, town: 0.05, village: 0.75, rough: 1, empty: 0.03, highway: 0, hill: 0 };
const blendZ = (tab, s, w) => { let v = 0, n = 0; for (let k = -2; k <= 2; k++) { v += tab[zoneAt(clamp(s + k * w, 0, LENGTH)).id]; n++; } return v / n; };
const prof = new Float32Array(N), hwA = new Float32Array(N), dirtA = new Float32Array(N), medA = new Float32Array(N);
for (let i = 0; i < N; i++) { const s = i * STEP; hwA[i] = blendZ(HW, s, 9); dirtA[i] = blendZ(DIRT, s, 6); medA[i] = blendZ({ city: 0, ghat: 0, farm: 0, town: 0, village: 0, rough: 0, empty: 0, highway: 1, hill: 0 }, s, 5); }
const samp = (A, s) => { const f = clamp(s / STEP, 0, N - 1.001), i = f | 0; return lerp(A[i], A[i + 1], f - i); };
export const halfWidth = (s) => samp(hwA, s);
export const dirtness = (s) => samp(dirtA, s);
export const median = (s) => samp(medA, s);
const sRoughMask = (s) => smooth(sr - 40, sr + 60, s) * (1 - smooth(se - 60, se + 40, s));

// ---- height ----
export function natural(x, z) {
  let h = (noise(x * 0.011, z * 0.011) - 0.5) * 1.5 + (noise(x * 0.0021 + 5, z * 0.0021) - 0.5) * 5;
  // undulating scrubland under the rough trail
  const u = smooth(-4380, -4650, x) * (1 - smooth(-5250, -5500, x));
  if (u > 0) h += u * ((fbm(x * 0.013, z * 0.013, 3) - 0.44) * 11 + (noise(x * 0.09, z * 0.09) - 0.5) * 0.7);
  // hills to the west
  const m = smooth(-8450, -10350, x);
  if (m > 0) { const r = 1 - Math.abs(2 * fbm(x * 0.0021 + 3, z * 0.0021 + 7, 4) - 0.94); h += m * (62 + r * r * 62 + (fbm(x * 0.018, z * 0.018, 3) - 0.44) * 16); }
  const m2 = smooth(400, 1500, Math.abs(z - 3900)) * smooth(-5400, -7800, x);
  if (m2 > 0) h += m2 * Math.pow(fbm(x * 0.0016 + 30, z * 0.0016, 4), 2) * 260;
  const rd = riverDist(x, z); if (rd < 100) h = lerp(-9.5, h, smooth(38, 88, rd));
  const nd = nalaDist(x, z); if (nd < 16) h = lerp(-3.4, h, smooth(3, 13, nd));
  return h;
}
{ // road long-profile = smoothed natural ground, decks held level
  const nat = P.map((p) => natural(p[0], p[1]));
  for (const b of BRIDGES) { const i0 = Math.floor(b.s0 / STEP) - 3, i1 = Math.ceil(b.s1 / STEP) + 3; for (let i = i0; i <= i1; i++) nat[i] = lerp(nat[i0 - 1], nat[i1 + 1], (i - i0) / (i1 - i0)) + (b.small ? 0.3 : 1.4); }
  const a = Float64Array.from(nat);
  for (let it = 0; it < 4; it++) {
    const g = (i) => a[clamp(i, 0, N - 1)], o = new Float64Array(N);
    for (let i = 0; i < N; i++) { const z = zoneAt(i * STEP).id, w = z === 'hill' ? 22 : z === 'rough' ? 3 : 8; let v = 0; for (let j = -w; j <= w; j++) v += g(i + j); o[i] = v / (2 * w + 1); }
    a.set(o);
  }
  for (let i = 0; i < N; i++) prof[i] = a[i] + 0.35;
}
export const roadY = (s) => samp(prof, s);
const bumps = (x, z, s) => { const m = sRoughMask(s); return m > 0 ? m * ((noise(x * 0.55, z * 0.55) - 0.5) * 0.16 + (noise(x * 1.7, z * 1.7) - 0.5) * 0.05) : 0; };
/** road surface height at (s, lat) including crown, ruts and bumps */
export function surfaceY(s, lat, x, z) {
  const hw = halfWidth(s), d = dirtness(s); let y = roadY(s) + bumps(x, z, s);
  y -= Math.pow(lat / hw, 2) * 0.05 * (1 - d);
  y += d * 0.05 * Math.cos(clamp(Math.abs(lat) / hw, 0, 1.3) * Math.PI * 2);
  const e = Math.abs(lat) - hw; if (e > 0) y -= onBridge(s) ? 0 : e * 0.07;
  return y;
}
const nn = { s: 0, lat: 0, d: 0 };
/** terrain mesh height (dips just under the road ribbon) */
export function terrainY(x, z, info) {
  const nat = natural(x, z), n = nearest(x, z, nn, 2);
  if (info) { info.s = n.s; info.lat = n.lat; info.d = n.d; info.nat = nat; }
  if (n.d > 70) return nat;
  const br = BRIDGES.find((b) => n.s > b.s0 - 6 && n.s < b.s1 + 6);
  if (br && !br.small) { const k = Math.max(smooth(br.s0 + 2, br.s0 - 6, n.s), smooth(br.s1 - 2, br.s1 + 6, n.s)); if (k <= 0) return nat; return lerp(nat, Math.max(nat, blendRoad(n, nat)), k); }
  if (br) { const k = Math.max(smooth(br.s0 + 4, br.s0 - 3, n.s), smooth(br.s1 - 4, br.s1 + 3, n.s)); return lerp(nat, blendRoad(n, nat), k); }
  return blendRoad(n, nat);
}
function blendRoad(n, nat) {
  const hw = halfWidth(n.s), hill = zoneAt(n.s).id === 'hill';
  return lerp(roadY(n.s) - 0.32, nat, smooth(hw + 4, hw + (hill ? 26 : 20), n.d));
}
/** what things stand on */
export function groundY(x, z) {
  const n = nearest(x, z, nn, 2), hw = halfWidth(n.s);
  if (n.d < hw + 3.4 && n.s > 0 && n.s < LENGTH) return Math.max(surfaceY(n.s, n.lat, x, z), onBridge(n.s) ? -99 : terrainY(x, z));
  return terrainY(x, z);
}

// ---- real side roads ----
export const SIDES = SIDE_ROADS.map((r) => ({ w: r.w, p: resample(r.p.map(([x, y]) => [x, -y]), 6) })).filter((r) => r.p.length > 2);
const sg2 = new Map();
SIDES.forEach((r) => r.p.forEach((p) => { const k = key(Math.floor(p[0] / 32), Math.floor(p[1] / 32)); let g = sg2.get(k); if (!g) sg2.set(k, g = []); g.push(p[0], p[1], r.w); }));
export function sideRoadDist(x, z) {
  let d = 99; const cx = Math.floor(x / 32), cz = Math.floor(z / 32);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const g = sg2.get(key(cx + a, cz + b)); if (g) for (let i = 0; i < g.length; i += 3) d = Math.min(d, Math.hypot(g[i] - x, g[i + 1] - z) - g[i + 2] / 2); }
  return d;
}
/** true if free of roads and water for an object of radius r */
export function clearOf(x, z, r, roadPad = 1.5) {
  if (sideRoadDist(x, z) < r + 0.6) return false;
  const n = nearest(x, z, nn, 2); if (n.d < halfWidth(n.s) + roadPad + r) return false;
  return riverDist(x, z) > 72 + r && nalaDist(x, z) > 13 + r;
}
export const SPECIAL = {
  petrolCity: 1240, petrolHwy: Math.round((sh + sg) / 2 / 10) * 10 - 200, dhaba: Math.round((sh + sg) / 2 / 10) * 10 + 160,
  temple: b0 - 95, chaupal: Math.round((sv + sr) / 2), view: LENGTH - 60, tea: [330, 905, 1710, b1 + 190, 3790, sv + 120, sg - 160, sg + 720] };
