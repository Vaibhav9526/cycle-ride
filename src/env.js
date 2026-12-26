// Sun, photographic sky, atmosphere, soft shadows, planar mirror, AO and the HDR post chain.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { TILE, MEAN } from './textures.js';

const AZ = THREE.MathUtils.degToRad(245); // Raipur, late December
export const sunDir = new THREE.Vector3();
const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
export const U = { uTime: { value: 0 }, uSun: { value: sunDir }, uArr: { value: null }, uNrm: { value: null }, uNoise: { value: null }, uSkyTex: { value: null }, uSunCol: { value: new THREE.Color() }, uZen: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uDusk: { value: 0 }, uGold: { value: 0 }, uWind: { value: 1 }, uPlayer: { value: new THREE.Vector3() }, uRefl: { value: black }, uReflM: { value: new THREE.Matrix4() }, uReflOn: { value: 0 } };
const sx = Math.sin(AZ), sz = -Math.cos(AZ);

const C = THREE.ShaderChunk;
C.fog_pars_vertex = `#ifdef USE_FOG\n varying vec3 vFogV;\n#endif`;
C.fog_vertex = `#ifdef USE_FOG\n vFogV = mvPosition.xyz;\n#endif`;
// haze glows orange towards the sun and falls to mauve away from it
C.fog_pars_fragment = `#ifdef USE_FOG
 uniform vec3 fogColor; uniform float fogDensity; varying vec3 vFogV;
 vec3 hazeCol(vec3 d, vec3 base){ float s=dot(normalize(vec3(d.x,0.,d.z)+1e-5),vec3(${sx.toFixed(4)},0.,${sz.toFixed(4)}))*.5+.5; float l=max(base.r,.02); return base*mix(vec3(.62,.66,1.),vec3(1.),smoothstep(.1,.7,s)) + vec3(1.35,.50,.13)*l*pow(s,7.)*1.0 + vec3(1.3,.62,.16)*l*pow(s,60.)*.7; }
#endif`;
C.fog_fragment = `#ifdef USE_FOG
 { float fd=length(vFogV); vec3 wd=(vec4(vFogV,0.)*viewMatrix).xyz/fd; float hf=exp(-max(wd.y,0.)*3.5); float ff=1.-exp(-pow(fd*fogDensity,1.3)*hf); gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeCol(wd,fogColor),ff); }
#endif`;

