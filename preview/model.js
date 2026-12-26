// real meshes under the game's own sunset: preview/model.html?m=hatch&a=35&r=5&h=1.5&t=.7&lod=0&c=1,1,1
import * as THREE from 'three';
import * as C from '../src/core.js';
import { Env, Post, U, uber } from '../src/env.js';
import { layers, noiseTex } from '../src/textures.js';
import { tex, mesh } from '../src/assets.js';
import { Pool } from '../src/kit.js';
import { Terrain } from '../src/terrain.js';
window.onerror = (m, f, l, c, e) => { document.title = 'ERR ' + m + ' ' + (e?.stack || ''); }; window.onunhandledrejection = (e) => { document.title = 'ERR ' + (e.reason?.stack || e.reason); };
const ce = console.error; console.error = (...a) => { (window.errs ||= []).push(a.join(' ').slice(0, 2500)); ce(...a); };
const q = new URLSearchParams(location.search), g = (k, d) => (q.has(k) ? +q.get(k) : d), r = new THREE.WebGLRenderer({ powerPreference: 'high-performance' }); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; document.body.append(r.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(g('fov', 32), innerWidth / innerHeight, .1, 9000); [U.uArr.value, U.uNrm.value] = await layers(); U.uNoise.value = noiseTex(); U.uSkyTex.value = await tex('tex/sky.webp', { flipY: true });
const env = new Env(r, scene), post = new Post(r, scene, cam); post.size(innerWidth, innerHeight, 1); env.target = g('el', 5); env.range = g('rng', 14); const s = 3000, p = C.pos(s, 0, {}), ter = new Terrain(scene); while (ter.update(p.x, p.z, s, 50));
const M = q.get('m').split(','), gap = g('gap', 3), mats = [uber({ paint: true, ao: true }), uber({ paint: true, ao: true, glass: true })], pal = (q.get('c') || '.78,.80,.82').split('/').map((x) => x.split(',').map(Number)); let tris = 0;
const base = Math.atan2(p.tx, p.tz) + g('ry', 0) * Math.PI / 180;
for (const [i, k] of M.entries()) { const m = await mesh(k), a = C.pos(s, (i - (M.length - 1) / 2) * gap, {}), W = new THREE.Matrix4().compose(new THREE.Vector3(a.x, C.surfaceY(s, 0, a.x, a.z), a.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), base), new THREE.Vector3(1, 1, 1)); m.parts.forEach((L) => { const l = L[Math.min(g('lod', 0), L.length - 1)]; for (const n of ['solid', 'glass']) if (l[n]) { tris += l[n].index.count / 3; const P = new Pool(scene, l[n], mats[n === 'glass' ? 1 : 0], 1, { paint: true, cast: n === 'solid' }); P.reset(); P.add(W, pal[i % pal.length]); P.flush(); } }); }
const t = new THREE.Vector3(p.x, C.surfaceY(s, 0, p.x, p.z) + g('t', .7), p.z), a = base + g('a', 35) * Math.PI / 180, R = g('r', 7); cam.position.set(p.x + Math.sin(a) * R, C.surfaceY(s, 0, p.x, p.z) + g('h', 1.5), p.z + Math.cos(a) * R); cam.lookAt(t); cam.updateMatrixWorld(); U.uPlayer.value.copy(cam.position);
let n = 0; const loop = () => { env.update(.016, t, new THREE.Vector3()); post.render(.016); if (++n === 14) document.title = 'READY model tris ' + tris + ' ' + (window.errs || []).join('|'); requestAnimationFrame(loop); }; loop();
