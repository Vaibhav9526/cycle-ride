// People: photographed turnaround sheets turned into 3D bodies (assets/hull.py), skinned on the GPU
// from a bone-matrix texture, so a whole street is only a handful of draw calls.
import * as THREE from 'three';
import { clamp, lerp, smooth } from './core.js';
import { model, PROJ_V, PROJ_V2, PROJ_F, BUMP_F } from './assets.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), NB = 19;
export const KINDS = ['ch_player', 'ch_shirt', 'ch_young', 'ch_farmer', 'ch_saree', 'ch_salwar'];
// bones: 0 pelvis 1 chest 2 head | 3 uarmL 4 larmL 5 uarmR 6 larmR | 7 thighL 8 shinL 9 thighR 10 shinR | 11 handL 12 fingersL 13 handR 14 fingersR | 15/16 shoulder helpers 17/18 hip helpers
const M4 = () => new THREE.Matrix4(), ONE = V(1, 1, 1), setB = (o, p, q, b) => o.compose(p, q, ONE).multiply(M4().makeTranslation(-b.x, -b.y, -b.z));
function ik(a, t, l1, l2, pole) { const d = t.clone().sub(a); let L = d.length(); const mx = (l1 + l2) * .998; if (L > mx) { d.multiplyScalar(mx / L); L = mx; } const n = d.clone().normalize(), c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), pp = pole.clone().addScaledVector(n, -pole.dot(n)).normalize(); const mid = a.clone().addScaledVector(n, l1 * clamp(c, -1, 1)).addScaledVector(pp, l1 * Math.sqrt(Math.max(0, 1 - c * c))); return [mid, a.clone().add(d)]; }
const from = (a, b) => new THREE.Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());
/** o: pel offset, pq/cq/hq rotations, hand[2], foot[2] targets, ep/kp poles, twist (palm-down 0..1), curl (finger wrap 0..1), hd[2] hand direction */
export function solve(o, J) {
  const j = (k) => V(...J[k]), out = Array.from({ length: NB }, M4), I = new THREE.Quaternion(), pq = o.pq || I, cq = o.cq || pq, hq = o.hq || cq, op = o.pel || V(0, 0, 0), b0 = V(0, J.pel[1], J.pel[2]), pel = V(op.x, (op.y > -.09 && op.y < .09 ? J.pel[1] : .95) + op.y, op.z);
  setB(out[0], pel, pq, b0); const bc = j('chest'), bn = j('neck'), ch = bc.clone().applyMatrix4(out[0]); setB(out[1], ch, cq, bc); const nk = bn.clone().applyMatrix4(out[1]); setB(out[2], nk, hq, bn);
  for (const [k, s, c] of [[0, 1, 'L'], [1, -1, 'R']]) {
    const S0 = j('sh' + c), E0 = j('el' + c), W0 = j('wr' + c), K0h = j('kk' + c), S = S0.clone().applyMatrix4(out[1]), l1 = S0.distanceTo(E0), l2 = E0.distanceTo(W0), hg = o.hand[k].hang, [E, W] = ik(S, hg ? S.clone().add(V(s * hg[0], -Math.sqrt(1 - hg[0] ** 2 - hg[1] ** 2), hg[1]).multiplyScalar((l1 + l2) * (hg[2] || .985))) : o.hand[k], l1, l2, (o.ep && o.ep[k]) || V(.35 * s, -.25, -1));
    const uq = from(E0.clone().sub(S0).applyQuaternion(cq), E.clone().sub(S)).multiply(cq); setB(out[3 + k * 2], S, uq, S0); setB(out[15 + k], S, cq.clone().slerp(uq, .5), S0); const fd = W.clone().sub(E).normalize(), tw = (o.twist || 0) * s * 1.35, ql = new THREE.Quaternion().setFromAxisAngle(fd, tw * .5).multiply(from(W0.clone().sub(E0), fd)); setB(out[4 + k * 2], E, ql, E0);
    const hd = o.hd ? o.hd[k].clone().normalize() : fd, qh = new THREE.Quaternion().setFromAxisAngle(hd, tw).multiply(from(K0h.clone().sub(W0), hd)); if (!o.hd) qh.copy(ql); setB(out[11 + k * 2], W, qh, W0);
    const kk = K0h.clone().applyMatrix4(out[11 + k * 2]), pn = V(-s, 0, 0).applyQuaternion(qh), ax = hd.clone().cross(pn).normalize(), qf = new THREE.Quaternion().setFromAxisAngle(ax, (o.curl ?? .16) * 1.9).multiply(qh); setB(out[12 + k * 2], kk, qf, K0h);
    const H0 = j('hip' + c), N0 = j('kn' + c), A0 = j('an' + c), H = H0.clone().applyMatrix4(out[0]), [K, A] = ik(H, o.foot[k], H0.distanceTo(N0), N0.distanceTo(A0), (o.kp && o.kp[k]) || V(.12 * s, 0, 1));
    const tq = from(N0.clone().sub(H0).applyQuaternion(pq), K.clone().sub(H)).multiply(pq); setB(out[7 + k * 2], H, tq, H0); setB(out[17 + k], H, pq.clone().slerp(tq, .5), H0); const qs = from(A0.clone().sub(N0), A.clone().sub(K)); setB(out[8 + k * 2], K, qs, N0);
  }
  return out;
}
// an arm hanging naturally from this person's own shoulder: outward and forward fractions of the arm length
const A = (out, fwd = .06, len) => ({ hang: [out, fwd, len] });
const Q = (x, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const F = 24, clips = {}; let rows = 0; const defs = [];
const clip = (name, n, fn) => { clips[name] = { r: rows, n }; for (let i = 0; i <= n; i++) { defs.push(fn(n ? i / n : 0)); rows++; } };
// Rockrider ST 20 contact points (bike.js uses the same numbers): bottom bracket, saddle, grips
export const BIKE = { bb: V(0, .283, -.10), crank: .165, seatY: .945, seatZ: -.265, bar: V(.262, .985, .385) };
export function pedalPose(ph, stand = 0, o = {}) {
  const foot = [0, 1].map((k) => { const a = ph + k * Math.PI, s = k ? -1 : 1; return V(.135 * s, BIKE.bb.y + Math.cos(a) * BIKE.crank + .098, BIKE.bb.z + Math.sin(a) * BIKE.crank - .075); });
  const sw = Math.sin(ph) * .03, bx = o.barYaw || 0, c = Math.cos(bx), sn = Math.sin(bx), dz = BIKE.bar.z - .40, hand = [1, -1].map((s) => V(BIKE.bar.x * s * c + dz * sn, BIKE.bar.y + .036, .40 + dz * c - BIKE.bar.x * s * sn - .052));
  if (o.foot) foot[0].lerp(o.foot, o.footK); const hd = [1, -1].map((s) => V(-.05 * s, -.30, 1)); let curl = 1; if (o.hand) { hand[1].lerp(o.hand, o.handK); hd[1].lerp(V(-.1, 1, .1), o.handK); }
  return { pel: V(sw * .25, BIKE.seatY - .825 + stand * .1, BIKE.seatZ + .035 + stand * .16), pq: Q(.24 + stand * .1, 0, sw), cq: Q(.42 + stand * .15, sw * .6, -sw * .5), hq: Q(.06, o.look || 0, 0), hand, hd, twist: 1, curl, foot, kp: [V(.10, .4, 1), V(-.10, .4, 1)], ep: [V(.55, -.75, -.4), V(-.55, -.75, -.4)] };
}
clip('stand', 8, (t) => { const b = Math.sin(t * 6.283) * .006; return { pel: V(.012, -.006, 0), cq: Q(.02 + b, .05, 0), hq: Q(.03, Math.sin(t * 6.283) * .22, 0), hand: [A(.34, .08), A(.33, .05)], foot: [V(.13, .085, .02), V(-.12, .085, -.05)] }; });
clip('talk', 12, (t) => { const s = Math.sin(t * 6.283), c = Math.cos(t * 12.566); return { pel: V(-.015, -.008, 0), cq: Q(.03, s * .08, 0), hq: Q(.04 + c * .05, s * .18, 0), hand: [V(.23, 1.10 + s * .07, .26 + c * .03), A(.33, .06)], foot: [V(.14, .085, .03), V(-.12, .085, -.04)] }; });
clip('chai', 12, (t) => { const s = smooth(.35, .55, t) * (1 - smooth(.7, .9, t)); return { pel: V(0, -.006, 0), cq: Q(.02 - s * .05), hq: Q(.05 - s * .12, .1, 0), hand: [A(.33, .05), V(lerp(-.16, -.05, s), lerp(1.12, 1.45, s), lerp(.24, .17, s))], foot: [V(.13, .085, .03), V(-.12, .085, -.04)] }; });
const gait = (len, up, arm, sq = 0) => (t) => { const a = t * 6.283, foot = [0, 1].map((k) => { const s = k ? -1 : 1, u = (t + k * .5) % 1, st = u < .58; const z = st ? lerp(len, -len, u / .58) : lerp(-len, len, smooth(0, 1, (u - .58) / .42)); return V(.088 * s, .085 + (st ? Math.max(0, (u - .42) / .16) * .05 : Math.sin((u - .58) / .42 * Math.PI) * up + .04 * (1 - (u - .58) / .42)), z); }); const w = Math.cos(a), b = Math.cos(a * 2); return { pel: V(Math.sin(a) * .012, -.022 + b * -.012 - sq, 0), pq: Q(.03, -w * .07, 0), cq: Q(.05, w * .10, 0), hq: Q(.02, 0, 0), hand: [A(.32, .05 - w * arm * 1.7, .97), A(.32, .05 + w * arm * 1.7, .97)], foot }; };
clip('walk', F, gait(.30, .10, .22)); clip('sareewalk', F, gait(.2, .06, .15));
clip('carry', F, (t) => { const g = gait(.2, .06, .1)(t); g.hand[1] = V(-.13, 1.80, .02); g.ep = [V(.35, -.25, -1), V(-1, .1, 0)]; g.cq = Q(0, 0, 0); g.hq = Q(0, 0, 0); return g; });
clip('wave', 12, (t) => ({ pel: V(.01, -.005, 0), cq: Q(0, .05, .03), hq: Q(-.05, 0, 0), hand: [A(.34, .06), V(-.36 + Math.sin(t * 12.566) * .09, 1.72, .10)], ep: [V(.35, -.25, -1), V(-1, -.4, 0)], foot: [V(.13, .085, .02), V(-.12, .085, -.05)] }));
const sit = (o = {}) => (t) => { const b = Math.sin(t * 6.283) * .006; return { pel: V(0, (o.y ?? .47) - .86, 0), pq: Q(-.05), cq: Q((o.lean ?? .12) + b, 0, 0), hq: Q(.04, Math.sin(t * 6.283) * .2 * (o.look ?? 1), 0), hand: o.hand || [V(.13, .62, .36), V(-.13, .62, .36)], foot: o.foot || [V(.13, .085, .42), V(-.13, .085, .38)], ep: [V(.8, -.5, -.6), V(-.8, -.5, -.6)] }; };
clip('sit', 8, sit()); clip('drive', 0, sit({ y: .32, lean: -.12, look: 0, hand: [V(.16, .84, .50), V(-.16, .84, .50)], foot: [V(.12, .10, .72), V(-.12, .10, .72)] }));
clip('scooter', 0, sit({ y: .80, lean: .05, look: 0, hand: [V(.29, 1.0, .42), V(-.29, 1.0, .42)], foot: [V(.13, .33, .36), V(-.13, .33, .36)] }));
clip('moto', 0, sit({ y: .80, lean: .12, look: 0, hand: [V(.31, .98, .47), V(-.31, .98, .47)], foot: [V(.19, .34, .10), V(-.19, .34, .10)] }));
clip('pillion', 0, sit({ y: .84, lean: .06, look: 0, hand: [V(.14, .95, .24), V(-.14, .95, .24)], foot: [V(.2, .38, .16), V(-.2, .38, .16)] }));
clip('side', 0, () => ({ pel: V(0, .84 - .86, 0), pq: Q(0, 1.2, 0), cq: Q(.02, .75, 0), hq: Q(0, .1, 0), hand: [V(.1, .98, .26), V(.12, .9, .12)], foot: [V(.42, .42, .02), V(.40, .44, -.12)], kp: [V(1, .5, .1), V(1, .5, 0)] }));
clip('squat', 8, (t) => ({ pel: V(0, -.60, -.10), pq: Q(.25), cq: Q(.5 + Math.sin(t * 6.283) * .05), hq: Q(.1, .1, 0), hand: [V(.12, .38 + Math.sin(t * 6.283) * .04, .42), V(-.14, .4, .38)], foot: [V(.13, .085, .06), V(-.13, .085, .02)], kp: [V(.25, .5, 1), V(-.25, .5, 1)] }));
clip('fish', 8, (t) => ({ pel: V(0, .1 - .55, -.05), pq: Q(-.05), cq: Q(.2 + Math.sin(t * 6.283) * .1), hq: Q(.1), hand: [V(.1, .8, .42 + Math.sin(t * 6.283) * .1), V(-.12, .75, .36 + Math.sin(t * 6.283) * .1)], foot: [V(.13, .1, .42), V(-.13, .1, .40)] }));
clip('cycle', F, (t) => pedalPose(t * 6.283));
const PLAYER = rows; rows++; defs.push(pedalPose(0));

export class People {
  static async create(scene, max = 120) { const p = new People(); p.mods = Object.fromEntries(await Promise.all(KINDS.map(async (k) => [k, await model(k)]))); p.init(scene, max); return p; }
  init(scene, max) {
    const w = NB * 3, h = rows * KINDS.length, tex = this.tex = new THREE.DataTexture(new Float32Array(w * h * 4), w, h, THREE.RGBAFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter; this.kinds = {};
    const uni = { uBones: { value: tex } }, pars = `attribute vec4 bones,weights; attribute float iPose; uniform highp sampler2D uBones;
      mat4 bm(float b,int r){ int x=int(b+.5)*3; vec4 a=texelFetch(uBones,ivec2(x,r),0),c=texelFetch(uBones,ivec2(x+1,r),0),d=texelFetch(uBones,ivec2(x+2,r),0); return mat4(a.x,c.x,d.x,0., a.y,c.y,d.y,0., a.z,c.z,d.z,0., a.w,c.w,d.w,1.); }
      mat4 sk1(int r){ return bm(bones.x,r)*weights.x+bm(bones.y,r)*weights.y+bm(bones.z,r)*weights.z+bm(bones.w,r)*weights.w; } mat4 skinM(){ int r=int(floor(iPose)); float f=fract(iPose); mat4 A=sk1(r); if(f>.001) A=A*(1.-f)+sk1(r+1)*f; return A; }`;
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dm.onBeforeCompile = (s) => { Object.assign(s.uniforms, uni); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + pars).replace('#include <begin_vertex>', 'vec3 transformed=(skinM()*vec4(position,1.)).xyz;'); };
    KINDS.forEach((k, ki) => {
      const m = this.mods[k]; defs.forEach((d, r) => this.write(ki * rows + r, solve(d, m.J))); const mat = new THREE.MeshStandardMaterial({ roughness: .8 });
      mat.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, uni, { uPhoto: { value: m.map } });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n#define PW 3.5\n#define SIDEY 0.\n#define SIDEX .5\n' + pars + PROJ_V + 'attribute vec3 iTint; varying vec3 vTi;').replace('#include <beginnormal_vertex>', 'mat4 sk=skinM(); vec3 objectNormal=mat3(sk)*normal;').replace('#include <begin_vertex>', 'vec3 transformed=(sk*vec4(position,1.)).xyz; vTi=iTint;' + PROJ_V2);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PROJ_F + BUMP_F + 'varying vec3 vTi; float gL,gSkin;')
          .replace('#include <color_fragment>', `vec3 ph=photo(); gL=sqrt(dot(ph,vec3(.3,.59,.11))); { float mx=max(ph.r,1e-3); float a=ph.g/mx,b=ph.b/mx; gSkin=smoothstep(.30,.42,a)*(1.-smoothstep(.66,.76,a))*smoothstep(.12,.2,b)*(1.-smoothstep(.52,.62,b)); if(vBind.y>${(m.H * .84).toFixed(2)}) gSkin=1.; } diffuseColor.rgb=ph*mix(vTi,vec3(1.),gSkin);`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.88,.58,gSkin);')
          .replace('#include <normal_fragment_maps>', 'normal=bumpP(-vViewPosition,normal,gL,mix(.030,.012,gSkin));')
          .replace('#include <opaque_fragment>', '{ float fr=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),4.); outgoingLight+=diffuseColor.rgb*vec3(.30,.09,.04)*fr*gSkin; }\n#include <opaque_fragment>');
      }; mat.customProgramCacheKey = () => k;
      this.kinds[k] = m.geos.map((g, l) => this.pool(scene, g, mat, dm, l ? max : k === 'ch_player' ? 2 : 14));
    }); tex.needsUpdate = true;
  }
  write(r, ms) { const d = this.tex.image.data; ms.forEach((m, b) => { const e = m.elements, o = (r * NB * 3 + b * 3) * 4; for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) d[o + i * 4 + j] = e[j * 4 + i]; }); }
  setPlayer(pose) { this.write(PLAYER, solve(pose, this.mods.ch_player.J)); this.tex.needsUpdate = true; }
  pool(scene, g, mat, dm, max) { const m = new THREE.InstancedMesh(g, mat, max); m.customDepthMaterial = dm; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; const At = {}; for (const [n, k] of [['iPose', 1], ['iTint', 3]]) { At[n] = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k); At[n].setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, At[n]); } scene.add(m); return { m, A: At, n: 0, max }; }
  begin(cam) { this.cam = cam; for (const k in this.kinds) for (const p of this.kinds[k]) p.n = 0; }
  add(look, matrix, name, t) {
    const L = this.kinds[look.kind], e = matrix.elements, d = Math.hypot(e[12] - this.cam.x, e[14] - this.cam.z); if (d > 230) return; let p = L[d < 16 ? 0 : 1]; if (p.n >= p.max) p = L[1]; if (p.n >= p.max) return;
    const i = p.n++; matrix.toArray(p.m.instanceMatrix.array, i * 16); const c = name === 'player' ? { r: PLAYER, n: 0 } : clips[name]; p.A.iPose.array[i] = KINDS.indexOf(look.kind) * rows + c.r + (c.n ? (((t % 1) + 1) % 1) * c.n : 0); p.A.iTint.array.set(look.tint, i * 3);
  }
  end() { for (const k in this.kinds) for (const p of this.kinds[k]) { p.m.count = p.n; p.m.visible = p.n > 0; if (p.n) { p.m.instanceMatrix.needsUpdate = true; for (const a in p.A) p.A[a].needsUpdate = true; } } }
}
const TINT = { ch_shirt: [[1, 1, 1], [1.15, .92, .72], [.62, .8, .62], [1.1, .7, .6], [.85, .85, .95]], ch_young: [[1, 1, 1], [2.6, .9, .7], [1.2, 2, 1], [2.4, 2.2, 1.7], [1.1, 1.1, .9]], ch_farmer: [[1, 1, 1], [.95, .86, .68], [.8, .88, 1]], ch_saree: [[1, 1, 1], [.75, 1.6, 1.8], [1.1, 1.9, .7], [1.25, .85, 2.2], [.5, 2.1, 1.1]], ch_salwar: [[1, 1, 1], [3.2, .7, .7], [3, 1.3, .3], [1.6, .6, 1.3]] };
export function randomLook(r, kind) { const k = kind ? (kind.startsWith('ch_') ? kind : { saree: r() < .75 ? 'ch_saree' : 'ch_salwar', shirt: r() < .5 ? 'ch_shirt' : 'ch_young', kurta: 'ch_farmer', dhoti: 'ch_farmer' }[kind]) : r.pick(['ch_shirt', 'ch_young', 'ch_shirt', 'ch_farmer', 'ch_saree', 'ch_saree', 'ch_salwar']); return { kind: k, tint: r.pick(TINT[k]), h: r.r(.96, 1.04) }; }
export const PLAYER_LOOK = { kind: 'ch_player', tint: [1, 1, 1], h: 1 };
