// Rockrider ST 20 (high frame, 26", single speed) measured from the product photo.
import * as THREE from 'three';
import { Builder, M } from './kit.js';
import { BIKE } from './people.js';
const GREY = M('#43474c', 'none', .34, .55), ORG = M('#e0661a', 'none', .4), BLK = M('#0d0d0e', 'none', .5, .1), RUB = M('#111112', 'none', .92), ALU = M('#9a9c9e', 'none', .3, 1), STL = M('#6a6c70', 'none', .38, .9), CHN = M('#4c3524', 'none', .5, .8), RFL = M('#ff8a12', 'none', .25, 0, .35), RED = M('#a01510', 'none', .35, 0, .5);
const R = .335, bb = [0, .283, -.10], rear = [0, .335, -.545], front = [0, .335, .584], O = [0, 0, -.10], Z = (z) => z - .10;
function frame(lite) {
  const B = new Builder(), stT = [0, .764, Z(-.131)], cl = [0, .800, Z(-.139)], htT = [0, .834, Z(.480)], htB = [0, .682, Z(.523)], tt0 = [0, .748, Z(-.118)], tt1 = [0, .806, Z(.486)], dt0 = [0, .316, Z(.035)], dt1 = [0, .735, Z(.505)];
  B.tube([bb, cl], .0165, GREY, 16); B.tube([tt0, tt1], .0178, GREY, 16); B.tube([dt0, dt1], .0215, GREY, 18); B.tube([htB, htT], .0215, GREY, 18); B.tube([[0, .845, Z(.477)], [0, .834, Z(.480)]], .024, BLK, 16); B.tube([htB, [0, .668, Z(.527)]], .024, BLK, 16);
  B.push(-.036, bb[1], bb[2], 0, 0, -Math.PI / 2); B.cyl(0, 0, 0, .023, .072, BLK, 18); B.pop();
  for (const s of [1, -1]) {
    B.tube([[.017 * s, .290, -.12], [.042 * s, .300, -.20], [.062 * s, .322, -.40], [.066 * s, .335, -.545]], [.0125, .0115, .010, .008], GREY, 12); B.tube([[.014 * s, .748, Z(-.128)], [.045 * s, .640, -.300], [.062 * s, .45, -.455], [.066 * s, .335, -.545]], [.0095, .0095, .0085, .0075], GREY, 12); B.box(.066 * s, .312, -.545, .006, .046, .05, GREY, { noBottom: false });
    B.tube([[.045 * s, .640, -.300], [.045 * s, .652, -.315]], .009, BLK, 8); B.box(.040 * s, .598, -.352, .014, .055, .03, BLK, { noBottom: false }); B.box(.029 * s, .598, -.366, .012, .016, .055, RUB, { noBottom: false }); B.tube([[.066 * s, .30, .10 - .2], [.066 * s, .30, -.1]], .001, BLK, 3);
    // orange flashes
    B.tube([[.0082 * s, .7966 + .010, Z(.30)], [.0082 * s, .8030 + .010, Z(.385)]], .0100, ORG, 8); B.tube([[.052 * s, .311, -.235], [.0575 * s, .3165, -.31]], .0117, ORG, 10);
  }
  B.tube([[0, .640, -.300], [0, .638, -.302]], .02, GREY, 8); B.tube([[-.045, .640, -.300], [.045, .640, -.300]], .007, GREY, 8); B.box(0, .793, Z(-.139), .040, .022, .042, BLK, { noBottom: false });
  B.tube([cl, [0, .925, Z(-.165)]], .0133, BLK, 14); B.box(0, .905, Z(-.160), .042, .034, .05, BLK, { noBottom: false }); B.box(0, .86, Z(-.18), .03, .045, .018, RED, { noBottom: false });
  for (const s of [1, -1]) B.tube([[.022 * s, .930, Z(-.25)], [.022 * s, .918, Z(-.19)], [.022 * s, .918, Z(-.10)], [.016 * s, .938, Z(-.03)]], .0036, STL, 6);
  // saddle: lofted
  const S = [[-.292, .040, .970], [-.285, .066, .976], [-.255, .078, .977], [-.21, .074, .971], [-.16, .056, .965], [-.11, .036, .962], [-.06, .026, .962], [-.025, .021, .958], [-.012, .010, .950]], g = S.map(([z, w, y]) => [-1, -.98, -.8, -.45, 0, .45, .8, .98, 1].map((u, j) => [u * w, y - [.040, .020, .005, .000, .004, .000, .005, .020, .040][j], Z(z)])); B.patch(g, () => M('#141415', 'none', .62), true); B.patch(g.map((r) => [r[0], [0, r[0][1] - .004, r[0][2]], r[8]]), () => BLK);
  // cables
  B.tube([[.012, .823, Z(.45)], [.014, .800, Z(.30)], [.014, .765, Z(0)], [.012, .745, Z(-.11)], [.03, .69, -.265], [.02, .665, -.33]], .0024, BLK, 5);
  // chain
  if (!lite) { const c1 = [bb[1], bb[2], .087], c2 = [rear[1], rear[2], .038]; for (const s of [1, -1]) { const a = [], n = 40; for (let i = 0; i <= n; i++) { const t = i / n; a.push([-.047, (c1[0] + s * c1[2]) * (1 - t) + (c2[0] + s * c2[2]) * t + (s < 0 ? -.006 * Math.sin(t * Math.PI) : 0), c1[1] * (1 - t) + c2[1] * t]); } B.tube(a, .0036, CHN, 5); for (let i = 0; i < n; i += 1) B.box(-.047, a[i][1] - .0045, a[i][2], .008, .009, .007, CHN, { noBottom: false }); }
  }
  // side stand
  B.tube([[.05, .30, -.30], [.095, .275, -.42], [.10, .272, -.54]], .007, STL, 7);
  return B;
}
function steer(lite) {
  const B = new Builder(), cr = [0, .655, Z(.532)];
  B.tube([[0, .840, Z(.4785)], [0, .905, Z(.460)], [0, .928, Z(.468)], [0, .936, Z(.525)]], .0145, BLK, 14); B.tube([[-.03, .936, Z(.525)], [.03, .936, Z(.525)]], .021, BLK, 14); B.box(0, .632, Z(.538), .082, .036, .036, GREY, { noBottom: false });
  for (const s of [1, -1]) {
    B.tube([[.041 * s, .650, Z(.535)], [.048 * s, .560, Z(.556)], [.051 * s, .465, Z(.590)], [.052 * s, .385, Z(.640)], [.052 * s, .335, Z(.684)]], [.0145, .0138, .0125, .0105, .009], GREY, 14); B.box(.052 * s, .318, .584, .006, .034, .026, GREY, { noBottom: false });
    B.tube([[.02 * s, .936, Z(.525)], [.10 * s, .944, Z(.525)], [.16 * s, .980, Z(.515)], [.21 * s, .985, Z(.495)], [.315 * s, .985, Z(.478)]], .0112, BLK, 12); B.tube([[.200 * s, .985, Z(.497)], [.213 * s, .985, Z(.494)], [.318 * s, .985, Z(.4775)]], [.017, .0158, .0165], RUB, 14); if (!lite) for (let i = 0; i < 9; i++) B.ring((.218 + i * .0105) * s, .985, Z(.4935 - i * .0017), .0162, .0016, RUB, 12);
    B.box(.180 * s, .972, Z(.512), .03, .026, .032, BLK, { noBottom: false }); B.tube([[.182 * s, .984, Z(.522)], [.20 * s, .977, Z(.552)], [.25 * s, .962, Z(.556)], [.295 * s, .955, Z(.548)]], .0052, BLK, 8);
    B.tube([[.170 * s, .985, Z(.525)], [.13 * s, .985, Z(.62)], [.06 * s, .92, Z(.655)], [s > 0 ? .012 : .008, .80, Z(.615)], [s > 0 ? 0 : .012, .72, Z(s > 0 ? .60 : .53)]], .0026, BLK, 6);
    B.tube([[.041 * s, .610, Z(.560)], [.043 * s, .690, Z(.580)]], .0058, BLK, 7); B.box(.032 * s, .640, Z(.572), .012, .017, .062, RUB, { noBottom: false });
  }
  B.tube([[-.043, .690, Z(.580)], [.043, .690, Z(.580)]], .0024, STL, 5); return B;
}
function wheel(isRear, lite) {
  const B = new Builder(), seg = lite ? 28 : 96, tr = .0265, T = []; // knobbly 26 x 1.95 tyre
  for (let i = 0; i <= seg; i++) { const a = i / seg * 6.28319, row = []; for (let j = 0; j <= 12; j++) { const b = j / 12 * 6.28319, k = Math.cos(b), rr = R - tr + k * tr; row.push([Math.sin(b) * tr * .98, Math.cos(a) * rr, Math.sin(a) * rr]); } T.push(row); } B.patch(T, () => RUB);
  if (!lite) for (let i = 0; i < 104; i++) { const a = i / 104 * 6.28319, e = i & 1; B.push(0, 0, 0, 0, a); for (const [x, w] of e ? [[-.0075, .009], [.0075, .009], [.0205, .007], [-.0205, .007]] : [[0, .012], [.0145, .008], [-.0145, .008]]) B.box(x, R - .0045 - (Math.abs(x) > .018 ? .0085 : Math.abs(x) > .01 ? .003 : 0), 0, w, .0065, .0085, RUB); B.pop(); }
  const rim = [[-.013, .272], [-.0145, .286], [.0145, .286], [.013, .272], [-.013, .272]], G = []; for (let i = 0; i <= seg; i++) { const a = i / seg * 6.28319; G.push(rim.map(([x, r]) => [x, Math.cos(a) * r, Math.sin(a) * r])); } B.patch(G, () => BLK);
  for (let i = 0; i < 36; i += lite ? 2 : 1) { const a = i / 36 * 6.28319, s = i & 1 ? 1 : -1, b = a + (i & 2 ? .95 : -.95); B.tube([[.030 * s, Math.cos(b) * .021, Math.sin(b) * .021], [.002 * s, Math.cos(a) * .274, Math.sin(a) * .274]], .00115, ALU, 4); }
  B.push(-.05, 0, 0, 0, 0, -Math.PI / 2); B.lathe(0, 0, 0, [[.008, 0], [.012, .014], [.024, .017], [.024, .021], [.013, .026], [.012, .074], [.024, .079], [.024, .083], [.012, .086], [.008, .10]], ALU, 20); B.pop();
  for (const a of [.55, 2.65, 4.74]) { B.push(0, 0, 0, 0, a); B.box(0, .165, 0, .012, .062, .034, RFL, { noBottom: false }); B.box(0, .162, 0, .008, .068, .040, RFL, { noBottom: false }); B.pop(); }
  B.tube([[0, -.272, .02], [0, -.235, .02]], .0028, BLK, 5);
  if (isRear) { for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; B.push(-.047, 0, 0, 0, a); B.box(0, .032, 0, .003, .009, .006, CHN, { noBottom: false }); B.pop(); } B.push(-.049, 0, 0, 0, 0, -Math.PI / 2); B.cyl(0, 0, 0, .034, .004, CHN, 24); B.pop(); }
  return B;
}
function crank() {
  const B = new Builder(); B.ring(-.047, 0, 0, .084, .0045, BLK, 48); B.ring(-.055, 0, 0, .090, .006, BLK, 48); B.ring(-.055, 0, 0, .078, .005, BLK, 40); for (let i = 0; i < 44; i++) { B.push(-.047, 0, 0, 0, i / 44 * 6.283); B.box(0, .084, 0, .003, .007, .006, STL); B.pop(); }
  for (let i = 0; i < 5; i++) { const a = i * 1.2566 + .3; B.tube([[-.053, Math.cos(a) * .018, Math.sin(a) * .018], [-.055, Math.cos(a) * .08, Math.sin(a) * .08]], [.014, .009], BLK, 8); }
  for (const s of [1, -1]) { B.tube([[.058 * s, 0, 0], [.070 * s, BIKE.crank * s, 0]], [.014, .0105], BLK, 10); B.push(.058 * s - .012, 0, 0, 0, 0, -Math.PI / 2); B.cyl(0, 0, 0, .017, .024, BLK, 14); B.pop(); }
  return B;
}
function pedal() { const B = new Builder(); for (const z of [-.036, .036]) B.box(0, -.009, z, .082, .018, .011, BLK, { noBottom: false }); for (const x of [-.036, 0, .036]) B.box(x, -.009, 0, .012, .018, .076, BLK, { noBottom: false }); B.box(0, -.005, .043, .03, .012, .003, RFL, { noBottom: false }); return B; }
function decal() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 192; const g = c.getContext('2d'); g.fillStyle = '#eef0f2'; g.font = 'italic 900 118px "Avenir Next","Helvetica Neue",Arial,sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText('ROCKRIDER', 512, 58, 980); g.font = 'italic 800 74px "Avenir Next",Arial'; g.fillStyle = '#e0661a'; g.fillText('ST', 450, 150); g.fillStyle = '#eef0f2'; g.fillText('20', 555, 150);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export class Bike {
  constructor(mat) {
    const mk = (B) => { const m = new THREE.Mesh(B.geo(), mat); m.castShadow = m.receiveShadow = true; return m; }, g = this.g = new THREE.Group(); this.steer = new THREE.Group(); this.frame = mk(frame()); g.add(this.frame, this.steer); const ax = new THREE.Vector3(0, .834 - .682, -.043).normalize(); this.axis = ax;
    this.piv = new THREE.Vector3(0, .682, Z(.523)); this.steer.position.copy(this.piv); const inner = new THREE.Group(); inner.position.copy(this.piv).negate(); this.steer.add(inner); inner.add(mk(steer())); this.wf = mk(wheel(false)); this.wf.position.set(...front); inner.add(this.wf); this.wr = mk(wheel(true)); this.wr.position.set(...rear); g.add(this.wr); this.cr = mk(crank()); this.cr.position.set(...bb); g.add(this.cr); this.pd = [1, -1].map((s) => { const p = mk(pedal()); g.add(p); return p; });
    const dm = new THREE.MeshStandardMaterial({ map: decal(), transparent: true, alphaTest: .3, roughness: .4, polygonOffset: true, polygonOffsetFactor: -2 }), a = new THREE.Vector3(0, .316, Z(.035)), b = new THREE.Vector3(0, .735, Z(.505)), d = b.clone().sub(a), L = d.length(), u = d.clone().normalize(), up = new THREE.Vector3(0, u.z, -u.y);
    for (const s of [1, -1]) for (const [v0, v1, f0, f1, h] of [[.40, 1, .22, .86, .030]]) { const P = [], Uv = [], I = [], N = [], n = 6; for (let i = 0; i <= n; i++) for (const e of [0, 1]) { const th = (i / n - .5) * 1.5, t = f0 + (f1 - f0) * e, c = a.clone().addScaledVector(d, t), nn = new THREE.Vector3(s, 0, 0).multiplyScalar(Math.cos(th)).addScaledVector(up, Math.sin(th)), p = c.addScaledVector(nn, .0222); P.push(p.x, p.y, p.z); N.push(nn.x, nn.y, nn.z); Uv.push(s > 0 ? 1 - e : e, v0 + (v1 - v0) * i / n); } for (let i = 0; i < n; i++) { const q = i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(Uv, 2)); G.setIndex(I); const m = new THREE.Mesh(G, dm.clone()); m.material.side = THREE.DoubleSide; g.add(m); }
  }
  /** steer angle, wheel roll (rad), crank phase */
  pose(st, roll, ph) { this.steer.quaternion.setFromAxisAngle(this.axis, st); this.wf.rotation.x = this.wr.rotation.x = roll; this.cr.rotation.x = ph; this.pd.forEach((p, k) => { const s = k ? -1 : 1; p.position.set(.118 * s, bb[1] + Math.cos(ph) * BIKE.crank * s, bb[2] + Math.sin(ph) * BIKE.crank * s); }); }
}

export function cycleLite() { const save = GREY.c; GREY.c = [-1, 0, 0]; const B = frame(true), S = steer(true); GREY.c = save; for (const k of ['p', 'n', 'u', 'c', 'm']) B[k] = B[k].concat(S[k]); B.ring(-.05, bb[1], bb[2], .087, .006, BLK, 24); return [B.geo(), wheel(true, true).geo()]; }