// ---- contact-hardening soft shadows: estimate blocker distance with offset compares, then a sized Vogel-disk PCF ----
export const SH = { range: 62, far: 330 };
{
  const a = C.shadowmap_pars_fragment, i = a.indexOf('float getShadow( sampler2DShadow'), j = a.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', i);
  C.shadowmap_pars_fragment = a.slice(0, i) + `
  float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
    vec3 c = shadowCoord.xyz / shadowCoord.w; vec3 dx = dFdx( c ), dy = dFdy( c );
    if ( c.x < .004 || c.x > .996 || c.y < .004 || c.y > .996 || c.z > 1. ) return 1.;
    float det = dx.x * dy.y - dx.y * dy.x; vec2 g = abs( det ) > 1e-14 ? vec2( dy.y * dx.z - dx.y * dy.z, dx.x * dy.z - dy.x * dx.z ) / det : vec2( 0. ); g = clamp( g, -9., 9. );
    c.z += shadowBias; float W = shadowRadius; // 1 / shadow-box width in metres
    float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2; float rad = .018;
    for ( int k = 0; k < 3; k ++ ) { float R = k == 0 ? .05 : k == 1 ? .17 : .48; float back = R / .024 * ${(1 / 330).toFixed(6)}; float hit = 0.;
      for ( int i = 0; i < 3; i ++ ) { vec2 o = vogelDiskSample( i, 3, phi ) * R * W; hit += 1. - texture( shadowMap, vec3( c.xy + o, c.z + dot( g, o ) - back ) ); } if ( hit > .01 ) rad = mix( rad, R, min( hit, 1. ) ); }
    float s = 0.; for ( int i = 0; i < 14; i ++ ) { vec2 o = vogelDiskSample( i, 14, phi ) * rad * W; s += texture( shadowMap, vec3( c.xy + o, c.z + dot( g, o ) - rad * .0009 ) ); }
    vec2 e = abs( c.xy - .5 ) * 2.; float fade = smoothstep( .85, .99, max( e.x, e.y ) );
    return mix( 1., mix( s / 14., 1., fade ), shadowIntensity );
  }
  ` + a.slice(j);
}
const HAZE = C.fog_pars_fragment.split('\n').find((l) => l.includes('vec3 hazeCol'));
export const SKY = `
uniform vec3 uSun,uZen,uMid,uHor,uGlow,uSunCol; uniform float uDusk,uGold,uTime; uniform sampler2D uNoise,uSkyTex;
${HAZE}
vec3 skyPhoto(vec3 d,float lod){ float az=atan(d.x*${sz.toFixed(4)}-d.z*${sx.toFixed(4)}, d.x*${sx.toFixed(4)}+d.z*${sz.toFixed(4)}); float el=asin(clamp(d.y,0.,1.)); float side=abs(az)/3.14159;
 vec2 uv=vec2(.5+az/3.0+uTime*.00025, .015+pow(el/1.25,.82)*.97); float u2=uv.x-sign(az)*2.0944; uv.x=1.-abs(fract(uv.x*.5)*2.-1.); u2=1.-abs(fract(u2*.5)*2.-1.); vec3 p=mix(textureLod(uSkyTex,uv,lod).rgb,textureLod(uSkyTex,vec2(u2,uv.y),lod).rgb,.5*smoothstep(.62,1.,side)); float L=dot(p,vec3(.3,.6,.1));
 p*=1.+L*1.6; // recover highlights
 vec3 away=mix(vec3(.46,.31,.40),vec3(.20,.17,.33),smoothstep(0.,.8,el))*(.55+L*1.5); p=mix(p,away,smoothstep(.22,.8,side)*.85);
 vec3 gold=mix(vec3(1.05,.62,.34),vec3(.34,.38,.52),smoothstep(0.,.9,el))+L*vec3(.7,.38,.2); p=mix(p,gold,uGold*.62); p*=mix(1.,.36,uDusk); return p; }
vec3 skyBase(vec3 d,float lod){ float y=max(d.y,0.); float s=max(dot(d,uSun),0.); vec3 c=skyPhoto(d,lod); c=mix(hazeCol(d,uHor),c,1.-exp(-y*15.)); c+=uGlow*(pow(s,8.)*.10+pow(s,60.)*.20+pow(s,700.)*1.1)*mix(.4,1.,exp(-y*3.)); return c; }
`;
const skyFrag = SKY + `varying vec3 vD; uniform float uEnv; float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){ vec3 d=normalize(vD); vec3 c=skyBase(d,uEnv>.5?4.:0.);
 float disc=smoothstep(.99985,.99993,dot(d,uSun)); if(uEnv<.5) c+=uSunCol*disc*14.*smoothstep(-.004,.006,d.y);
 vec2 q=vec2(atan(d.x,d.z)*160.,d.y*260.); float r=h2(floor(q)); vec2 f=fract(q)-.5; c+=step(.9972,r)*smoothstep(.22,.0,length(f))*uDusk*smoothstep(.18,.6,d.y)*.8*(1.-uEnv);
 if(d.y<0.) c=mix(c,vec3(.10,.055,.035)*uHor.r*1.4,smoothstep(0.,uEnv>.5?-.06:-.3,d.y));
 if(uEnv>.5){ float eL=dot(c,vec3(.2126,.7152,.0722)); c=mix(c,eL*vec3(1.02,.98,1.06),.42); }
 gl_FragColor=vec4(c,1.); }`;

