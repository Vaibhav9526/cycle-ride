// Vegetation: branch skeletons dressed with photographed sprigs near the rider, photographed whole trees beyond.
import * as THREE from 'three';
import { Builder, M, Pool } from './kit.js';
import { rng, noise, clamp, halfWidth, dirtness, nearest, groundY, sideRoadDist, riverDist, zoneAt, onBridge } from './core.js';
import { U, uber } from './env.js';
import { tex } from './assets.js';
const bark = M('#5a4636', 'bark', .95), barkP = M('#7b7064', 'bark', .92), V = (x, y, z) => new THREE.Vector3(x, y, z);
const CELL = { neem: 0, mango: 1, peepal: 2, palm: 3, acacia: 4, cneem: 5, cmango: 6, cbanyan: 7, csal: 8 };
class Cards {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  /** stem at `o`, growing along `dir`, width/height size ; bend droops the tip */
  card(o, dir, size, cell, centre, tint, r, { centred = false, seg = 1, bend = 0, roll = r.r(0, 6.283), asp = 1 } = {}) {
    const Y = dir.clone().normalize(), X = V(0, 1, 0).cross(Y); if (X.lengthSq() < .01) X.set(1, 0, 0); X.normalize().applyAxisAngle(Y, roll); const palm = cell === CELL.palm, cx = (cell % 3) * 680 / 2048, cy = Math.floor(cell / 3) * 680 / 2048, S = 676 / 2048, b0 = this.p.length / 3;
    for (let k = 0; k <= seg; k++) for (const e of [-.5, .5]) { const t = k / seg, a = centred ? t - .5 : t, v = o.clone().addScaledVector(Y, a * size).addScaledVector(X, e * size * asp); v.y -= bend * t * t * size; const n = v.clone().sub(centre).normalize(); n.y += .2; n.normalize(); const ao = clamp(.38 + v.distanceTo(centre) * tint[3], .32, 1.1); this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); const s = e + .5; palm ? this.u.push(cx + t * S, cy + s * S) : this.u.push(cx + s * S + .001, cy + (1 - t) * S); this.c.push(tint[0] * ao, tint[1] * ao, tint[2] * ao); }
    for (let k = 0; k < seg; k++) { const q = b0 + k * 2; this.i.push(q, q + 1, q + 3, q, q + 3, q + 2); }
  }
  geo() { const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k); g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('uv', F(this.u, 2)); g.setAttribute('aTint', F(this.c, 3)); g.setIndex(this.i); return g; }
}
function broad(seed, o) {
  const r = rng(seed), B = new Builder(), L = new Cards(), tips = [];
  const grow = (p, d, len, rad, lv) => {
    const n = lv === 0 ? 7 : lv < 3 ? 5 : 3, pts = [p.toArray()], rs = [rad]; let q = p.clone(); const dir = d.clone();
    for (let i = 1; i <= n; i++) { dir.add(V(r.r(-1, 1), r.r(-.5, 1) * o.up - (lv > 1 ? o.droop : 0), r.r(-1, 1)).multiplyScalar(o.wig * (lv ? 1.2 : .6))).normalize(); q = q.clone().addScaledVector(dir, len / n); pts.push(q.toArray()); rs.push(Math.max(.006, rad * (1 - i / n * .5))); if (lv >= o.lv - 1 && i > 0) tips.push([q.clone(), dir.clone(), lv]); }
    B.tube(pts, rs, o.bark || bark, [14, 8, 6, 4, 3][lv]);
    if (lv < o.lv) { const k = o.br[lv], a0 = r.r(0, 6.28); for (let i = 0; i < k; i++) { const a = a0 + i / k * 6.283 + r.r(-.45, .45), t = lv === 0 ? r.r(o.fork, 1) : r.r(.35, 1), pi = Math.min(n, Math.max(1, Math.round(t * n))), sp = o.spread[lv] * r.r(.8, 1.15); grow(V(...pts[pi]), V(Math.cos(a) * sp, 1 - sp * .62, Math.sin(a) * sp).addScaledVector(dir, .45).normalize(), len * o.sh[lv] * r.r(.75, 1.2), rs[pi] * .66, lv + 1); } }
  };
  if (o.flare) for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + r.r(-.2, .2), f = o.rad * r.r(1.6, 2.4); B.tube([[Math.cos(a) * f, -.3, Math.sin(a) * f], [Math.cos(a) * o.rad * 1.05, .3, Math.sin(a) * o.rad * 1.05], [Math.cos(a) * o.rad * .7, 1.6, Math.sin(a) * o.rad * .7], [Math.cos(a) * o.rad * .4, o.h, Math.sin(a) * o.rad * .4]], [o.rad * .2, o.rad * .34, o.rad * .36, o.rad * .3], bark, 7); }
  grow(V(0, -.25, 0), V(r.r(-.1, .1), 1, r.r(-.1, .1)).normalize(), o.h, o.rad, 0);
  const c = tips.reduce((a, b) => a.add(b[0]), V(0, 0, 0)).multiplyScalar(1 / tips.length), ext = Math.max(...tips.map((t) => t[0].distanceTo(c))); c.y -= ext * .25;
  for (const [t, d] of tips) for (let i = 0; i < o.per; i++) { const k = r.r(.78, 1.16), dd = d.clone().multiplyScalar(.6).add(V(r.r(-1, 1), r.r(-.7, .6) - o.droop, r.r(-1, 1))).normalize(); L.card(t.clone().addScaledVector(dd, -.1), dd, o.size * r.r(.75, 1.25), o.cell, c, [o.tint[0] * k, o.tint[1] * k, o.tint[2] * k * r.r(.8, 1.1), .72 / ext], r, { bend: o.droop * .5 }); }
  for (let i = 0; i < o.clumps; i++) { const [t] = r.pick(tips), k = r.r(.8, 1.1); L.card(t.clone().lerp(c, r.r(0, .3)), V(r.r(-.5, .5), 1, r.r(-.5, .5)), o.csize * r.r(.8, 1.2), o.ccell, c, [o.tint[0] * k, o.tint[1] * k, o.tint[2] * k, .7 / ext], r, { centred: true }); }
  if (o.aerial) for (let i = 0; i < 34; i++) { const [t] = r.pick(tips), y = t.y; if (y < 2.4) continue; const x = t.x * .72, z = t.z * .72, g = r() < .45, e = g ? -.1 : y * r.r(.25, .6); B.tube([[x, y, z], [x + r.r(-.12, .12), (y + e) * .55, z + r.r(-.1, .1)], [x + r.r(-.08, .08), e, z]], g ? [.035, .05, .06] : [.016, .012, .006], bark, 5); }
  return [B.geo(), L.geo()];
}
function coco(seed) { // coconut palm from real fronds
  const r = rng(seed), B = new Builder(), L = new Cards(), h = 9, pts = [], rs = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push([1.3 * t * t, h * t - .2, .35 * t * t]); rs.push(.17 * (1 - t * .35) * (i === 0 ? 1.7 : 1) + (i & 1 ? .006 : 0)); } B.tube(pts, rs, barkP, 12);
  const top = V(...pts[14]); for (let i = 0; i < 7; i++) B.ball(top.x + Math.cos(i * .9) * .26, top.y - .28, top.z + Math.sin(i * .9) * .26, .12, .15, .12, M(i % 2 ? '#75802f' : '#80602c', 'none', .55), 10);
  for (let i = 0; i < 30; i++) { const a = i * 2.39996, e = 1.15 - (i / 30) * 1.75, d = V(Math.cos(a), e, Math.sin(a)).normalize(), k = r.r(.8, 1.1), old = i > 26; for (const ro of [.55, -.55]) L.card(top.clone().addScaledVector(d, .1), d, r.r(3.2, 4.1), CELL.palm, top.clone().add(V(0, -1.5, 0)), old ? [1.3, .85, .5, .3] : [.72 * k, .78 * k, .55 * k, .3], r, { seg: 6, bend: .34 + i * .010, roll: Math.PI / 2 * 0 + ro, asp: .72 }); }
  return [B.geo(), L.geo()];
}
const LITK = (cut) => `{ vec3 Vv=normalize(vViewPosition); vec3 Ls=normalize((viewMatrix*vec4(uSun,0.)).xyz); float b=pow(max(dot(-Vv,Ls),0.),3.); float wr=.5+.5*dot(-normal,Ls);
  #if NUM_DIR_LIGHTS > 0
  float vis=${cut ? '.55' : '1.'};
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  vis=.12+.88*getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowIntensity,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
  #endif
  outgoingLight+=diffuseColor.rgb*vec3(.62,1.25,.35)*directionalLights[0].color*(b*.30+.05)*wr*vis;
  #endif
  }\n#include <opaque_fragment>`;
