// Loads photo-projected models (assets/hull.py) and photographic textures.
import * as THREE from 'three';
const T = { float32: Float32Array, uint32: Uint32Array }, tl = new THREE.TextureLoader();
export const tex = (url, o = {}) => new Promise((ok, no) => tl.load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; Object.assign(t, o); ok(t); }, undefined, no));
export async function model(name) {
  const [m, b, map] = await Promise.all([fetch(`models/${name}.json`).then((r) => r.json()), fetch(`models/${name}.bin`).then((r) => r.arrayBuffer()), tex(`tex/${name}.webp`)]);
  m.map = map; m.geos = m.lods.map((l) => { const g = new THREE.BufferGeometry(); for (const [k, [off, n, ty, it]] of Object.entries(l)) { const a = new T[ty](b, off, n); k === 'index' ? g.setIndex(new THREE.BufferAttribute(a, 1)) : g.setAttribute(k, new THREE.BufferAttribute(a, it)); } if (!g.attributes.sideW) g.setAttribute('sideW', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1)); return g; });
  return m;
}
// three-way photo projection, shared by people, animals and vehicles
export const PROJ_V = '\n#ifndef SIDEX\n#define SIDEX 1.\n#endif\nattribute vec2 uvF,uvS,uvB; attribute float sideW; varying vec2 vF,vS,vB; varying vec3 vW; varying vec3 vBind;';
export const PROJ_V2 = 'vF=uvF; vS=uvS; vB=uvB; vBind=position; { vec3 a=pow(abs(normal),vec3(PW)); vW=vec3(normal.z>0.?a.z:0.,a.x*sideW*SIDEX+a.y*SIDEY,normal.z<0.?a.z:0.); vW=max(vW,vec3(0.)); vW/=max(vW.x+vW.y+vW.z,1e-4); if(vW.x+vW.y+vW.z<.5) vW=vec3(.5,0.,.5); }';
export const PROJ_F = 'varying vec2 vF,vS,vB; varying vec3 vW; varying vec3 vBind; uniform sampler2D uPhoto; vec3 photo(){ return texture2D(uPhoto,vF).rgb*vW.x+texture2D(uPhoto,vS).rgb*vW.y+texture2D(uPhoto,vB).rgb*vW.z; }';
export const BUMP_F = 'vec3 bumpP(vec3 p,vec3 n,float h,float k){ vec3 sx=dFdx(p),sy=dFdy(p); vec3 r1=cross(sy,n),r2=cross(n,sx); float det=dot(sx,r1); vec2 dh=clamp(vec2(dFdx(h),dFdy(h)),-.12,.12)*k; return normalize(abs(det)*n-sign(det)*(dh.x*r1+dh.y*r2)); }';

/** real modelled mesh from assets/blender: parts[part][lod] = { solid, glass } ; part 0 is the body, the rest are wheels */
export async function mesh(name) {
  const [m, b] = await Promise.all([fetch(`models/m_${name}.json`).then((r) => r.json()), fetch(`models/m_${name}.bin`).then((r) => r.arrayBuffer())]); const out = { ...m.extra, parts: [] };
  const A = { int16: Int16Array, uint8: Uint8Array, int8: Int8Array, uint32: Uint32Array }, F = (a, n) => new THREE.BufferAttribute(a, n);
  for (const e of m.parts) {
    const g = new THREE.BufferGeometry(), R = Object.fromEntries(Object.entries(e.at).map(([k, [off, n, ty]]) => [k, new A[ty](b, off, n)])), P = Float32Array.from(R.position, (v) => v / m.q), V = Float32Array.from(R.uv, (v) => v / 1000), C = new Float32Array(e.nv * 3), K = new Float32Array(e.nv * 4);
    for (let i = 0; i < e.nv; i++) { const t = e.mats[R.mat[i]]; C.set(t.slice(0, 3), i * 3); K.set(t.slice(3), i * 4); }
    g.setAttribute('position', F(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(R.normal, 3, true)); g.setAttribute('uv', F(V, 2)); g.setAttribute('aCol', F(C, 3)); g.setAttribute('aMat', F(K, 4)); g.setAttribute('aAO', new THREE.BufferAttribute(R.aAO, 1, true)); g.setIndex(F(R.index, 1)); g.computeBoundingSphere(); ((out.parts[e.part] ||= [])[e.lod] ||= {})[e.glass ? 'glass' : 'solid'] = g;
  }
  return out;
}