export class Env {
  constructor(renderer, scene) {
    this.r = renderer; this.scene = scene; this.el = -99; this.target = 2.4; scene.fog = new THREE.FogExp2(0xffffff, 0.0011);
    const mk = (env) => new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: { ...U, uEnv: { value: env } }, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }', fragmentShader: skyFrag, toneMapped: false }));
    this.sky = mk(0); this.sky.frustumCulled = false; this.sky.renderOrder = 50; scene.add(this.sky);
    this.envScene = new THREE.Scene(); const e = mk(1); e.frustumCulled = false; this.envScene.add(e); this.pm = new THREE.PMREMGenerator(renderer);
    const l = this.light = new THREE.DirectionalLight(0xffffff, 1); l.castShadow = true; l.shadow.mapSize.set(4096, 4096); l.shadow.bias = -0.00022; l.shadow.normalBias = 0.035; scene.add(l, l.target); this.range = 62;
  }
  set(deg) {
    this.el = deg; const S = THREE.MathUtils.smoothstep, e = THREE.MathUtils.degToRad(deg), k = S(deg, 2.5, 9), D = 1 - S(deg, -3.5, 1.2);
    sunDir.set(Math.sin(AZ) * Math.cos(e), Math.sin(e), -Math.cos(AZ) * Math.cos(e)).normalize(); const mix = (u, a, b, c) => u.value.setRGB(...a.map((v, i) => { const q = v + (b[i] - v) * k; return q + (c[i] - q) * D; }));
    mix(U.uHor, [.62, .27, .19], [.82, .52, .35], [.24, .11, .13]); mix(U.uGlow, [1.7, .62, .18], [1.9, 1.1, .5], [.5, .14, .05]); mix(U.uSunCol, [1, .42, .12], [1, .66, .34], [.8, .16, .03]);
    U.uDusk.value = D; U.uGold.value = k; this.scene.fog.color.copy(U.uHor.value); this.light.color.setRGB(1, .43 + .20 * k, .15 + .22 * k); this.light.intensity = (6.5 + 3 * k) * S(deg, -2.2, 1.5);
    const old = this.rt; this.rt = this.pm.fromScene(this.envScene, 0, .1, 10); this.scene.environment = this.rt.texture; this.scene.environmentIntensity = 1.75 + .5 * D; old?.dispose();
  }
  update(dt, focus, fwd) {
    if (Math.abs(this.target - this.el) > .15) this.set(this.el < -50 ? this.target : this.el + Math.sign(this.target - this.el) * Math.min(Math.abs(this.target - this.el), Math.max(.15, dt * 2)));
    U.uTime.value += dt; const l = this.light, c = l.shadow.camera, R = this.range, d = this.ld ||= new THREE.Vector3(); d.copy(sunDir); d.y = Math.max(d.y, .085); d.normalize();
    const f = new THREE.Vector3(focus.x + fwd.x * R * .55, focus.y, focus.z + fwd.z * R * .55), right = new THREE.Vector3(0, 1, 0).cross(d).normalize(), up = d.clone().cross(right), tx = 2 * R / l.shadow.mapSize.x;
    const a = Math.round(f.dot(right) / tx) * tx, b = Math.round(f.dot(up) / tx) * tx, w = f.dot(d); f.set(0, 0, 0).addScaledVector(right, a).addScaledVector(up, b).addScaledVector(d, w); l.target.position.copy(f); l.position.copy(f).addScaledVector(d, 190);
    if (c.right !== R) { c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.near = 1; c.far = 331; c.updateProjectionMatrix(); l.shadow.radius = 1 / (2 * R); }
  }
}

