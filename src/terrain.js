// Ground, road ribbon, lanes and water. Quadtree tiles; every surface is blended per pixel with procedural noise.
import * as THREE from 'three';
import { at, pos, clamp, lerp, smooth, noise, nearest, halfWidth, dirtness, median, terrainY, surfaceY, sideRoadDist, riverDist, zoneAt, onBridge, SIDES, RIVERPTS, NALAPTS, WATER_Y, NALA_Y, LENGTH, roadY, natural, BRIDGES } from './core.js';
import { U, detail, SKY } from './env.js';
import { TEX } from './textures.js';
const F32 = (a, n) => new THREE.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), n);
const HASH = `float ih(int x,int y){ int h=x*374761393+y*668265263; uint u=uint(h); u=(u^(u>>13u))*1274126177u; return float(u^(u>>16u))/4294967296.; }
float vn(vec2 p){ ivec2 i=ivec2(floor(p)); vec2 f=fract(p); f=f*f*(3.-2.*f); return mix(mix(ih(i.x,i.y),ih(i.x+1,i.y),f.x),mix(ih(i.x,i.y+1),ih(i.x+1,i.y+1),f.x),f.y); }`;
const L = (k) => TEX[k];
// two rotated samples mixed by noise hide the repeat of the photograph
const SAMPLE = `
vec4 tA(int l,vec2 p,out vec4 n){ float k=TL[l]; vec2 a=p*k, b=mat2(.8,.6,-.6,.8)*p*k*.71+.37; float m=smoothstep(.35,.65,texture2D(uNoise,p*.031).g); vec4 A=texture(uArr,vec3(a,float(l))),B=texture(uArr,vec3(b,float(l))); vec4 NA=texture(uNrm,vec3(a,float(l))),NB=texture(uNrm,vec3(b,float(l))); vec2 q=(NB.rg*2.-1.)*mat2(.8,.6,-.6,.8); NB.rg=q*.5+.5; n=mix(NA,NB,m); return mix(A,B,m); }`;
const inject = (s, vs, vb, fs, col, rough, extra = '') => {
  Object.assign(s.uniforms, { uArr: U.uArr, uNrm: U.uNrm, uNoise: U.uNoise, uRefl: U.uRefl, uReflM: U.uReflM, uReflOn: U.uReflOn, uDusk: U.uDusk, uTime: U.uTime, uPlayer: U.uPlayer });
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vs).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vb);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${detail()}${SAMPLE}${HASH} vec3 gT; float gR,gA; vec2 gUV; float gK; ${fs}`).replace('#include <color_fragment>', col).replace('#include <roughnessmap_fragment>', `float roughnessFactor=${rough};`)
    .replace('#include <normal_fragment_maps>', 'normal=layerN(-vViewPosition,normal,gUV,gT,gK);').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gA; reflectedLight.indirectSpecular*=gA*.7;').replace('#include <opaque_fragment>', extra + '\n#include <opaque_fragment>');
};
function groundMat() {
  const m = new THREE.MeshStandardMaterial({ roughness: .95 });
  m.onBeforeCompile = (s) => inject(s, 'attribute vec4 aW; varying vec4 vWt; varying vec3 vP;', 'vWt=aW; vP=(modelMatrix*vec4(position,1.)).xyz;', 'varying vec4 vWt; varying vec3 vP;', `{
    vec2 p=vP.xz; float dist=length(vViewPosition); vec4 N1=texture2D(uNoise,p*.0037),N2=texture2D(uNoise,p*.021),N3=texture2D(uNoise,p*.11); float mac=N1.r*.5+N2.g*.32+N3.r*.18;
    float farm=smoothstep(.35,.65,vWt.x+(N3.g-.5)*.3), bare=clamp(vWt.y+(N2.r-.5)*.9*step(.02,vWt.y)*(1.-step(.98,vWt.y)),0.,1.);
    // paddy plots, same layout as flora.plot()
    float cu=${Math.cos(.32).toFixed(7)},su=${Math.sin(.32).toFixed(7)}; vec2 q=vec2(p.x*cu+p.y*su,-p.x*su+p.y*cu); float row=floor(q.y/25.2); q.x+=row*13.7; float cc=floor(q.x/36.); vec2 f=vec2(fract(q.x/36.)*36.,fract(q.y/25.2)*25.2); float bund=min(min(f.x,36.-f.x),min(f.y,25.2-f.y)); float h=vn(vec2(cc*7.31+.5,row*5.17+.5));
    float isB=1.-smoothstep(.45,.95,bund+(N3.r-.5)*.5); float st=farm*(1.-isB); float t0=st*step(h,.44),t1=st*step(.44,h)*step(h,.66),t2=st*step(.66,h)*step(h,.84),t3=st*step(.84,h);
    float slope=1.-normalize(cross(dFdx(vP),dFdy(vP))).y*sign(normalize(cross(dFdx(vP),dFdy(vP))).y); float rock=smoothstep(.16,.34,slope+(N2.g-.5)*.16)*vWt.w;
    vec4 a,b,c,na,nb,nc; float wT=(1.-st)*(1.-bare)*(1.-rock)+t2+t1*.4, wS=t0+t1*.6, wD=((1.-st)*bare+t3)*(1.-rock);
    a=tA(${L('turf')},p,na); b=tA(${L('stubble')},p,nb); c=tA(${L('dirt')},p,nc); vec4 r4=vec4(0.),nr=vec4(.5,.5,1.,1.); if(rock>.01){ r4=tA(${L('rock')},p+vP.y*.6,nr); }
    // height-style blend so grass grows out of the dirt instead of cross-fading
    float la=dot(a.rgb,vec3(.33)),lc=dot(c.rgb,vec3(.33)); wD*=.4+1.2*lc/.25; wT*=.4+1.2*la/.2; float W=wT+wS+wD+rock+1e-4;
    vec3 tT=mix(vec3(1.,.90,.70),vec3(.62,.74,.46),smoothstep(.35,.62,mac)); tT=mix(tT,vec3(.55,.80,.40),clamp(t2+t1,0.,1.)); tT=mix(tT,vec3(.50,.52,.34),vWt.w*.6);
    vec3 col=(a.rgb*tT*wT+b.rgb*vec3(1.,.92,.78)*wS+c.rgb*mix(vec3(.86,.86,.84),vec3(.62,.60,.57),t3)*wD+r4.rgb*vec3(.92,.80,.70)*rock)/W;
    vec4 nn=(na*wT+nb*wS+nc*wD+nr*rock)/W; if(t3>.5){ float fr=sin(q.y*7.5+N3.r*2.); col*=.78+.22*fr; }
    col*=.62+.80*mac; col*=mix(1.,.55,vWt.z); // damp near water
    diffuseColor.rgb=col; gA=mix(1.,nn.b,.8); gT=unN(nn); gT.xy*=1.-smoothstep(30.,160.,dist); gUV=p*.3; gK=.75; gR=mix(.96,.55,vWt.z); }`, 'gR');
  m.customProgramCacheKey = () => 'ground'; return m;
}
function roadMat() {
  const m = new THREE.MeshStandardMaterial({ roughness: .9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (s) => inject(s, 'attribute vec4 aS; attribute vec4 aZ; varying vec4 vS; varying vec4 vZ; varying vec3 vP;', 'vS=aS; vZ=aZ; vP=position;', 'varying vec4 vS; varying vec4 vZ; varying vec3 vP; uniform sampler2D uRefl; uniform mat4 uReflM; uniform float uReflOn,uTime; float gW;', `{
    // vS: s, lat, half width, dirtness | vZ: median, painted lines, puddle zone, side lane flag
    vec2 p=vP.xz; float s=vS.x,l=vS.y,hw=vS.z,dist=length(vViewPosition); vec4 N1=texture2D(uNoise,p*.009),N2=texture2D(uNoise,p*.047),N3=texture2D(uNoise,p*.23),N4=texture2D(uNoise,p*1.3); float aa=fwidth(l)+.004, as_=fwidth(s)+.006; float e=hw-abs(l);
    float dirt=clamp(vS.w,0.,1.), ragged=(N3.r-.5)*.55+(N2.g-.5)*.5;
    vec4 na,nd,ng; vec4 A=tA(${L('asphalt')},p*1.55,na),D=tA(${L('dirt')},p,nd),G=tA(${L('turf')},p,ng);
    // asphalt: patched repairs, polished wheel tracks, oil line, sealed cracks
    vec3 ac=A.rgb*vec3(.98,.96,.95); float lane=hw*(vZ.x>.5?.42:.5); float wt=1.; float tr=exp(-pow((abs(abs(l)-lane)-.78)/.34,2.)); ac*=1.-.13*tr; ac*=.78+.42*N1.r+.12*(N2.r-.5);
    vec2 cell=floor(vec2(s/11.,(l+hw)/2.4)); float ph=ih(int(cell.x),int(cell.y)+7); vec2 cf=vec2(fract(s/11.)*11.,fract((l+hw)/2.4)*2.4); float patchM=step(.90,ph)*step(.5+ragged*.4,min(min(cf.x,11.-cf.x),min(cf.y,2.4-cf.y)))*step(.3,1.-vZ.x); ac=mix(ac,ac*.62,patchM*.85);
    float ck=abs(texture2D(uNoise,vec2(s*.035,l*.11)).r-.5); float ck2=abs(texture2D(uNoise,p*.071+.3).g-.5); float crack=(1.-smoothstep(.002,.007,ck))*smoothstep(.45,.62,N1.g)+(1.-smoothstep(.0015,.005,ck2))*smoothstep(.5,.65,N1.b); ac*=1.-.55*clamp(crack,0.,1.)*(1.-smoothstep(12.,45.,dist));
    float rough=mix(.86,.66,tr*.7);
    // paint, worn through by traffic
    float wear=smoothstep(.22,.46,A.r*1.3+N3.g*.55-.12); float pt=0.; if(vZ.y>.01){ float dash=step(fract(s/9.),.36);
      if(vZ.x<.5) pt=(1.-smoothstep(.055,.055+aa,abs(l)))*dash; else pt=(1.-smoothstep(.06,.06+aa,abs(abs(l)-hw*.56)))*dash; pt=max(pt,(1.-smoothstep(.06,.06+aa,abs(e-.38)))*step(.75,vZ.y)); if(vZ.x>.5) pt=max(pt,1.-smoothstep(.07,.07+aa,abs(abs(l)-1.35))); pt*=wear*vZ.y; }
    ac=mix(ac,vec3(.62,.60,.55),pt*.85);
    // dust drifts in from the verge
    float dust=smoothstep(.75,-.25,e+ragged*1.5)*.9+smoothstep(.55,.8,N1.r)*.22; dust=clamp(dust*(1.-vZ.x*.4),0.,1.); vec3 dc=mix(D.rgb,vec3(dot(D.rgb,vec3(.33))),.30)*vec3(.92,.86,.78);
    // kachcha surface: two packed wheel ruts, loose ridge, grass down the middle
    float u=abs(l)/max(hw,.1); float rut=exp(-pow((u-.52)/.16,2.)); vec3 kc=dc*(.84+.45*N2.r)*mix(1.,.80,rut); float mid=smoothstep(.24,.08,u+ragged*.22)*smoothstep(.42,.56,N2.g+N3.r*.22); float edgeG=smoothstep(.80,1.25,u+ragged*.4); float gr=clamp(mid*.85+edgeG,0.,1.)*dirt; kc=mix(kc,G.rgb*vec3(.80,.82,.55)*(.7+.6*N2.r),gr);
    float dm=clamp(max(smoothstep(.35,.65,dirt+ragged*.5),dust*(1.-dirt)),0.,1.); vec3 col=mix(ac,mix(dc*(.8+.4*N2.r),kc,step(.02,dirt)),dm); if(e<0.){ float o=smoothstep(.2,2.4,-e+ragged*1.6); col=mix(dc*(.75+.4*N2.r),G.rgb*vec3(.85,.80,.58)*(.62+.8*(N1.r*.5+N2.g*.32+N3.r*.18)),o*(1.-vZ.w)); dm=1.; rough=.95; }
    vec4 nn=mix(na,nd,dm); if(patchM>.5) nn.rg=mix(nn.rg,vec2(.5),.5); gT=unN(nn); gT.xy*=mix(.30,.50,dm)*(1.-smoothstep(14.,90.,dist)*.9); gUV=p*.5; gK=1.; gA=mix(1.,nn.b,.7);
    // puddles sit in the ruts after an evening shower
    gW=0.; if(vZ.z>.01&&e>-.4){ float w=smoothstep(.555,.60,N1.g*.55+N2.r*.45+rut*.06*dirt-(1.-vZ.z)*.3-N3.r*.05); float damp_=smoothstep(.47,.58,N1.g*.55+N2.r*.45+rut*.05); col*=mix(1.,.55,damp_*vZ.z); rough=mix(rough,.5,damp_*vZ.z*.8); gW=w; col=mix(col,col*.35,w); rough=mix(rough,.06,w); gT.xy*=1.-w; gA=mix(gA,1.,w); }
    diffuseColor.rgb=col; gR=mix(.97,rough,1.-dm*.8*(1.-gW)); }`, 'gR',
    `if(gW>.01&&uReflOn>.5){ vec4 rq=uReflM*vec4(vP,1.); vec2 ru=rq.xy/rq.w+(texture2D(uNoise,vP.xz*.35+uTime*.02).rg-.5)*.012; vec3 V=normalize(vViewPosition); float fr=.02+.98*pow(1.-clamp(V.y*0.+dot(V,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz)),0.,1.),5.); vec3 rc=texture2D(uRefl,clamp(ru,.002,.998)).rgb; outgoingLight=mix(outgoingLight,totalDiffuse+rc*clamp(fr*1.15+.05,0.,1.),gW); }`);
  m.customProgramCacheKey = () => 'road'; return m;
}
function waterMat() {
  return new THREE.ShaderMaterial({ fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...U, uSkyTex: U.uSkyTex }, vertexShader: 'varying vec3 vP; attribute float aE; varying float vE;\n#include <fog_pars_vertex>\nvoid main(){ vP=position; vE=aE; vec4 mvPosition=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `#include <common>\n#include <fog_pars_fragment>\n${SKY.replace(/ *vec3 hazeCol[^\n]*\n/, '')}\nvarying vec3 vP; varying float vE; uniform sampler2D uRefl; uniform mat4 uReflM; uniform float uReflOn;
    float hgt(vec2 p){ return texture2D(uNoise,p*.013+vec2(uTime*.0032,uTime*.0011)).r*.9+texture2D(uNoise,p*.047-vec2(uTime*.0066,-uTime*.0043)).g*.34+texture2D(uNoise,p*.19+vec2(-uTime*.011,uTime*.017)).r*.10; }
    void main(){ vec3 V=cameraPosition-vP; float d=length(V); V/=d; float e=.35+d*.006; float h=hgt(vP.xz); vec2 g=vec2(hgt(vP.xz+vec2(e,0.))-h,hgt(vP.xz+vec2(0.,e))-h)/e; float calm=mix(.35,1.,smoothstep(.35,.62,texture2D(uNoise,vP.xz*.0021+uTime*.0004).r)); vec3 N=normalize(vec3(-g.x*calm*.55,1.,-g.y*calm*.55)); vec3 R=reflect(-V,N); R.y=abs(R.y)+.004; R=normalize(R);
     vec3 r=skyBase(R,1.5); if(uReflOn>.5){ vec4 q=uReflM*vec4(vP,1.); vec2 u=q.xy/q.w+N.xz*vec2(.10,.22)*(1.-exp(-d*.05)); vec3 m=texture2D(uRefl,clamp(u,.002,.998)).rgb; r=mix(m,r,.12); }
     float f=.02+.98*pow(1.-clamp(dot(N,V),0.,1.),5.); f=clamp(f*1.1+.06,0.,1.); vec3 body=mix(vec3(.050,.046,.030),vec3(.115,.082,.050),vE)*(uHor.r*2.2+.12); float gl=pow(max(dot(R,uSun),0.),900.)*16.+pow(max(dot(R,uSun),0.),90.)*.8; vec3 c=mix(body,r,f)+uSunCol*gl*(1.-uDusk);
     gl_FragColor=vec4(c,1.);\n#include <fog_fragment>\n}` });
}
const PUD = { village: .75, rough: 1, farm: .0, town: .45 };
export class Terrain {
  constructor(scene) { this.scene = scene; this.gm = groundMat(); this.rm = roadMat(); this.tiles = new Map(); this.roads = new Map(); this.water(scene); }
  // ---- quadtree ground ----
  want(px, pz) {
    const out = [], R = 6500, S = 1024; const rec = (x, z, s) => { const dx = Math.max(Math.abs(px - x - s / 2) - s / 2, 0), dz = Math.max(Math.abs(pz - z - s / 2) - s / 2, 0), d = Math.hypot(dx, dz); if (d > R) return; if ((s === 1024 && d < 760) || (s === 256 && d < 150)) { const h = s / 4; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) rec(x + i * h, z + j * h, h); } else out.push([d, x, z, s]); };
    for (let i = Math.floor((px - R) / S); i <= Math.floor((px + R) / S); i++) for (let j = Math.floor((pz - R) / S); j <= Math.floor((pz + R) / S); j++) rec(i * S, j * S, S); return out.sort((a, b) => a[0] - b[0]);
  }
  tile(x0, z0, S) {
    const n = 32, h = S / n, w = n + 3, Y = new Float32Array(w * w), P = new Float32Array((n + 1) * (n + 1) * 3 + 4 * (n + 1) * 3), N = new Float32Array(P.length), W = new Float32Array(P.length / 3 * 4), I = [], inf = {}; const H = S > 300 ? 9 : S > 100 ? 2.2 : 0; let k = 0;
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) Y[j * w + i] = terrainY(x0 + (i - 1) * h, z0 + (j - 1) * h);
    const put = (i, j, drop) => { const x = x0 + i * h, z = z0 + j * h, a = (j + 1) * w + i + 1, y = Y[a]; P[k * 3] = x; P[k * 3 + 1] = y - drop - (S > 100 ? H * .12 : 0); P[k * 3 + 2] = z; const nx = Y[a - 1] - Y[a + 1], nz = Y[a - w] - Y[a + w], l = Math.hypot(nx, 2 * h, nz); N[k * 3] = nx / l; N[k * 3 + 1] = 2 * h / l; N[k * 3 + 2] = nz / l;
      nearest(x, z, inf, 2); const zn = zoneAt(inf.s).id, far = inf.d > 120, hw = halfWidth(inf.s), e = far ? 200 : inf.d - hw, rv = riverDist(x, z); let farm = 0, bare = 0, wet = 0, hill = smooth(-8300, -9100, x); if (far) farm = x > -1850 && x < 500 ? 0 : 1 - hill;
      else { farm = { farm: 1, empty: .0, highway: .9, village: .8, town: .6 }[zn] || 0; const near = zn === 'village' ? 38 : zn === 'town' ? 42 : zn === 'highway' ? 14 : 7; farm *= smooth(near - 2, near + 5, e); const ur = { city: .78, ghat: .7, town: .72, village: .85 }[zn] || 0; bare = ur ? ur * (1 - smooth(zn === 'city' ? 60 : 26, zn === 'city' ? 110 : 48, e)) : 0; bare = Math.max(bare, .82 * (1 - smooth(.3, 2.8, e))); if (zn === 'rough') bare = Math.max(bare, .42 * smooth(.45, .7, noise(x * .03, z * .03))); }
      if (S < 100) bare = Math.max(bare, .9 * (1 - smooth(0, 1.8, sideRoadDist(x, z)))); if (rv < 105) { wet = 1 - smooth(60, 70, rv); bare = Math.max(bare, .92 * (1 - smooth(68, 92, rv))); farm *= smooth(80, 100, rv); } W.set([farm, bare, wet, hill], k * 4); k++; };
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) put(i, j, 0); const q = n + 1; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * q + i; I.push(a, a + q, a + 1, a + 1, a + q, a + q + 1); }
    const sk = S * .05 + .4; for (const [f, g, flip] of [[(t) => [t, 0], (t) => t, 0], [(t) => [t, n], (t) => n * q + t, 1], [(t) => [0, t], (t) => t * q, 1], [(t) => [n, t], (t) => t * q + n, 0]]) { const b = k; for (let t = 0; t <= n; t++) put(...f(t), sk); for (let t = 0; t < n; t++) { const a = g(t), c = g(t + 1); flip ? I.push(a, b + t, c, c, b + t, b + t + 1) : I.push(a, c, b + t, c, b + t + 1, b + t); } }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', F32(P, 3)); G.setAttribute('normal', F32(N, 3)); G.setAttribute('aW', F32(W, 4)); G.setIndex(I); G.computeBoundingSphere(); const m = new THREE.Mesh(G, this.gm); m.receiveShadow = S < 300; m.matrixAutoUpdate = false; m.renderOrder = 3;
    if (S < 100) { const g = this.lanes(x0, z0, S); if (g) { const l = new THREE.Mesh(g, this.rm); l.receiveShadow = true; l.renderOrder = 2; m.add(l); } } return m;
  }
  lanes(x0, z0, S) { // real side streets from OpenStreetMap
    const P = [], A = [], Z = [], I = [], inf = {}; for (const r of SIDES) for (let i = 0; i < r.p.length - 1; i++) { const a = r.p[i], b = r.p[i + 1]; if (a[0] < x0 || a[0] >= x0 + S || a[1] < z0 || a[1] >= z0 + S) continue; if (nearest(a[0], a[1], inf, 1).d < halfWidth(inf.s) + 1 && nearest(b[0], b[1], inf, 1).d < halfWidth(inf.s) + 1) continue; const c = r.p[i + 2] || b, o = r.p[i - 1] || a, t = (p, q) => { const x = q[0] - p[0], y = q[1] - p[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; }, ta = t(o, b), tb = t(a, c), w = Math.min(r.w, 7) / 2;
      const k = P.length / 3, C = 6, R = 3; for (let m = 0; m <= R; m++) { const f = m / R, x = lerp(a[0], b[0], f), z = lerp(a[1], b[1], f), tx = lerp(ta[0], tb[0], f), tz = lerp(ta[1], tb[1], f); for (let e = 0; e <= C; e++) { const l = (e / C * 2 - 1) * (w + .4), X = x - tz * l, Zz = z + tx * l; nearest(X, Zz, inf, 1); const near = inf.d < halfWidth(inf.s) + 3; P.push(X, Math.max(terrainY(X, Zz), near ? surfaceY(inf.s, inf.lat, X, Zz) - .03 : -99) + .05, Zz); A.push(i * 6 + f * 6, l, w, .12 + (r.w < 4 ? .3 : 0)); Z.push(0, 0, 0, 1); } } for (let m = 0; m < R; m++) for (let e = 0; e < C; e++) { const q = k + m * (C + 1) + e; I.push(q, q + 1, q + C + 1, q + 1, q + C + 2, q + C + 1); } }
    if (!I.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', F32(P, 3)); g.setAttribute('aS', F32(A, 4)); g.setAttribute('aZ', F32(Z, 4)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  road(ci) { // 64 m of ribbon
    const s0 = ci * 64, s1 = Math.min(LENGTH, s0 + 64); if (s0 >= LENGTH) return null; const zn = zoneAt(s0 + 32).id, st = zn === 'rough' || zn === 'village' ? 1 : zn === 'hill' ? 2 : 4, nl = zn === 'rough' || zn === 'village' ? 20 : 12, P = [], A = [], Z = [], N = [], I = [], f = {}; let r = 0;
    for (let s = s0; s <= s1 + .01; s += st) { const hw = halfWidth(s), d = dirtness(s), md = median(s), z = zoneAt(s).id, br = onBridge(s), out = br && !br.small ? .02 : 3.4, lines = { city: .55, ghat: .5, farm: .35, town: .4, empty: .9, highway: 1, hill: 1 }[z] || 0; at(s, f); for (let i = 0; i <= nl + 2; i++) { const l = i === 0 ? -hw - out : i === nl + 2 ? hw + out : ((i - 1) / nl * 2 - 1) * (hw + .15), x = f.x - f.tz * l, zz = f.z + f.tx * l; const y = surfaceY(s, l, x, zz); P.push(x, y, zz); const e = .4, dl = (surfaceY(s, l + e, x - f.tz * e, zz + f.tx * e) - surfaceY(s, l - e, x + f.tz * e, zz - f.tx * e)) / (2 * e), ds = (surfaceY(Math.min(LENGTH, s + e), l, x + f.tx * e, zz + f.tz * e) - surfaceY(Math.max(0, s - e), l, x - f.tx * e, zz - f.tz * e)) / (2 * e); const nx = -(f.tx * ds - f.tz * dl), nz = -(f.tz * ds + f.tx * dl), L = Math.hypot(nx, 1, nz); N.push(nx / L, 1 / L, nz / L); A.push(s, l, hw, d); Z.push(md, lines, PUD[z] || 0, 0); } r++; }
    const w = nl + 3; for (let j = 0; j < r - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); } const g = new THREE.BufferGeometry(); g.setAttribute('position', F32(P, 3)); g.setAttribute('normal', F32(N, 3)); g.setAttribute('aS', F32(A, 4)); g.setAttribute('aZ', F32(Z, 4)); g.setIndex(I); g.computeBoundingSphere(); const m = new THREE.Mesh(g, this.rm); m.receiveShadow = true; m.renderOrder = 1; return m;
  }
  water(scene) {
    const mk = (pts, w, y) => { const P = [], E = [], I = []; pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L; for (let k = 0; k <= 6; k++) { const l = (k / 3 - 1) * w; P.push(p[0] - tz * l, y, p[1] + tx * l); E.push(smooth(.55, 1, Math.abs(k / 3 - 1))); } if (i) for (let k = 0; k < 6; k++) { const c = i * 7 + k; I.push(c - 7, c - 6, c, c - 6, c + 1, c); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', F32(P, 3)); g.setAttribute('aE', F32(E, 1)); g.setIndex(I); const m = new THREE.Mesh(g, this.wm ||= waterMat()); m.material.side = THREE.DoubleSide; m.renderOrder = 4; m.frustumCulled = false; scene.add(m); return m; };
    this.river = mk(RIVERPTS, 82, WATER_Y); this.nala = mk(NALAPTS, 11, NALA_Y);
  }
  /** which horizontal plane deserves the mirror this frame */
  mirrorY(s, cam) { const b = BRIDGES[0]; if (s > b.s0 - 260 && s < b.s1 + 230) return WATER_Y; if (Math.abs(s - 3650) < 60) return NALA_Y; const p = PUD[zoneAt(s).id] || PUD[zoneAt(Math.min(LENGTH, s + 40)).id]; return p ? roadY(Math.min(LENGTH, s + 5)) + .0 : null; }
  update(px, pz, s, budget = 2) {
    const w = this.want(px, pz), keys = new Set(); let made = 0, miss = 0;
    for (const [d, x, z, S] of w) { const k = S + ':' + x + ':' + z; keys.add(k); if (!this.tiles.has(k)) { if (made < budget) { const m = this.tile(x, z, S); this.scene.add(m); this.tiles.set(k, m); made++; } else miss++; } }
    if (!miss) for (const [k, m] of this.tiles) if (!keys.has(k)) { this.scene.remove(m); m.geometry.dispose(); m.children.forEach((c) => c.geometry.dispose()); this.tiles.delete(k); }
    const c0 = Math.floor((s - 380) / 64), c1 = Math.floor((s + 1500) / 64); for (let c = Math.max(0, c0); c <= c1; c++) if (!this.roads.has(c)) { const m = this.road(c); if (!m) break; this.scene.add(m); this.roads.set(c, m); if (++made > budget + 1) { miss++; break; } } for (const [c, m] of this.roads) if (c < c0 - 2 || c > c1 + 2) { this.scene.remove(m); m.geometry.dispose(); this.roads.delete(c); }
    return miss;
  }
}
