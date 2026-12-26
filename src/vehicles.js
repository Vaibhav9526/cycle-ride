// Traffic: photographed vehicles turned into 3D (assets/hull.py) with spinning wheels, riders and lights. Keep left!
import * as THREE from 'three';
import { Builder, M, Pool } from './kit.js';
import { uber, U } from './env.js';
import { mesh, PROJ_V, PROJ_V2, PROJ_F, BUMP_F } from './assets.js';
import { randomLook } from './people.js';
import { cycleLite } from './bike.js';
import { at, pos, surfaceY, halfWidth, zoneAt, rng, clamp, damp, LENGTH, ZONES, lerp, curvature } from './core.js';
const W3 = [[.62, .62, .61], [.62, .62, .61], [.30, .32, .35], [.42, .04, .03], [.05, .09, .22], [.33, .33, .33], [.10, .105, .11]];
// real meshes from assets/blender; seats are rider positions, right-hand drive
const drv = (x, y, z) => [{ x, y, z, clip: 'drive' }];
const DEF = {
  hatch: { pal: W3, seats: drv(-.36, .22, .0) }, suv: { pal: [[.62, .62, .6], [.62, .62, .6], [.16, .17, .18], [.30, .03, .025], [.05, .07, .12]], seats: drv(-.38, .46, .03) }, truck: { pal: [[.45, .08, .01], [.42, .20, .02], [.05, .13, .30], [.30, .03, .02]], seats: drv(-.62, 1.18, 2.6) }, bus: { pal: [[.6, .56, .42], [.55, .57, .6], [.10, .28, .22]], seats: drv(-.62, 1.02, 3.68) },
  auto: { pal: [[.72, .32, .02], [.72, .32, .02], [.08, .22, .07]], seats: [{ x: 0, y: .42, z: .18, clip: 'drive' }, { x: .24, y: .19, z: -.74, clip: 'sit', p: .6 }, { x: -.24, y: .19, z: -.74, clip: 'sit', p: .5 }] }, pickup: { pal: [[.6, .59, .55], [.6, .59, .55], [.30, .04, .03]], seats: drv(-.33, .45, .84) }, tractor: { pal: [[.40, .02, .012], [.04, .10, .30], [.05, .22, .06]], seats: [{ x: 0, y: .60, z: -.64, clip: 'drive' }] },
  scooty: { two: 1, pal: [[.10, .16, .24], [.40, .03, .03], [.6, .6, .58], [.02, .02, .025], [.35, .12, .22]], seats: [{ x: 0, y: .0, z: -.20, clip: 'scooter' }, { x: 0, y: .0, z: -.56, clip: 'pillion', p: .4 }] }, moto: { two: 1, pal: [[.012, .013, .015], [.012, .013, .015], [.30, .015, .015], [.02, .04, .16]], seats: [{ x: 0, y: .04, z: -.20, clip: 'moto' }, { x: 0, y: .03, z: -.55, clip: 'pillion', p: .3 }, { x: 0, y: .03, z: -.54, clip: 'side', p: .35, saree: 1 }] },
  cycle: { two: 1, len: 1.75, wid: .6, bike: 1, pal: [[.35, .38, .42], [.08, .16, .36], [.5, .06, .05], [.05, .22, .12]], seats: [{ x: 0, y: 0, z: 0, clip: 'cycle' }] } };
