// Photographic PBR layers (albedo array + normal/AO array), procedural noise, painted signs.
import * as THREE from 'three';
import { rng } from './core.js';
const LAYERS = ['asphalt', 'dirt', 'turf', 'stubble', 'rock', 'bark', 'concrete', 'mudwall', 'khapra', 'brick', 'plaster', 'tin', 'paver'];
export const TEX = { none: 0 }; LAYERS.forEach((l, i) => { TEX[l] = i + 1; });
Object.assign(TEX, { cloth: 0, thatch: TEX.stubble, mud: TEX.mudwall, grass: TEX.turf, wood: TEX.bark });
export const TILE = [1, 3, 3, 3.2, 4, 5, 1.1, 3, 2.5, 2, 2, 3, 2, 2];
export const MEAN = [[1, 1, 1]];
export async function layers() {
  const load = (u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
  const mk = async (pre, S, srgb) => {
    const d = new Uint8Array(S * S * 4 * (LAYERS.length + 1)).fill(255), c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true });
    const im = await Promise.all(LAYERS.map((l) => load(`tex/${pre}_${l}.webp`)));
    im.forEach((m, i) => { g.drawImage(m, 0, 0, S, S); const p = g.getImageData(0, 0, S, S).data; d.set(p, (i + 1) * S * S * 4); if (srgb) { const a = [0, 0, 0]; let n = 0; for (let k = 0; k < p.length; k += 404) { for (let q = 0; q < 3; q++) a[q] += Math.pow(p[k + q] / 255, 2.2); n++; } MEAN[i + 1] = a.map((v) => v / n); } });
    if (!srgb) for (let k = 0; k < S * S * 4; k += 4) { d[k] = d[k + 1] = 128; }
    const t = new THREE.DataArrayTexture(d, S, S, LAYERS.length + 1); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = srgb ? 12 : 6; t.needsUpdate = true; return t;
  };
  return Promise.all([mk('s', 1024, true), mk('n', 512, false)]);
}
// tileable value-noise
function tnoise(seed) { const r = rng(seed), G = 64, g = Float32Array.from({ length: G * G }, () => r()); return (x, y, f) => { x *= f; y *= f; let xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const X = (n) => ((n % f) + f) % f, a = g[(X(yi) % G) * G + X(xi) % G], b = g[(X(yi) % G) * G + X(xi + 1) % G], c = g[(X(yi + 1) % G) * G + X(xi) % G], d = g[(X(yi + 1) % G) * G + X(xi + 1) % G]; return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }; }
const tn = [1, 2, 3].map(tnoise);
const tf = (k, x, y, f, o) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * tn[(k + i) % 3](x, y, Math.min(f, 256)); f *= 2; a *= 0.5; } return s / (1 - Math.pow(0.5, o)); };
export function noiseTex() {
  const n = 256, d = new Uint8Array(n * n * 4); let o = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / n, y = j / n; d[o++] = tf(0, x, y, 4, 6) * 255; d[o++] = tf(1, x, y, 8, 5) * 255; d[o++] = tf(2, x, y, 16, 4) * 255; d[o++] = tf(1, x, y, 32, 3) * 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

function canvasTex(w, h, draw, opt = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; Object.assign(t, opt); return t;
}
// ---- signs atlas: 4 columns x 16 rows of 512x128 cells ----
export const SIGNS = {};
export const SIGN_COLS = 4, SIGN_ROWS = 16;
export function signAtlas() {
  const F = '"Kohinoor Devanagari","Noto Sans Devanagari","Mangal","Nirmala UI",sans-serif';
  const list = [
    // shops (index 0..23)
    ['shop', 'श्री राम किराना स्टोर्स', 'GENERAL & KIRANA', '#b3221a', '#ffe9b0'], ['shop', 'महादेव मोबाइल', 'RECHARGE · REPAIR', '#123f86', '#ffffff'], ['shop', 'साहू मेडिकल स्टोर', 'CHEMIST & DRUGGIST', '#ffffff', '#15803d'], ['shop', 'जय भोले स्वीट्स', 'मिठाई · नमकीन', '#f2b705', '#9b1313'],
    ['shop', 'वर्मा इलेक्ट्रिकल्स', 'FAN · WIRE · MOTOR', '#0d6b57', '#fff6cf'], ['shop', 'न्यू फैशन टेलर्स', 'LADIES & GENTS', '#7a1c5b', '#ffe4f2'], ['shop', 'छत्तीसगढ़ हार्डवेयर', 'PAINT · PIPE · CEMENT', '#e65f0c', '#ffffff'], ['shop', 'खारून बुक डिपो', 'STATIONERY · XEROX', '#1d3557', '#ffd166'],
    ['shop', 'देवांगन वस्त्रालय', 'साड़ी · कोसा सिल्क', '#8c1c13', '#ffd9a0'], ['shop', 'पटेल ऑटो पार्ट्स', 'ALL TWO WHEELERS', '#222831', '#ffcc29'], ['shop', 'निषाद मोटर गैरेज', 'PUNCTURE · SERVICE', '#eeeeee', '#b3221a'], ['shop', 'शिवम हेयर सैलून', 'A/C MENS PARLOUR', '#0b3c5d', '#e8f1f2'],
    ['shop', 'अन्नपूर्णा डेयरी', 'दूध · दही · पनीर', '#ffffff', '#1f5fa8'], ['shop', 'यादव फल भंडार', 'FRESH FRUIT', '#2e7d32', '#fff59d'], ['shop', 'ओम फोटो स्टूडियो', 'PHOTO · FRAME', '#4a148c', '#ffe57f'], ['shop', 'अमलेश्वर बेकरी', 'CAKE · TOAST · CHAI', '#ad3e1f', '#fff1d6'],
    ['shop', 'चाय · समोसा · पोहा', 'GARAM CHAI 24x7', '#c62828', '#fff3c4'], ['shop', 'गुपचुप चाट सेंटर', 'गुपचुप · चाट · टिक्की', '#ff8f00', '#4e0f0f'], ['shop', 'गन्ना रस', 'FRESH JUICE', '#558b2f', '#ffffff'], ['shop', 'फरा · चीला · बड़ा', 'छत्तीसगढ़ी नाश्ता', '#5d4037', '#ffe082'],
    ['shop', 'पंजाबी तड़का ढाबा', 'FAMILY RESTAURANT', '#b71c1c', '#ffeb3b'], ['shop', 'शासकीय प्राथमिक शाला', 'GOVT. PRIMARY SCHOOL', '#f3e3b3', '#1a3f7a'], ['shop', 'ग्राम पंचायत भवन', 'जिला दुर्ग (छ.ग.)', '#ead9b0', '#7b2d12'], ['shop', 'ॐ नमः शिवाय', 'महादेव घाट', '#e8641b', '#fffbe6'],
    // road signs
    ['road', 'महादेव घाट', 'MAHADEV GHAT  2 km ↑'], ['road', 'अमलेश्वर', 'AMLESHWAR  4 km ↑'], ['road', 'खारून नदी', 'KHARUN RIVER'], ['road', 'पाटन', 'PATAN  26 km ↑'],
    ['road', 'दुर्ग  Durg 31 ↑', 'रायपुर  Raipur 14 ↶'], ['road', 'डोंगरी व्यू पॉइंट', 'VIEW POINT  2 km ↑'], ['road', 'रायपुरा चौक', 'RAIPURA CHOWK'], ['road', 'अमलेश्वर में स्वागत है', 'WELCOME TO AMLESHWAR'],
    // petrol
    ['fuel', 'जय भारत पेट्रोल पंप', 'JAI BHARAT FUELS'], ['price', 'PETROL', 'DIESEL', '#fff', '#0b3a75'], ['warn', 'धीरे चलें', 'GO SLOW'], ['warn', 'आगे तीव्र मोड़', 'SHARP BEND AHEAD'],
    // truck
    ['truck', 'HORN OK PLEASE', 'जय माता दी'], ['truck', 'बुरी नज़र वाले', 'तेरा मुँह काला'], ['plate', 'CG 04 MK 2107'], ['plate', 'CG 07 BT 4481'],
    // wall paint
    ['wall', 'स्वच्छ रायपुर', 'सुंदर रायपुर', '#2a6f97'], ['wall', 'बेटी बचाओ', 'बेटी पढ़ाओ', '#b0413e'], ['wall', 'पानी बचाओ', 'जीवन बचाओ', '#1f7a5c'], ['wall', 'सुपर सीमेंट', 'मजबूत घर की पहचान', '#c58b14'],
    ['bus', 'रायपुर ⇄ पाटन', 'अमलेश्वर · महादेव घाट'], ['stop', 'बस स्टॉप', 'BUS STOP'], ['chev', '', ''], ['km', 'दुर्ग', '28']];
  return canvasTex(2048, 2048, (g, W, H) => {
    const cw = W / SIGN_COLS, ch = H / SIGN_ROWS, r = rng(9); g.textAlign = 'center'; g.textBaseline = 'middle';
    list.forEach((e, i) => {
      const [k, a, b, bg, fg] = e, x = (i % SIGN_COLS) * cw, y = Math.floor(i / SIGN_COLS) * ch; (SIGNS[k] ||= []).push(i);
      g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, cw, ch); g.clip();
      const fit = (t, size, yy, col, w = cw - 36, wt = 700) => { g.font = `${wt} ${size}px ${F}`; g.fillStyle = col; g.fillText(t, cw / 2, yy, w); };
      if (k === 'shop' || k === 'bus' || k === 'fuel' || k === 'stop') {
        const B = { bus: '#101418', fuel: '#0b3a75', stop: '#15508f' }[k] || bg, C = { bus: '#ffb52e', fuel: '#fff', stop: '#fff' }[k] || fg; g.fillStyle = B; g.fillRect(0, 0, cw, ch);
        const gr = g.createLinearGradient(0, 0, 0, ch); gr.addColorStop(0, 'rgba(255,255,255,.14)'); gr.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = gr; g.fillRect(0, 0, cw, ch);
        g.strokeStyle = C; g.lineWidth = 3; g.globalAlpha = .5; g.strokeRect(7, 7, cw - 14, ch - 14); g.globalAlpha = 1; fit(a, 54, 50, C); fit(b, 26, 101, C, cw - 60, 600);
      } else if (k === 'road') { g.fillStyle = '#0d5c3a'; g.fillRect(0, 0, cw, ch); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(6, 6, cw - 12, ch - 12); fit(a, 48, 44, '#fff'); fit(b, 32, 96, '#fff'); }
      else if (k === 'price') { g.fillStyle = bg; g.fillRect(0, 0, cw, ch); g.fillStyle = '#0b3a75'; g.fillRect(0, 0, cw, 10); g.textAlign = 'left'; g.font = `700 38px ${F}`; g.fillStyle = fg; g.fillText('PETROL', 24, 44); g.fillText('DIESEL', 24, 94); g.textAlign = 'right'; g.fillStyle = '#c22'; g.fillText('100.42', cw - 24, 44); g.fillText('93.39', cw - 24, 94); }
      else if (k === 'warn') { g.fillStyle = '#f3c614'; g.fillRect(0, 0, cw, ch); g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(7, 7, cw - 14, ch - 14); fit(a, 50, 46, '#111'); fit(b, 32, 98, '#111'); }
      else if (k === 'truck') { g.fillStyle = '#d8420f'; g.fillRect(0, 0, cw, ch); g.fillStyle = '#f6c51c'; g.fillRect(0, 0, cw, 12); g.fillRect(0, ch - 12, cw, 12); fit(a, 50, 48, '#fff8d8'); fit(b, 32, 95, '#ffe34d'); }
      else if (k === 'plate') { g.fillStyle = '#f5f3ea'; g.fillRect(0, 0, cw, ch); fit(a, 74, 68, '#111', cw - 30, 800); }
      else if (k === 'wall') { g.fillStyle = '#e9e2d0'; g.fillRect(0, 0, cw, ch); fit(a, 56, 46, bg); fit(b, 38, 98, bg); }
      else if (k === 'chev') { g.fillStyle = '#e8b80f'; g.fillRect(0, 0, cw, ch); g.fillStyle = '#111'; for (let q = -1; q < 7; q++) { const X = q * 86; g.beginPath(); g.moveTo(X, 0); g.lineTo(X + 43, 0); g.lineTo(X + 86, 64); g.lineTo(X + 43, 128); g.lineTo(X, 128); g.lineTo(X + 43, 64); g.fill(); } }
      else if (k === 'km') { g.fillStyle = '#f4f1e6'; g.fillRect(0, 0, cw, ch); fit(a, 54, 42, '#111'); fit(b, 54, 98, '#111'); }
      // weathering
      for (let q = 0; q < 26; q++) { g.fillStyle = `rgba(60,38,20,${r.r(.03, .13)})`; const X = r() * cw; g.fillRect(X, r() * ch * .6, r.r(1, 5), r.r(20, 110)); }
      g.restore();
    });
  });
}
