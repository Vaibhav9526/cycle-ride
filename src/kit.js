// Small mesh-building kit: everything is merged into one vertex-coloured buffer per chunk.
import * as THREE from 'three';
import { TEX, SIGN_COLS, SIGN_ROWS } from './textures.js';
const cc = new Map(), _c = new THREE.Color();
export const col = (h) => { if (Array.isArray(h)) return h; let v = cc.get(h); if (!v) { _c.set(h); cc.set(h, v = [_c.r, _c.g, _c.b]); } return v; };
export const shade = (h, k) => col(h).map((v) => v * k);
/** material: colour, detail layer, roughness, metalness, emissive */
export const M = (c, l = 'none', r = 0.85, m = 0, e = 0) => ({ c: col(c), l: TEX[l], r, m, e });
const PAINT = (k) => [-k, 0, 0];
export const paintM = (k = 1, r = 0.32, m = 0.15) => ({ c: PAINT(k), l: 0, r, m, e: 0 });
const v = new THREE.Vector3(), n = new THREE.Vector3();

export class Builder {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.m = []; this.sp = []; this.sn = []; this.su = []; this.M = new THREE.Matrix4(); this.stack = []; }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) { this.stack.push(this.M.clone()); this.M.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s))); return this; }
  pop() { this.M = this.stack.pop(); return this; }
  vert(x, y, z, nx, ny, nz, uu, vv, mat, k = 1) {
    v.set(x, y, z).applyMatrix4(this.M); n.set(nx, ny, nz).transformDirection(this.M);
    this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.u.push(uu, vv); this.c.push(mat.c[0] * k, mat.c[1] * k, mat.c[2] * k); this.m.push(mat.r, mat.m, mat.e, mat.l);
  }
  quad(a, b, c, d, mat, ka = 1, kc = 1, uv) { // a,b bottom ; c,d top (ccw)
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const N = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], L = Math.hypot(...N) || 1, nn = N.map((q) => q / L);
    const w = Math.hypot(...e1), h = Math.hypot(...e2), o = uv || [0, 0];
    const V = (q, uu, vv, k) => this.vert(...q, ...nn, uu + o[0], vv + o[1], mat, k);
    V(a, 0, 0, ka); V(b, w, 0, ka); V(c, w, h, kc); V(a, 0, 0, ka); V(c, w, h, kc); V(d, 0, h, kc);
  }
  /** box with base centre at x,y,z ; ao darkens the foot */
  box(x, y, z, w, h, d, mat, { ao = 1, taper = 1, noBottom = true, top } = {}) {
    const a = w / 2, b = d / 2, A = a * taper, B = b * taper, o = [x + z * .37, y];
    const P = [[x - a, y, z + b], [x + a, y, z + b], [x + a, y, z - b], [x - a, y, z - b]], Q = [[x - A, y + h, z + B], [x + A, y + h, z + B], [x + A, y + h, z - B], [x - A, y + h, z - B]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(P[i], P[j], Q[j], Q[i], mat, ao, 1, o); }
    this.quad(Q[0], Q[1], Q[2], Q[3], top || mat, 1, 1, o); if (!noBottom) this.quad(P[3], P[2], P[1], P[0], mat, ao, ao, o);
    return this;
  }
  /** surface of revolution from [r,y] profile */
  lathe(x, y, z, prof, mat, seg = 12, sx = 1, sz = 1, ao = 1) {
    const L = prof.length, nr = prof.map((p, i) => { const a = prof[Math.max(0, i - 1)], b = prof[Math.min(L - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; });
    let acc = 0; const vv = prof.map((p, i) => (i ? acc += Math.hypot(p[0] - prof[i - 1][0], p[1] - prof[i - 1][1]) : 0)), rm = Math.max(...prof.map((p) => p[0]));
    const V = (i, j) => { const t = j / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); this.vert(x + c * prof[i][0] * sx, y + prof[i][1], z + s * prof[i][0] * sz, c * nr[i][0], nr[i][1], s * nr[i][0], j / seg * 6.28 * rm, vv[i], mat, i === 0 ? ao : 1); };
    for (let i = 0; i < L - 1; i++) for (let j = 0; j < seg; j++) { V(i, j); V(i + 1, j); V(i + 1, j + 1); V(i, j); V(i + 1, j + 1); V(i, j + 1); }
    return this;
  }
  cyl(x, y, z, r, h, mat, seg = 10, r2 = r, cap = true, ao = 1) { this.lathe(x, y, z, cap ? [[r, 0], [r2, h], [r2, h], [0, h + 1e-3]] : [[r, 0], [r2, h]], mat, seg, 1, 1, ao); return this; }
  ball(x, y, z, rx, ry, rz, mat, seg = 12) { const p = []; for (let i = 0; i <= seg / 2; i++) { const a = -Math.PI / 2 + i / (seg / 2) * Math.PI; p.push([Math.cos(a) * rx, Math.sin(a) * ry]); } return this.lathe(x, y, z, p, mat, seg, 1, rz / rx); }
  /** tube through points, r may be a number or per-point array */
  tube(pts, r, mat, seg = 6, closed = false) {
    const L = pts.length, R = (i) => (Array.isArray(r) ? r[i % L] : r), V3 = pts.map((p) => new THREE.Vector3(...p)); let nm = null; const fr = [];
    for (let i = 0; i < L; i++) { const t = (closed ? V3[(i + 1) % L].clone().sub(V3[(i - 1 + L) % L]) : V3[Math.min(L - 1, i + 1)].clone().sub(V3[Math.max(0, i - 1)])).normalize(); if (!nm) { nm = Math.abs(t.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); } nm = nm.clone().addScaledVector(t, -nm.dot(t)).normalize(); fr.push([nm, t.clone().cross(nm)]); }
    let acc = 0; const n2 = closed ? L : L - 1;
    for (let i = 0; i < n2; i++) {
      const i2 = (i + 1) % L, l = V3[i].distanceTo(V3[i2]);
      const V = (k, j, vv) => { const a = j / seg * 6.2832, c = Math.cos(a), s = Math.sin(a), f = fr[k], x = f[0].x * c + f[1].x * s, y = f[0].y * c + f[1].y * s, z = f[0].z * c + f[1].z * s; this.vert(V3[k].x + x * R(k), V3[k].y + y * R(k), V3[k].z + z * R(k), x, y, z, j / seg * 6.28 * Math.max(R(k), .05), vv, mat); };
      for (let j = 0; j < seg; j++) { V(i, j, acc); V(i2, j + 1, acc + l); V(i2, j, acc + l); V(i, j, acc); V(i, j + 1, acc); V(i2, j + 1, acc + l); } acc += l;
    } return this;
  }
  ring(x, y, z, R, r, mat, seg = 24, axis = 'x') { const p = []; for (let i = 0; i < seg; i++) { const a = i / seg * 6.2832, c = Math.cos(a) * R, s = Math.sin(a) * R; p.push(axis === 'x' ? [x, y + c, z + s] : axis === 'y' ? [x + c, y, z + s] : [x + c, y + s, z]); } return this.tube(p, r, mat, 6, true); }
  /** smooth patch: grid[i][j]=[x,y,z], matFn(i,j) per cell */
  patch(g, matFn, flip = false) {
    const I = g.length, J = g[0].length, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const N = g.map((row, i) => row.map((_, j) => { const a = sub(g[Math.min(I - 1, i + 1)][j], g[Math.max(0, i - 1)][j]), b = sub(g[i][Math.min(J - 1, j + 1)], g[i][Math.max(0, j - 1)]); let q = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const l = (Math.hypot(...q) || 1) * (flip ? -1 : 1); return q.map((z) => z / l); }));
    for (let i = 0; i < I - 1; i++) for (let j = 0; j < J - 1; j++) { const m = matFn(i, j); if (!m) continue; const V = (a, b) => this.vert(...g[a][b], ...N[a][b], g[a][b][2], g[a][b][1], m); if (flip) { V(i, j); V(i + 1, j + 1); V(i + 1, j); V(i, j); V(i, j + 1); V(i + 1, j + 1); } else { V(i, j); V(i + 1, j); V(i + 1, j + 1); V(i, j); V(i + 1, j + 1); V(i, j + 1); } }
    return this;
  }
  /** textured sign, centred, facing +z */
  sign(i, x, y, z, w, h, back) {
    const u0 = (i % SIGN_COLS) / SIGN_COLS + .001, u1 = u0 + 1 / SIGN_COLS - .002, v1 = 1 - Math.floor(i / SIGN_COLS) / SIGN_ROWS - .001, v0 = v1 - 1 / SIGN_ROWS + .002, a = w / 2, b = h / 2;
    for (const q of [[-a, -b, u0, v0], [a, -b, u1, v0], [a, b, u1, v1], [-a, -b, u0, v0], [a, b, u1, v1], [-a, b, u0, v1]]) { v.set(x + q[0], y + q[1], z).applyMatrix4(this.M); n.set(0, 0, 1).transformDirection(this.M); this.sp.push(v.x, v.y, v.z); this.sn.push(n.x, n.y, n.z); this.su.push(q[2], q[3]); }
    if (back) this.box(x, y - b, z - .05, w + .06, h, .08, back); return this;
  }
  geo() { if (!this.p.length) return null; const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k); g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('uv', F(this.u, 2)); g.setAttribute('aCol', F(this.c, 3)); g.setAttribute('aMat', F(this.m, 4)); g.computeBoundingSphere(); return g; }
  signGeo() { if (!this.sp.length) return null; const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k); g.setAttribute('position', F(this.sp, 3)); g.setAttribute('normal', F(this.sn, 3)); g.setAttribute('uv', F(this.su, 2)); g.computeBoundingSphere(); return g; }
}
/** instanced pool with a growing count and optional vec3 paint attribute */
export class Pool {
  constructor(scene, geo, mat, max, { paint = false, cast = true, receive = true } = {}) {
    this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.castShadow = cast; this.mesh.receiveShadow = receive; this.mesh.count = 0; this.max = max; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (paint) { this.paint = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.paint.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iPaint', this.paint); }
    scene.add(this.mesh);
  }
  reset() { this.n = 0; }
  add(m, c) { if (this.n >= this.max) return -1; m.toArray(this.mesh.instanceMatrix.array, this.n * 16); if (c && this.paint) this.paint.array.set(c, this.n * 3); return this.n++; }
  flush() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = true; if (this.paint) this.paint.needsUpdate = true; }
}