// ---- real planar reflection (river, puddles) ----
export class Mirror {
  constructor() { this.rt = new THREE.WebGLRenderTarget(960, 540, { type: THREE.HalfFloatType, samples: 2 }); this.cam = new THREE.PerspectiveCamera(); this.hide = []; }
  render(r, scene, cam, y) {
    if (cam.position.y - y < .05) { U.uReflOn.value = 0; return; } const v = this.cam, p = cam.position, d = cam.getWorldDirection(new THREE.Vector3()), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    v.position.set(p.x, 2 * y - p.y, p.z); v.up.set(up.x, -up.y, up.z).negate(); v.up.set(-up.x, up.y, -up.z); v.lookAt(p.x + d.x, 2 * y - p.y - d.y, p.z + d.z); v.far = 2500; v.near = cam.near; v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix);
    U.uReflM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, y - .04, 0)).applyMatrix4(v.matrixWorldInverse), cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), M = v.projectionMatrix, e = M.elements;
    const q = new THREE.Vector4((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; v.projectionMatrixInverse.copy(M).invert();
    const vis = this.hide.map((o) => o.visible); this.hide.forEach((o) => { o.visible = false; }); U.uRefl.value = black; U.uReflOn.value = 0; const au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.rt); r.clear(); r.render(scene, v); r.setRenderTarget(null); r.shadowMap.autoUpdate = au; this.hide.forEach((o, i) => { o.visible = vis[i]; }); U.uRefl.value = this.rt.texture; U.uReflOn.value = 1;
  }
}

// ---- layered surface material ----
const F = (a) => a.map((v) => v.toFixed(4));
export const detail = () => `uniform sampler2DArray uArr,uNrm; uniform sampler2D uNoise; const float TL[14]=float[14](${F(TILE.map((t) => 1 / t)).join(',')}); const float NK[14]=float[14](0.,.32,.55,.6,.6,.9,1.1,.5,.7,1.,.9,.6,.9,.6); const vec3 MN[14]=vec3[14](${MEAN.map((m) => `vec3(${F(m).join(',')})`).join(',')});
vec3 layerN(vec3 p, vec3 n, vec2 uv, vec3 tn, float k){ vec3 q0=dFdx(p),q1=dFdy(p); vec2 s0=dFdx(uv),s1=dFdy(uv); vec3 a=cross(q1,n),b=cross(n,q0); vec3 T=a*s0.x+b*s1.x, B=a*s0.y+b*s1.y; float d=max(dot(T,T),dot(B,B)); float sc=d==0.?0.:inversesqrt(d); return normalize(T*(tn.x*sc*k)+B*(tn.y*sc*k)+n*tn.z); }
vec3 unN(vec4 t){ vec2 a=t.rg*2.-1.; return vec3(a,sqrt(max(0.,1.-dot(a,a)))); }`;
export function uber({ paint = false, ao = false, glass = false } = {}) {
  const m = new THREE.MeshStandardMaterial(glass ? { transparent: true, depthWrite: false, opacity: .42 } : { side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uArr: U.uArr, uNrm: U.uNrm, uNoise: U.uNoise, uDusk: U.uDusk });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 aCol; attribute vec4 aMat; varying vec3 vC; flat varying vec4 vM; varying vec2 vU; varying vec3 vWp; ${paint ? 'attribute vec3 iPaint;' : ''} ${ao ? 'attribute float aAO; varying float vAO;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vC=aCol; vM=aMat; vU=uv; vWp=position; ${paint ? 'if(aCol.r<0.) vC=iPaint*(-aCol.r);' : ''} ${ao ? 'vAO=aAO;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vC; flat varying vec4 vM; varying vec2 vU; varying vec3 vWp; uniform float uDusk; ${ao ? 'varying float vAO;' : ''} ${detail()} vec4 gN; float gAO;`)
      .replace('#include <color_fragment>', `diffuseColor.rgb=vC; gN=vec4(.5,.5,1.,1.); gAO=1.; { int L=int(vM.w+.5); if(L>0){ vec3 q=vec3(vU*TL[L],float(L)); vec4 t=texture(uArr,q); gN=texture(uNrm,q); gAO=gN.b; diffuseColor.rgb*=min(t.rgb/MN[L],vec3(2.6))*mix(.6,1.,gAO); float n=texture2D(uNoise,vU*.021).r+texture2D(uNoise,vU*.13).g*.5; diffuseColor.rgb*=.72+n*.38; } } ${ao ? 'gAO*=vAO; diffuseColor.rgb*=mix(.8,1.,vAO);' : ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vM.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vM.y;')
      .replace('#include <normal_fragment_maps>', 'if(vM.w>.5) normal=layerN(-vViewPosition,normal,vU*TL[int(vM.w+.5)],unN(gN),NK[int(vM.w+.5)]);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vC*vM.z*(.8+uDusk*.8);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gAO; reflectedLight.indirectSpecular*=gAO;');
    if (glass) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n { float fr=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.); float sp=max(max(totalSpecular.r,totalSpecular.g),totalSpecular.b); gl_FragColor.a=clamp(.20+fr*.6+sp*.5,0.,1.); }');
  };
  m.customProgramCacheKey = () => 'uber' + paint + ao + glass; return m;
}