const SHARP = '{ float w=max(fwidth(diffuseColor.a),.0001); diffuseColor.a=clamp((diffuseColor.a-.42)/w+.5,0.,1.); if(diffuseColor.a<.02) discard; }';
const NOFLIP = 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;';
function leafMat(map) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: .4, side: THREE.DoubleSide, roughness: .62, alphaToCoverage: true });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uTime: U.uTime, uWind: U.uWind, uSun: U.uSun });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aTint; varying vec3 vT; uniform float uTime,uWind;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vT=aTint; { vec3 o=vec3(instanceMatrix[3]); float ph=o.x*.31+o.z*.27; float a=.009*transformed.y; transformed.x+=(sin(uTime*1.1+ph)*a+sin(uTime*2.7+ph*3.+position.y*1.7+position.x*2.)*.035)*uWind; transformed.z+=(cos(uTime*.9+ph)*a+sin(uTime*3.1+position.x*2.2+position.z)*.025)*uWind; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vT; uniform vec3 uSun;').replace('#include <color_fragment>', 'diffuseColor.rgb*=vT;').replace('#include <alphatest_fragment>', SHARP).replace('#include <normal_fragment_begin>', NOFLIP).replace('#include <opaque_fragment>', LITK(false)); };
  return [m, new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .42, side: THREE.DoubleSide })];
}
// camera-facing photographs with a rounded normal so they take the same light as the 3D trees
function cardMat(map, tint) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: .4, side: THREE.DoubleSide, roughness: .8, alphaToCoverage: true });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uTime: U.uTime, uSun: U.uSun });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ; varying vec3 vVar; uniform float uTime;').replace('#include <beginnormal_vertex>', 'vec3 iO=vec3(instanceMatrix[3]); vec2 fc=normalize(cameraPosition.xz-iO.xz+1e-4); vec3 bR=vec3(fc.y,0.,-fc.x); vec3 bN=normalize(vec3(fc.x,0.,fc.y)*.55+bR*(uv.x-.5)*1.9+vec3(0.,(.6-uv.y)*1.1+.15,0.)); vec3 objectNormal=bN;')
      .replace('#include <begin_vertex>', 'float iS=length(vec3(instanceMatrix[1])); float fl=fract(iO.x*.37+iO.z*.11)>.5?-1.:1.; vec3 transformed=vec3(0.); vQ=uv; vVar=vec3(.86+.28*fract(iO.x*.713),.88+.2*fract(iO.z*.517),.8+.3*fract(iO.x*.31)); vec3 wp=bR*position.x*fl+vec3(0.,position.y,0.); wp.x+=sin(uTime*.9+iO.x)*.006*position.y;')
      .replace('#include <project_vertex>', 'vec4 mvPosition=viewMatrix*vec4(iO+wp*iS,1.); gl_Position=projectionMatrix*mvPosition;').replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal=normalize((viewMatrix*vec4(bN,0.)).xyz);').replace('#include <worldpos_vertex>', 'vec4 worldPosition=vec4(iO+wp*iS,1.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vVar; varying vec2 vQ; uniform vec3 uSun;').replace('#include <color_fragment>', `diffuseColor.rgb*=vec3(${tint.join(',')})*vVar*mix(.55,1.,smoothstep(1.,.25,vQ.y));`).replace('#include <alphatest_fragment>', SHARP).replace('#include <normal_fragment_begin>', NOFLIP).replace('#include <opaque_fragment>', LITK(true)); };
  m.customProgramCacheKey = () => 'card' + tint.join(); return m;
}
const quad = (w, h, y0 = 0, u0 = 0, u1 = 1) => { const g = new THREE.BufferGeometry(), a = w / 2; g.setAttribute('position', new THREE.Float32BufferAttribute([-a, y0, 0, a, y0, 0, a, h, 0, -a, h, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, 1, u1, 1, u1, 0, u0, 0], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
// photo height (m), aspect, tint
const PH = { neem: [9.5, .646, [.60, .62, .5]], mango: [8.5, 1.052, [.72, .72, .6]], banyan: [12, 1.587, [.6, .62, .5]], palm: [13, .379, [.72, .72, .62]], babool: [6.5, 1.113, [.72, .7, .6]], sal: [14, .446, [.66, .64, .5]] };
export const TREES = ['neem', 'mango', 'banyan', 'coco', 'palm', 'babool', 'sal', 'bush', 'bush2'];
export class Flora {
  static async create(scene) {
    const f = new Flora(), ks = Object.keys(PH), [lv, tf, bs, ...tr] = await Promise.all(['leaves', 'tufts', 't_bush', ...ks.map((k) => 't_' + k)].map((n) => tex(`tex/${n}.webp`))); const [lm, ld] = leafMat(lv), bm = uber(); f.pools = {}; f.near = 34; f.far = {};
    const D = {
      neem: () => broad(11, { h: 3.4, rad: .24, lv: 3, br: [5, 4, 3], spread: [.72, .85, .95], sh: [.92, .62, .55], wig: .17, up: .5, fork: .6, droop: .22, size: 1.05, cell: CELL.neem, per: 3, clumps: 70, csize: 1.9, ccell: CELL.cneem, tint: [.44, .58, .36] }),
      mango: () => broad(23, { h: 2.4, rad: .33, lv: 3, br: [6, 4, 3], spread: [.95, .9, .95], sh: [1.05, .62, .5], wig: .14, up: .4, fork: .65, droop: .12, size: 1.0, cell: CELL.mango, per: 3, clumps: 130, csize: 2.0, ccell: CELL.cmango, tint: [.46, .60, .40] }),
      banyan: () => broad(37, { h: 3.0, rad: .8, lv: 3, br: [8, 5, 3], spread: [1.15, 1.0, .95], sh: [1.75, .6, .5], wig: .17, up: .28, fork: .7, droop: .05, size: 1.15, cell: CELL.peepal, per: 3, clumps: 240, csize: 2.5, ccell: CELL.cbanyan, tint: [.40, .54, .32], flare: 1, aerial: 1 }),
      coco: () => coco(5),
      babool: () => broad(61, { h: 2.0, rad: .15, lv: 3, br: [4, 4, 4], spread: [.8, 1.05, 1.1], sh: [1.1, .72, .5], wig: .3, up: .3, fork: .5, droop: 0, size: .95, cell: CELL.acacia, per: 3, clumps: 0, csize: 1, ccell: CELL.acacia, tint: [.6, .62, .44] }),
      sal: () => broad(53, { h: 8.5, rad: .2, lv: 3, br: [9, 4, 2], spread: [.62, .85, .95], sh: [.30, .6, .55], wig: .1, up: .8, fork: .42, droop: .05, size: 1.0, cell: CELL.peepal, per: 3, clumps: 60, csize: 1.9, ccell: CELL.csal, tint: [.46, .56, .34] }) };
    for (const k in D) { const [b, l] = D[k](); f.pools[k] = [new Pool(scene, b, bm, 60), new Pool(scene, l, lm, 60)]; f.pools[k][1].mesh.customDepthMaterial = ld; }
    ks.forEach((k, i) => { const [h, a, t] = PH[k]; f.far[k] = new Pool(scene, quad(h * a, h, -.08), cardMat(tr[i], t), 900, { cast: false }); }); f.far.coco = f.far.palm; f.far.bush = new Pool(scene, quad(2.1, 2.1, -.06, 0, .5), cardMat(bs, [.62, .62, .5]), 700, { cast: false }); f.far.bush2 = new Pool(scene, quad(1.9, 1.9, -.06, .5, 1), cardMat(bs, [.7, .62, .46]), 700, { cast: false });
    f.grass = new Grass(scene, tf); return f;
  }
  rebuild(lists, px, pz) {
    const all = new Set([...Object.values(this.pools).flat(), ...Object.values(this.far)]); all.forEach((q) => q.reset());
    for (const L of lists) for (const t of L) { const d = Math.hypot(t.x - px, t.z - pz); if (t.k.startsWith('bush') && d > 280) continue; if (d < this.near && this.pools[t.k]) for (const q of this.pools[t.k]) q.add(t.m); else this.far[t.k].add(t.m); }
    all.forEach((q) => q.flush());
  }
}
const FIELD = 36;
/** paddy plots, shared with the ground colouring. t: 0 stubble 1 standing paddy 2 green winter crop 3 ploughed */
export function plot(x, z) { const a = .32, u = x * Math.cos(a) + z * Math.sin(a), v = -x * Math.sin(a) + z * Math.cos(a), row = Math.floor(v / (FIELD * .7)), uo = u + row * 13.7, c = Math.floor(uo / FIELD), fu = uo / FIELD - c, fv = v / (FIELD * .7) - row; const h = noise(c * 7.31 + .5, row * 5.17 + .5); return { t: h < .44 ? 0 : h < .66 ? 1 : h < .84 ? 2 : 3, bund: Math.min(fu * FIELD, (1 - fu) * FIELD, fv * FIELD * .7, (1 - fv) * FIELD * .7), h }; }
class Grass {
  constructor(scene, map) {
    const r = rng(8), P = [], N = [], Q = [], I = []; for (let i = 0; i < 6; i++) { const a = r.r(0, 6.28), d = Math.sqrt(r()) * .42, x = Math.cos(a) * d, z = Math.sin(a) * d, t = r.r(0, 3.14), h = r.r(.7, 1.12), w = h * 1.333 / 2, c = i % 4, X = Math.cos(t) * w, Z = Math.sin(t) * w, tl = r.r(-.12, .12), b = P.length / 3; for (const [e, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(x + X * e + tl * y, y * h, z + Z * e + tl * y); N.push(x * .8, 1, z * .8); Q.push((c + (e + 1) / 2 * .98 + .01) / 4, y ? .015 : .995); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2)); g.setIndex(I);
    this.G = 144; this.S = .56; const n = this.G * this.G; this.tint = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('iTint', this.tint);
    const m = new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: .85, alphaTest: .4, alphaToCoverage: true });
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uTime: U.uTime, uSun: U.uSun, uPlayer: U.uPlayer, uWind: U.uWind });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iTint; varying vec3 vT; varying float vH; varying vec2 vG; uniform float uTime,uWind; uniform vec3 uPlayer;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vT=iTint.rgb; vH=position.y; vG=vec2(uv.x,(uv.y+iTint.w)*.25); { vec3 o=vec3(instanceMatrix[3]); float g=sin(uTime*1.3+o.x*.21+o.z*.13)*.5+sin(uTime*2.9+o.x*.7)*.2; transformed.xz+=vec2(.13,.07)*g*position.y*position.y*uWind; float d=distance(o.xz,uPlayer.xz); transformed*=1.-smoothstep(30.,39.5,d); }');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vT; varying float vH; varying vec2 vG; uniform vec3 uSun;').replace('#include <map_fragment>', 'diffuseColor=texture2D(map,vG); diffuseColor.rgb*=vT*(.35+.75*vH);').replace('#include <color_fragment>', '').replace('#include <alphatest_fragment>', SHARP).replace('#include <normal_fragment_begin>', NOFLIP).replace('#include <opaque_fragment>', LITK(false)); };
    this.mesh = new THREE.InstancedMesh(g, m, n); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; scene.add(this.mesh); this.cell = new Int32Array(n * 2).fill(1 << 30); this.nr = {};
  }
  update(px, pz, budget = 900) {
    const { G, S } = this, cx = Math.floor(px / S), cz = Math.floor(pz / S), a = this.mesh.instanceMatrix.array; let ch = 0; if (cx === this.lx && cz === this.lz && !this.pending) return; this.lx = cx; this.lz = cz; this.pending = false;
    for (let j = 0; j < G && !this.pending; j++) for (let i = 0; i < G; i++) { const gx = cx + ((i - cx % G + G * 1.5) % G + G) % G - G / 2, gz = cz + ((j - cz % G + G * 1.5) % G + G) % G - G / 2, k = j * G + i; if (this.cell[k * 2] === gx && this.cell[k * 2 + 1] === gz) continue; if (ch >= budget) { this.pending = true; break; } ch++; this.cell[k * 2] = gx; this.cell[k * 2 + 1] = gz; this.place(k, gx, gz, a); }
    if (ch) { this.mesh.instanceMatrix.needsUpdate = true; this.tint.needsUpdate = true; }
  }
  place(k, gx, gz, a) {
    const S = this.S, x = (gx + noise(gx * 3.7, gz * 2.9) * 1.3 - .65) * S, z = (gz + noise(gx * 1.9 + 50, gz * 4.3) * 1.3 - .65) * S, o = k * 16; a.fill(0, o, o + 16); a[o + 15] = 1; a[o + 12] = x; a[o + 14] = z; a[o + 13] = -50;
    const n = nearest(x, z, this.nr, 2), hw = halfWidth(n.s), zn = zoneAt(n.s).id, e = n.d - hw, dirt = dirtness(n.s), urban = zn === 'city' || zn === 'town' || zn === 'ghat'; let h = 0, row = 0, c = [1, 1, 1]; const nz = noise(x * .11, z * .11), nf = noise(x * .7 + 9, z * .7), ns = noise(gx * .93, gz * 1.17), mid = dirt > .5 && n.d < .34 && nf > .42;
    if ((e < (urban ? 4.5 : .35 + nf * .5) || sideRoadDist(x, z) < .8 || onBridge(n.s) && n.d < 9) && !mid) return; if (riverDist(x, z) < 61) return;
    const wild = () => { const v = nz * .8 + ns * .45; if (v < .38) return false; row = ns < .50 ? 1 : ns < .86 ? 0 : 2; h = row === 0 ? .42 + v * .5 : row === 1 ? .2 + v * .24 : .3 + ns * .25; return true; };
    if (mid) { row = 1; h = .13 + nf * .08; } else if (urban) { if (nz < .56) return; row = ns < .6 ? 1 : 2; h = .16 + ns * .18; } else if (e < 7 || zn === 'rough' || zn === 'empty' || zn === 'hill' || (zn === 'highway' && e < 14)) { if (!wild()) return; if (e < 1.6) h *= .55; if (zn === 'empty' && row === 0) h *= 1.25; } else if (zn === 'village') { if (nz < .5) return; row = ns < .7 ? 1 : 2; h = .14 + ns * .2; } else { const p = plot(x, z); if (p.bund < .8) { row = ns < .7 ? 1 : 0; h = .26 + nf * .2; } else if (p.t === 0) { if (ns < .55) return; h = .24; row = 0; c = [1.1, 1, .8]; } else if (p.t === 1) { row = 3; h = .62 + nf * .14; } else if (p.t === 2) { row = 1; h = .34 + nf * .08; c = [.75, 1, .7]; } else { if (ns < .84) return; h = .16; row = 1; } }
    const y = groundY(x, z), ry = nf * 40 + ns * 9, cs = Math.cos(ry), sn = Math.sin(ry), w = h * (row === 3 ? 1.25 : 1.1), v = .62 + noise(x * 2, z * 2) * .4; a[o] = cs * w; a[o + 2] = -sn * w; a[o + 5] = h; a[o + 8] = sn * w; a[o + 10] = cs * w; a[o + 13] = y - .015; const T = [[.50, .46, .36], [.38, .44, .25], [.46, .50, .34], [.55, .58, .36]][row]; this.tint.array.set([T[0] * v * c[0], T[1] * v * c[1], T[2] * v * c[2], row], k * 4);
  }
}