export const KINDS = Object.keys(DEF);
export function photoMat(map, { rough = .38, animal = false, spin = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: rough, side: spin ? THREE.DoubleSide : THREE.FrontSide });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uPhoto: { value: map } });
    const sp = spin ? 'attribute vec3 aWh; attribute float iRoll; vec3 roll(vec3 p,float k){ float a=iRoll/aWh.z; float c=cos(a),s=sin(a); vec2 q=p.zy-aWh.xy*k; return vec3(p.x,aWh.y*k+q.y*c-q.x*s,aWh.x*k+q.x*c+q.y*s); }' : '';
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n#define PW 4.\n#define SIDEY .6\n${PROJ_V}${sp} attribute vec3 iPaint; varying vec3 vPa;`).replace('#include <begin_vertex>', `vec3 transformed=${spin ? 'roll(position,1.)' : 'position'}; vPa=iPaint; ${PROJ_V2}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${PROJ_F}${BUMP_F} varying vec3 vPa; float gL,gDk;`).replace('#include <color_fragment>', `vec3 ph=photo(); gL=sqrt(dot(ph,vec3(.3,.59,.11))); float mx=max(ph.r,max(ph.g,ph.b)),mn=min(ph.r,min(ph.g,ph.b)); float pm=${animal ? '1.' : '(1.-smoothstep(.18,.4,(mx-mn)/max(mx,.01)))*smoothstep(.22,.42,mx)'}; gDk=1.-smoothstep(.03,.10,mx); diffuseColor.rgb=ph*mix(vec3(1.),vPa,pm);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=${animal ? '.9' : 'mix(roughness,.62,gDk)'};`).replace('#include <normal_fragment_maps>', `normal=bumpP(-vViewPosition,normal,gL,${animal ? '.03' : '.012'});`); };
  m.customProgramCacheKey = () => 'photo' + animal + spin; return m;
}

const MIX = { // weights and density (vehicles per 100 m)
  city: [2.6, { scooty: 6, moto: 6, auto: 3, hatch: 3, suv: 1.5, cycle: 2, pickup: 1, bus: .4 }], ghat: [1.7, { scooty: 5, moto: 5, auto: 2, hatch: 2, suv: 1, cycle: 2, pickup: 1, bus: .5 }],
  farm: [.75, { moto: 4, scooty: 2, cycle: 2, hatch: 1.4, suv: 1, tractor: 1.4, truck: .6, pickup: 1, bus: .5 }], town: [1.6, { moto: 5, scooty: 5, cycle: 3, auto: 2, hatch: 2, suv: 1, tractor: .8, pickup: 1 }],
  village: [.4, { cycle: 5, moto: 2.5, tractor: 1 }], rough: [.08, { cycle: 1 }], empty: [0, { moto: 1 }], highway: [2.0, { truck: 5, bus: 1.6, hatch: 5, suv: 4, moto: 2.5, pickup: 1 }], hill: [.35, { moto: 3, suv: 2, hatch: 1 }] };
const SPD = { scooty: 9, moto: 10.5, auto: 8, hatch: 11, suv: 12, truck: 9.5, bus: 10, pickup: 9.5, tractor: 5, cycle: 3.7 };