// ---- post ----
const VS = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
const AOmat = () => new THREE.ShaderMaterial({ uniforms: { tD: { value: null }, uP: { value: new THREE.Matrix4() }, uI: { value: new THREE.Matrix4() }, uR: { value: new THREE.Vector2() } }, vertexShader: VS, fragmentShader: `varying vec2 v; uniform sampler2D tD; uniform mat4 uP,uI; uniform vec2 uR;
 vec3 pos(vec2 u){ float z=texture2D(tD,u).r; vec4 q=uI*vec4(vec3(u,z)*2.-1.,1.); return q.xyz/q.w; }
 void main(){ vec3 p=pos(v); if(-p.z>150.){ gl_FragColor=vec4(1.,-p.z,0.,1.); return; } vec2 e=1./uR; vec3 r=pos(v+vec2(e.x,0.))-p,l=p-pos(v-vec2(e.x,0.)),t=pos(v+vec2(0.,e.y))-p,b=p-pos(v-vec2(0.,e.y)); vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
  float phi=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832; float o=0.; for(int s=0;s<2;s++){ float R=s==0?.28:1.1; float sr=min(R*uP[1][1]*.5/-p.z,.22); for(int i=0;i<9;i++){ float a=float(i)*2.39996+phi+float(s); float q=sqrt((float(i)+.5)/9.)*sr; vec3 d=pos(v+vec2(cos(a)*uR.y/uR.x,sin(a))*q)-p; float dd=dot(d,d); float f=max(R*R-dd,0.)/(R*R); o+=f*f*max(dot(d,n)-.004*-p.z-.006,0.)/(sqrt(dd)+.004)*(s==0?.9:1.1); } }
  gl_FragColor=vec4(clamp(1.-o*.17,0.,1.),-p.z,0.,1.); }` });
