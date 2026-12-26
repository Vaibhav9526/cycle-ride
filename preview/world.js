// any spot on the route: preview/w.html?s=2200&lat=0&h=1.7&yaw=0&pitch=0&el=2.4 ; &who=1 puts the rider in
import * as THREE from 'three';
import * as C from '../src/core.js';
import { Env, Post, Mirror, U, uber } from '../src/env.js';
import { layers, noiseTex } from '../src/textures.js';
import { tex } from '../src/assets.js';
import { People, PLAYER_LOOK, pedalPose } from '../src/people.js';
import { Bike } from '../src/bike.js';
import { Flora } from '../src/flora.js';
import { Terrain } from '../src/terrain.js';
import { Vehicles } from '../src/vehicles.js';
window.onerror = (m, f, l, c, e) => { document.title = 'ERR ' + m + ' ' + (e?.stack || ''); }; window.onunhandledrejection = (e) => { document.title = 'ERR ' + (e.reason?.stack || e.reason); };
const ce = console.error; console.error = (...a) => { (window.errs ||= []).push(a.join(' ').slice(0, 2500)); ce(...a); };
const q = new URLSearchParams(location.search), g = (k, d) => (q.has(k) ? +q.get(k) : d), r = new THREE.WebGLRenderer({ powerPreference: 'high-performance' }); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; document.body.append(r.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(g('fov', 58), innerWidth / innerHeight, .12, 9000); [U.uArr.value, U.uNrm.value] = await layers(); U.uNoise.value = noiseTex(); U.uSkyTex.value = await tex('tex/sky.webp', { flipY: true });
const env = new Env(r, scene), post = new Post(r, scene, cam), mir = new Mirror(); post.size(innerWidth, innerHeight, 1); env.target = g('el', 2.4);
const s = g('s', 3000), lat = g('lat', 0), p = C.pos(s, lat, {}), ter = new Terrain(scene), people = await People.create(scene), flora = await Flora.create(scene); const t0 = performance.now(); while (ter.update(p.x, p.z, s, 50)); window.tT = performance.now() - t0;
const y = C.groundY(p.x, p.z), yaw = Math.atan2(p.tx, p.tz) + g('yaw', 0) * Math.PI / 180, pi = g('pitch', -4) * Math.PI / 180; cam.position.set(p.x, y + g('h', 1.7), p.z); const d = new THREE.Vector3(Math.sin(yaw) * Math.cos(pi), Math.sin(pi), Math.cos(yaw) * Math.cos(pi)); cam.lookAt(cam.position.clone().add(d)); cam.updateMatrixWorld();
let world = null; try { if (!q.has('bare')) { const wu = '/src/world.js', W = await import(/* @vite-ignore */ wu); world = await W.World.create(scene, flora, people); world.update(p.x, p.z, s, 1e9); } } catch (e) { if (!/Failed to|dynamically/.test(String(e))) throw e; } if (!world) flora.rebuild([], p.x, p.z);
U.uPlayer.value.copy(cam.position); flora.grass.update(p.x, p.z, 1e6); people.begin(cam.position); if (q.has('who')) { const bs = s + 4.2, bl = lat - .2, b = C.pos(bs, bl, {}), m = new THREE.Matrix4().compose(new THREE.Vector3(b.x, C.surfaceY(bs, bl, b.x, b.z), b.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(b.tx, b.tz)), new THREE.Vector3(1, 1, 1)), bk = new Bike(uber()); bk.g.applyMatrix4(m); bk.pose(0, .4, 2); scene.add(bk.g); people.setPlayer(pedalPose(2)); people.add(PLAYER_LOOK, m, 'player', 0); }
let veh; if (q.has('traffic')) { veh = await Vehicles.create(scene, people); const pl = { s, lat, v: 4, dir: 1, x: p.x, z: p.z }; for (let i = 0; i < 90; i++) veh.update(.05, pl, cam); veh.begin(cam.position); veh.end(0); }
world?.people?.(people, cam.position, 0); people.end(); const f = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), my = ter.mirrorY(s); mir.hide.push(flora.grass.mesh, ter.river, ter.nala); let n = 0, tm = 0; const loop = () => { const a = performance.now(); env.update(.016, p.y === undefined ? cam.position : cam.position, f); if (my !== null) mir.render(r, scene, cam, my); post.render(.016); if (n > 6) { r.getContext().finish(); tm += performance.now() - a; } if (++n === 26) document.title = `READY ${(tm / 19).toFixed(1)}ms tris ${post.tris} calls ${post.calls} terr ${window.tT | 0}ms ${(window.errs || []).join('|')}`; requestAnimationFrame(loop); }; loop();