export class Vehicles {
  static async create(scene, people) {
    const v = new Vehicles(); v.people = people; v.def = {}; const u = uber(), max = { scooty: 34, moto: 34, cycle: 30, hatch: 20, suv: 16, auto: 16, truck: 16, bus: 8, pickup: 10, tractor: 8 };
    const solid = uber({ paint: true, ao: true }), gl = uber({ paint: true, ao: true, glass: true });
    await Promise.all(KINDS.map(async (k) => { const D = v.def[k] = { ...DEF[k] }; D.col = D.pal;
      if (D.bike) { const [body, wh] = cycleLite(); D.pools = [new Pool(scene, body, uber({ paint: true }), max[k], { paint: true })]; D.wh = new Pool(scene, wh, u, max[k] * 2); return; }
      const m = await mesh(k); D.len = m.L; D.wid = m.W; const cap = [2, 7, max[k]]; const mk = (P, n, w) => P.map((l, i) => { const mm = w ? [1, 2, 2][i] : i, q = P[mm]; return { solid: q.solid && new Pool(scene, q.solid, solid, n[i], { paint: true, cast: i < 2 || !w }), glass: q.glass && i < 2 ? new Pool(scene, q.glass, gl, n[i], { paint: true, cast: false }) : null }; }); D.lod = mk(m.parts[0], cap); D.wheels = m.parts.slice(1).map((P, i) => ({ c: m.wheels[i], lod: mk(P.map((l) => ({ solid: l.solid?.clone() })), cap, true) })); D.pools = [...D.lod, ...D.wheels.flatMap((w) => w.lod)].flatMap((q) => [q.solid, q.glass]).filter(Boolean); }));
    v.list = []; v.r = rng(4242); v.m = new THREE.Matrix4(); v.m2 = new THREE.Matrix4(); v.m3 = new THREE.Matrix4(); v.q = new THREE.Quaternion(); v.e = new THREE.Euler(0, 0, 0, 'YXZ'); v.obst = []; return v;
  }
  spec(k, r = this.r) { const d = this.def[k], c = r.pick(d.col), rid = d.seats.filter((s) => s.p === undefined || r() < s.p).map((s) => ({ s, look: randomLook(r, s.saree || (s.clip === 'pillion' && r() < .3) ? 'saree' : r() < .8 ? 'shirt' : 'kurta') })); if (rid.some((q) => q.s.saree)) for (let i = rid.length - 1; i > 0; i--) if (rid[i].s.clip === 'pillion') rid.splice(i, 1); return { k, c, rid }; }
  spawn(ps, far) {
    const r = this.r, ds = (r() < .55 ? 1 : -1) * (far ? r.r(170, 430) : r.r(25, 420)), s = ps + ds; if (s < 6 || s > LENGTH - 90) return; const z = zoneAt(s).id, [den, mix] = MIX[z]; if (r() > den / 2.6) return;
    let t = r() * Object.values(mix).reduce((a, b) => a + b), k; for (k in mix) if ((t -= mix[k]) < 0) break; const dir = r() < .5 ? 1 : -1; if (this.list.some((v) => v.dir === dir && Math.abs(v.s - s) < 14)) return;
    const lane = z === 'highway' ? ((SPD[k] < 10.2 || r() < .4) ? .74 : .42) : 0; this.list.push({ ...this.spec(k), s, dir, v: SPD[k] * r.r(.8, 1.1), vm: SPD[k] * r.r(.82, 1.12), lat: null, lane, ph: r() * 6, roll: 0, seed: r() });
  }
  update(dt, pl, cam) {
    const zone = zoneAt(pl.s), want = Math.round(MIX[zone.id][0] * 13 * (this.density ?? 1)); if (!this.init) { this.init = 1; for (let i = 0; i < 200 && this.list.length < want; i++) this.spawn(pl.s, false); }
    if (this.list.length < want + 6) for (let i = 0; i < 2; i++) this.spawn(pl.s, true);
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) { const v = L[i], d = Math.abs(v.s - pl.s), z = zoneAt(v.s).id; if (d > 460 || v.s < 3 || v.s > LENGTH - 70 || (z === 'empty' || z === 'rough' && !this.def[v.k].two) && d > 130) L.splice(i, 1); }
    this.near = null; let nd = 1e9;
    for (const v of L) {
      const D = this.def[v.k], hw = halfWidth(v.s), z = zoneAt(v.s).id; let vm = v.vm * (z === 'village' ? .55 : z === 'rough' ? .5 : z === 'city' ? .75 : z === 'town' ? .7 : z === 'highway' ? 1.45 : 1); vm *= 1 - clamp(Math.abs(curvature(v.s)) * 14, 0, .5); if (v.k === 'cycle') vm = Math.min(vm, 4.6);
      const base = -v.dir * (z === 'highway' ? (v.lane || .74) * hw : D.two ? hw * (.45 + v.seed * .22) : Math.max(hw * .48, Math.min(D.wid * .5 + .15, hw * .6))); if (v.lat === null) v.lat = base; let tgt = base, gap = 1e9, sp = 0;
      const see = (os, olat, ov, olen, owid) => { const g = (os - v.s) * v.dir - (olen + D.len) / 2; if (g < -1 || g > 30) return; if (Math.abs(olat - v.lat) < (owid + D.wid) / 2 + .35 || Math.abs(olat - base) < (owid + D.wid) / 2 + .35) { if (g < gap) { gap = g; sp = ov; v.blk = olat; v.bw = owid; } } };
      see(pl.s, pl.lat, pl.v * pl.dir * v.dir, 1.8, .8); for (const o of L) if (o !== v && Math.abs(o.s - v.s) < 45) see(o.s, o.lat, o.v * o.dir * v.dir, this.def[o.k].len, this.def[o.k].wid); for (const o of this.obst) if (Math.abs(o.s - v.s) < 40) see(o.s, o.lat, 0, 1.6, 1.4);
      if (gap < 26 && sp < vm * .92) { // swing out to the right if the oncoming side is clear
        const pass = v.blk + v.dir * ((v.bw + D.wid) / 2 + .7); const clear = !L.some((o) => o !== v && o.dir !== v.dir && (o.s - v.s) * v.dir > -6 && (o.s - v.s) * v.dir < 70 && Math.abs(o.lat - pass) < 2.4) && !(pl.dir !== v.dir && (pl.s - v.s) * v.dir > 0 && Math.abs(pl.s - v.s) < 50 && Math.abs(pl.lat - pass) < 2) && pass * v.dir < hw - D.wid * .4; if (clear) tgt = pass; if (!clear || Math.abs(v.lat - v.blk) < (v.bw + D.wid) / 2 + .2) vm = Math.min(vm, Math.max(0, sp + (gap - 2.5) * .55)); if (gap < 1.2) vm = 0; }
      v.v += clamp(vm - v.v, -5.5 * dt, 1.6 * dt); const ol = v.lat; v.lat = damp(v.lat, tgt, .9 * clamp(v.v / 5, .0, 1), dt); v.s += v.v * v.dir * dt; v.ph += v.v * dt;
      const f = pos(v.s, v.lat, this.f ||= {}), yaw = Math.atan2(f.tx * v.dir, f.tz * v.dir) - clamp((v.lat - ol) / Math.max(dt, .001) / Math.max(v.v, 2) * v.dir, -.35, .35), y = surfaceY(v.s, v.lat, f.x, f.z), h = D.len * .32, ya = surfaceY(clamp(v.s + h * v.dir, 0, LENGTH), v.lat, f.x + f.tx * h * v.dir, f.z + f.tz * h * v.dir), yb = surfaceY(clamp(v.s - h * v.dir, 0, LENGTH), v.lat, f.x - f.tx * h * v.dir, f.z - f.tz * h * v.dir);
      v.x = f.x; v.z = f.z; v.y = y; v.roll = damp(v.roll, D.two ? clamp(curvature(v.s) * v.v * v.v / 9 * v.dir, -.4, .4) : 0, 4, dt); this.e.set(-Math.atan2(ya - yb, 2 * h), yaw, v.roll); this.m.compose(new THREE.Vector3(f.x, (ya + yb) / 2 * .5 + y * .5, f.z), this.q.setFromEuler(this.e), new THREE.Vector3(1, 1, 1)); v.m = (v.m || new THREE.Matrix4()).copy(this.m);
      const d = Math.hypot(f.x - pl.x, f.z - pl.z); if (d < nd) { nd = d; this.near = v; this.nearD = d; } v.d = d;
    }
  }
  begin(cam) { this.cam = cam; for (const k of KINDS) { const D = this.def[k]; D.pools.forEach((p) => p.reset()); D.wh?.reset(); } }
  draw(v, m, t = 0, on = true) {
    const D = this.def[v.k], e = m.elements, d = Math.hypot(e[12] - this.cam.x, e[14] - this.cam.z);
    if (D.bike) { D.pools[0].add(m, v.c); for (const z of [.584, -.545]) { this.e.set((v.ph || 0) / .335, 0, 0); this.m2.compose(new THREE.Vector3(0, .335, z), this.q.setFromEuler(this.e), new THREE.Vector3(1, 1, 1)); D.wh.add(this.m3.multiplyMatrices(m, this.m2)); } }
    else { let l = d < 11 ? 0 : d < 48 ? 1 : 2; while (l < 2 && D.lod[l].solid.n >= D.lod[l].solid.max) l++; if (D.lod[l].solid.add(m, v.c) < 0) return; D.lod[l].glass?.add(m, v.c); for (const w of D.wheels) { const [x, y, z, r] = w.c; this.m2.makeRotationX((v.ph || 0) / r).setPosition(x, y, z); this.m3.makeTranslation(-x, -y, -z); this.m2.multiply(this.m3); w.lod[l].solid.add(this.m3.multiplyMatrices(m, this.m2), v.c); } }
    if (d > 130) return;
    for (const r of v.rid) { this.m2.makeTranslation(r.s.x, r.s.y, r.s.z); this.people.add(r.look, this.m3.multiplyMatrices(m, this.m2), r.s.clip, r.s.clip === 'cycle' ? (v.ph || 0) / 5.2 : t * .2 + (v.seed || 0)); }
  }
  end(t) { for (const v of this.list) if (v.m) this.draw(v, v.m, t); for (const k of KINDS) { const D = this.def[k]; D.pools.forEach((p) => p.flush()); D.wh?.flush(); } }
}