const Comp = { uniforms: { tDiffuse: { value: null }, tMain: { value: null }, tAO: { value: null }, uR: { value: new THREE.Vector2() } }, vertexShader: VS, fragmentShader: `varying vec2 v; uniform sampler2D tMain,tAO; uniform vec2 uR; void main(){ vec4 c=texture2D(tMain,v); { float mc=max(c.r,max(c.g,c.b)); c.rgb*=min(1.,(4.+(mc-4.)*.12)/max(mc,1e-4)); } float z=texture2D(tAO,v).g,a=0.,w=0.; for(int i=-2;i<=1;i++)for(int j=-2;j<=1;j++){ vec2 q=texture2D(tAO,v+(vec2(i,j)+.5)/uR).rg; float k=exp(-abs(q.g-z)/(z*.02+.02)*1.); a+=q.r*k; w+=k; } a=w>0.?a/w:1.; a=mix(a,1.,smoothstep(50.,140.,z)); a=mix(a,1.,smoothstep(.8,3.,dot(c.rgb,vec3(.333)))*.7); gl_FragColor=vec4(min(c.rgb*mix(vec3(a),vec3(1.),a*.0)*mix(vec3(1.02,.98,.97),vec3(1.),a),vec3(60.)),1.); }` };
const Final = { uniforms: { tDiffuse: { value: null }, uS: { value: new THREE.Vector3() }, uT: U.uTime, uAsp: { value: 1 }, uExp: { value: 1.22 }, uFade: { value: 1 } }, vertexShader: VS,
  fragmentShader: `varying vec2 v; uniform sampler2D tDiffuse; uniform vec3 uS; uniform float uT,uAsp,uExp,uFade; float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  vec3 aces(vec3 x){ x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x; vec3 a=x*(x+.0245786)-.000090537, b=x*(.983729*x+.4329510)+.238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.); }
  void main(){ vec2 e=v-.5; float r2=dot(e,e); vec2 ca=e*r2*.004; vec3 c=vec3(texture2D(tDiffuse,v+ca).r,texture2D(tDiffuse,v).g,texture2D(tDiffuse,v-ca).b);
   if(uS.z>0.){ vec2 d=(uS.xy-v)/20.; vec2 p=v+d*h(v+fract(uT)); vec3 a=vec3(0.); float w=1.; for(int i=0;i<20;i++){ vec3 q=min(texture2D(tDiffuse,clamp(p,.001,.999)).rgb,vec3(4.)); a+=vec3(1.,.5,.2)*max(dot(q,vec3(.5,.35,.15))-1.3,0.)*w; w*=.94; p+=d; } c+=a*.012*uS.z*exp(-length((uS.xy-v)*vec2(uAsp,1.))*2.2); }
   c*=uExp; c=aces(c); float L=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(L),c,1.12); c=mix(c,c*vec3(1.05,.985,.96)+vec3(.010,.003,.011)*(1.-L),.9); c*=1.-r2*.7; c*=uFade;
   c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); c+=(h(v*917.+fract(uT*7.))-.5)*.016; gl_FragColor=vec4(c,1.); }` };
export class Post {
  constructor(renderer, scene, camera) {
    this.r = renderer; this.scene = scene; this.cam = camera; const z = new THREE.Vector2(4, 4);
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.FloatType);
    this.aoRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.ao = AOmat(); this.fsq = new FullScreenQuad(this.ao);
    this.c = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType })); this.comp = new ShaderPass(Comp); this.c.addPass(this.comp); this.bloom = new UnrealBloomPass(z, .24, .8, 1.25); this.c.addPass(this.bloom); this.f = new ShaderPass(Final); this.f.uniforms.uT = U.uTime; this.c.addPass(this.f); this.v = new THREE.Vector3(); this.aoOn = true;
  }
  size(w, h, pr) { const W = Math.round(w * pr), H = Math.round(h * pr); this.c.setPixelRatio(pr); this.c.setSize(w, h); this.main.setSize(W, H); const aw = W >> 1, ah = H >> 1; this.aoRT.setSize(aw, ah); this.ao.uniforms.uR.value.set(aw, ah); this.comp.uniforms.uR.value.set(aw, ah); this.f.uniforms.uAsp.value = w / h; }
  render(dt) {
    const r = this.r; r.setRenderTarget(this.main); r.clear(); r.render(this.scene, this.cam); this.calls = r.info.render.calls; this.tris = r.info.render.triangles;
    this.ao.uniforms.tD.value = this.main.depthTexture; this.ao.uniforms.uP.value.copy(this.cam.projectionMatrix); this.ao.uniforms.uI.value.copy(this.cam.projectionMatrixInverse); r.setRenderTarget(this.aoRT); this.fsq.render(r); r.setRenderTarget(null);
    this.comp.uniforms.tMain.value = this.main.texture; this.comp.uniforms.tAO.value = this.aoRT.texture;
    const v = this.v.copy(sunDir).multiplyScalar(1000).add(this.cam.position).project(this.cam), fw = this.cam.getWorldDirection(new THREE.Vector3()).dot(sunDir); this.f.uniforms.uS.value.set(v.x * .5 + .5, v.y * .5 + .5, THREE.MathUtils.smoothstep(fw, .2, .7) * THREE.MathUtils.smoothstep(sunDir.y, -.03, .02)); this.c.render(dt);
  }
}
