// Boîte à outils des lieux : hasard reproductible, bruit, textures peintes par le code,
// assembleur de géométries (fusion par matériau = peu d'appels de dessin, important sur Quest)
import * as THREE from '../../../lib/three.module.js';
export { THREE };

/* ---------- Hasard reproductible ---------- */
function mulberry(s) { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let _r = mulberry(1);
export function seed(s) { _r = mulberry(s); }
export const rand = () => _r();
export const rnd = (a, b) => a + _r() * (b - a);
export const pick = arr => arr[(_r() * arr.length) | 0];
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ---------- Bruit de valeur périodique + fbm ---------- */
function valueNoise(period, s) {
  const r = mulberry(s), g = new Float32Array(period * period); for (let i = 0; i < g.length; i++) g[i] = r();
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const x0 = ((xi % period) + period) % period, y0 = ((yi % period) + period) % period, x1 = (x0 + 1) % period, y1 = (y0 + 1) % period;
    const a = g[y0 * period + x0], b = g[y0 * period + x1], c = g[y1 * period + x0], d = g[y1 * period + x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
export function fbm(period = 8, oct = 5, s = 1) {
  const ns = []; for (let o = 0; o < oct; o++) ns.push(valueNoise(period << o, s * 7919 + o * 131));
  return (x, y) => { let t = 0, a = 1, n = 0, f = 1; for (let o = 0; o < oct; o++) { t += a * ns[o](x * f, y * f); n += a; a *= 0.5; f *= 2; } return t / n; };
}
const noiseCache = {};
export function noiseCanvas(size = 256, period = 8, oct = 5, s = 1) {
  const k = [size, period, oct, s].join(); if (noiseCache[k]) return noiseCache[k];
  const cv = canvas(size, size), c = cv.getContext('2d'), im = c.createImageData(size, size), f = fbm(period, oct, s);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const v = clamp((f(x / size * period, y / size * period) - 0.5) * 2.4 + 0.5, 0, 1) * 255, i = (y * size + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  c.putImageData(im, 0, 0); return (noiseCache[k] = cv);
}
// Remplit une zone avec du bruit (mélangé), étiré en sx / sy (puissances de 2 = sans couture)
export function noiseFill(c, w, h, { sx = 1, sy = 1, alpha = 0.3, op = 'overlay', period = 8, oct = 5, s = 1, size = 256 } = {}) {
  const p = c.createPattern(noiseCanvas(size, period, oct, s), 'repeat'); p.setTransform(new DOMMatrix().scale(sx, sy));
  c.save(); c.globalAlpha = alpha; c.globalCompositeOperation = op; c.fillStyle = p; c.fillRect(0, 0, w, h); c.restore();
}

/* ---------- Textures ---------- */
export function canvas(w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; }
export function tex(cv, { repeat, srgb = true, mips = true } = {}) {
  const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; if (repeat) t.repeat.set(repeat[0], repeat[1]); t.anisotropy = 8;
  if (!mips) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  return t;
}
export function paint(w, h, fn, opt) { const cv = canvas(w, h); fn(cv.getContext('2d'), w, h); return tex(cv, opt); }
// Texture pixel par pixel : fn(u, v, out) remplit out = [r, g, b, a?] (0–255) ; renvoie aussi un relief si out[4] est donné
export function pixels(w, h, fn, { bump = false, alpha = false, ...opt } = {}) {
  const cv = canvas(w, h), c = cv.getContext('2d'), im = c.createImageData(w, h); let bcv, bim;
  if (bump) { bcv = canvas(w, h); bim = bcv.getContext('2d').createImageData(w, h); }
  const o = [0, 0, 0, 255, 128];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    o[3] = 255; fn(x / w, y / h, o); const i = (y * w + x) * 4;
    im.data[i] = o[0]; im.data[i + 1] = o[1]; im.data[i + 2] = o[2]; im.data[i + 3] = alpha ? o[3] : 255;
    if (bump) { bim.data[i] = bim.data[i + 1] = bim.data[i + 2] = o[4]; bim.data[i + 3] = 255; }
  }
  c.putImageData(im, 0, 0); const map = tex(cv, opt);
  if (!bump) return map;
  bcv.getContext('2d').putImageData(bim, 0, 0); return { map, bump: tex(bcv, { ...opt, srgb: false }) };
}
const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export { hex };

// Parquet / planches : grain étiré, joints, nœuds
export function woodTex({ w = 1024, h = 1024, base = '#9b6b43', planks = 8, var: vr = 0.12, gaps = true, knots = true, grain = 0.35, s = 1, staggered = true } = {}) {
  const cv = canvas(w, h), c = cv.getContext('2d'), bc = canvas(w, h), b = bc.getContext('2d');
  c.fillStyle = base; c.fillRect(0, 0, w, h); b.fillStyle = '#888'; b.fillRect(0, 0, w, h);
  const ph = h / planks, r = mulberry(s * 31 + 7);
  for (let row = 0; row < planks; row++) {
    const y = row * ph; let x = staggered ? -r() * w * 0.5 : 0;
    while (x < w) {
      const len = staggered ? w * (0.35 + r() * 0.4) : w; const l = (r() - 0.5) * vr * 2;
      c.fillStyle = l > 0 ? `rgba(255,235,205,${l})` : `rgba(40,20,5,${-l})`;
      for (const xx of [x, x - w, x + w]) c.fillRect(xx, y, len, ph);
      if (gaps) { for (const xx of [x, x - w, x + w]) { c.fillStyle = 'rgba(30,15,5,0.45)'; c.fillRect(xx + len - 1.5, y, 1.5, ph); b.fillStyle = '#222'; b.fillRect(xx + len - 2, y, 2, ph); } }
      if (knots && r() < 0.35) { const kx = x + r() * len, ky = y + ph * (0.25 + r() * 0.5), rad = 3 + r() * 7; for (const xx of [kx, kx - w, kx + w]) { const g = c.createRadialGradient(xx, ky, 0, xx, ky, rad * 2.2); g.addColorStop(0, 'rgba(50,25,8,0.75)'); g.addColorStop(0.5, 'rgba(70,40,15,0.35)'); g.addColorStop(1, 'rgba(70,40,15,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(xx, ky, rad * 3, rad * 1.4, 0, 0, 7); c.fill(); } }
      x += len;
    }
    if (gaps) { c.fillStyle = 'rgba(30,15,5,0.5)'; c.fillRect(0, y + ph - 2, w, 2); b.fillStyle = '#222'; b.fillRect(0, y + ph - 2.5, w, 2.5); }
  }
  noiseFill(c, w, h, { sx: 8, sy: 0.25, alpha: grain, op: 'multiply', s: s + 3 });
  noiseFill(c, w, h, { sx: 4, sy: 0.125, alpha: grain * 0.5, op: 'overlay', s: s + 5, period: 16 });
  noiseFill(c, w, h, { sx: 2, sy: 2, alpha: 0.12, op: 'soft-light', s: s + 9 });
  noiseFill(b, w, h, { sx: 8, sy: 0.25, alpha: 0.3, op: 'overlay', s: s + 3 });
  return { map: tex(cv), bump: tex(bc, { srgb: false }) };
}
// Enduit, peinture, béton
export function plasterTex({ w = 512, base = '#ece6da', amt = 0.18, s = 2, speck = 0, stains = 0 } = {}) {
  const cv = canvas(w, w), c = cv.getContext('2d'), bc = canvas(w, w), b = bc.getContext('2d');
  c.fillStyle = base; c.fillRect(0, 0, w, w); b.fillStyle = '#888'; b.fillRect(0, 0, w, w);
  noiseFill(c, w, w, { sx: 2, sy: 2, alpha: amt, op: 'overlay', s, period: 4 });
  noiseFill(c, w, w, { sx: 0.5, sy: 0.5, alpha: amt * 0.7, op: 'soft-light', s: s + 1, period: 16 });
  noiseFill(b, w, w, { sx: 0.5, sy: 0.5, alpha: 0.8, op: 'source-over', s: s + 2, period: 16 });
  const r = mulberry(s);
  for (let k = 0; k < speck; k++) { c.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.05 + r() * 0.15})`; const x = r() * w, y = r() * w, d = 0.5 + r() * 1.8; c.fillRect(x, y, d, d); b.fillStyle = '#333'; b.fillRect(x, y, d, d); }
  for (let k = 0; k < stains; k++) { const x = r() * w, y = r() * w, rad = 20 + r() * 80; const g = c.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, 'rgba(0,0,0,0.07)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  return { map: tex(cv), bump: tex(bc, { srgb: false }) };
}
// Brique apparente
export function brickTex({ w = 1024, rows = 16, cols = 4, s = 4, palette = ['#9a4a32', '#a85a3c', '#8c3f2b', '#b06548', '#7d3a28', '#a0563a'], mortar = '#c9c0b2' } = {}) {
  const cv = canvas(w, w), c = cv.getContext('2d'), bc = canvas(w, w), b = bc.getContext('2d'), r = mulberry(s);
  c.fillStyle = mortar; c.fillRect(0, 0, w, w); b.fillStyle = '#333'; b.fillRect(0, 0, w, w);
  noiseFill(c, w, w, { sx: 1, sy: 1, alpha: 0.4, op: 'multiply', s: s + 1 });
  const bh = w / rows, bw = w / cols, m = Math.max(2, bh * 0.14);
  for (let y = 0; y < rows; y++) for (let x = -1; x <= cols; x++) {
    const x0 = x * bw + (y % 2 ? bw / 2 : 0) + m / 2, y0 = y * bh + m / 2;
    c.fillStyle = pick2(palette, r); c.fillRect(x0, y0, bw - m, bh - m);
    const sh = (r() - 0.5) * 0.25; c.fillStyle = sh > 0 ? `rgba(255,220,190,${sh})` : `rgba(20,5,0,${-sh})`; c.fillRect(x0, y0, bw - m, bh - m);
    if (r() < 0.3) { c.fillStyle = 'rgba(30,10,5,0.25)'; c.fillRect(x0, y0 + (bh - m) * 0.6, bw - m, (bh - m) * 0.4); }
    b.fillStyle = '#b8b8b8'; b.fillRect(x0 + 1, y0 + 1, bw - m - 2, bh - m - 2);
  }
  noiseFill(c, w, w, { sx: 0.5, sy: 0.5, alpha: 0.45, op: 'overlay', s: s + 2, period: 16 });
  noiseFill(b, w, w, { sx: 0.5, sy: 0.5, alpha: 0.4, op: 'overlay', s: s + 2, period: 16 });
  return { map: tex(cv), bump: tex(bc, { srgb: false }) };
}
function pick2(a, r) { return a[(r() * a.length) | 0]; }
// Tissu tissé
export function fabricTex({ w = 256, base = '#7d8f8a', s = 5, weave = 0.18 } = {}) {
  const cv = canvas(w, w), c = cv.getContext('2d'); c.fillStyle = base; c.fillRect(0, 0, w, w);
  for (let i = 0; i < w; i += 2) { c.fillStyle = `rgba(0,0,0,${weave * 0.5})`; c.fillRect(i, 0, 1, w); c.fillStyle = `rgba(255,255,255,${weave * 0.35})`; c.fillRect(0, i, w, 1); }
  noiseFill(c, w, w, { sx: 1, sy: 1, alpha: 0.25, op: 'overlay', s });
  return tex(cv);
}
// Écorce
export function barkTex({ w = 256, h = 512, dark = '#3a2a1e', light = '#7a6650', s = 6, birch = false } = {}) {
  const f = fbm(4, 5, s), g = fbm(8, 3, s + 1), D = hex(dark), L = hex(light);
  return pixels(w, h, (u, v, o) => {
    if (birch) {
      const n = f(u * 4, v * 2), stripe = g(u * 2, v * 32); const t = stripe < 0.36 ? 0.15 : 0.9 + (n - 0.5) * 0.3;
      const col = mix3([40, 36, 32], [232, 228, 218], clamp(t, 0, 1)); o[0] = col[0]; o[1] = col[1]; o[2] = col[2]; o[4] = t * 200 + 30; return;
    }
    const n = f(u * 4, v * 0.6 + f(u * 4, v) * 0.6); const crev = smooth(0.38, 0.55, n); const fine = g(u * 8, v * 4);
    const col = mix3(D, L, crev * 0.8 + fine * 0.25); o[0] = col[0]; o[1] = col[1]; o[2] = col[2]; o[4] = crev * 210 + fine * 40;
  }, { bump: true });
}
// Pierre
export function stoneTex({ w = 256, base = '#8d8b84', s = 8 } = {}) {
  const f = fbm(4, 6, s), g = fbm(16, 2, s + 2), B = hex(base);
  return pixels(w, w, (u, v, o) => { const n = f(u * 4, v * 4), sp = g(u * 16, v * 16); const k = 0.7 + n * 0.55 + (sp > 0.7 ? 0.15 : 0) - (sp < 0.25 ? 0.12 : 0); o[0] = B[0] * k; o[1] = B[1] * k; o[2] = B[2] * k; o[4] = n * 255; }, { bump: true });
}

/* ---------- Assembleur de géométries ---------- */
const gcache = new Map();
const cached = (k, mk) => { let g = gcache.get(k); if (!g) { g = mk(); gcache.set(k, g); } return g; };
export const G = {
  box: (w, h, d) => cached(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)),
  rbox: (w, h, d, r = 0.01) => cached(`rb${w},${h},${d},${r}`, () => roundBox(w, h, d, r)),
  cyl: (rt, rb, h, seg = 16, open = false) => cached(`c${rt},${rb},${h},${seg},${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open)),
  sph: (r, ws = 16, hs = 12) => cached(`s${r},${ws},${hs}`, () => new THREE.SphereGeometry(r, ws, hs)),
  plane: (w, h) => cached(`p${w},${h}`, () => new THREE.PlaneGeometry(w, h)),
  torus: (R, r, rs = 8, ts = 24, arc = Math.PI * 2) => cached(`t${R},${r},${rs},${ts},${arc}`, () => new THREE.TorusGeometry(R, r, rs, ts, arc)),
  cone: (r, h, seg = 16) => cached(`co${r},${h},${seg}`, () => new THREE.ConeGeometry(r, h, seg)),
  // plan courbé (feuilles, palmes) : la courbure suit la longueur
  bent: (w, h, bend = 0.3, segs = 4, twist = 0) => cached(`bt${w},${h},${bend},${segs},${twist}`, () => { const g = new THREE.PlaneGeometry(w, h, 2, segs); g.translate(0, h / 2, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h, x = p.getX(i); p.setZ(i, -bend * h * y * y + Math.abs(x) * twist); } g.computeVertexNormals(); return g; }),
};
export function clearGeoCache() { gcache.clear(); }
// Boîte aux arêtes arrondies (accroche la lumière, bien plus réaliste qu'un cube net)
export function roundBox(w, h, d, r) {
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2];
  const v = [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    v[0] = p.getX(i); v[1] = p.getY(i); v[2] = p.getZ(i);
    const inner = [0, 0, 0], dd = [0, 0, 0];
    for (let a = 0; a < 3; a++) { if (Math.abs(Math.abs(v[a]) - H[a]) > 1e-6) v[a] = Math.sign(v[a]) * (H[a] - r); inner[a] = clamp(v[a], -(H[a] - r), H[a] - r); dd[a] = v[a] - inner[a]; }
    const L = Math.hypot(dd[0], dd[1], dd[2]);
    if (L > 1e-9) { for (let a = 0; a < 3; a++) { dd[a] /= L; v[a] = inner[a] + dd[a] * r; } n.setXYZ(i, dd[0], dd[1], dd[2]); }
    p.setXYZ(i, v[0], v[1], v[2]);
  }
  return g;
}

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
function local(p, r, s) {
  _e.set(r ? r[0] : 0, r ? r[1] : 0, r ? r[2] : 0, r && r[3] || 'XYZ'); _q.setFromEuler(_e);
  if (s == null) _s.set(1, 1, 1); else if (typeof s === 'number') _s.set(s, s, s); else _s.set(s[0], s[1], s[2]);
  return new THREE.Matrix4().compose(_p.set(p ? p[0] : 0, p ? p[1] : 0, p ? p[2] : 0), _q, _s);
}
// B.add(géométrie, matériau, position, rotation, échelle, couleur, centreNormales)
export function builder() {
  const parts = new Map();
  const view = M => ({
    M,
    add(geo, mat, p, r, s, color, nc) { let L = parts.get(mat); if (!L) parts.set(mat, L = []); L.push({ geo, m: M.clone().multiply(local(p, r, s)), color, nc: nc ? new THREE.Vector3(...nc).applyMatrix4(M) : null }); return this; },
    box(w, h, d, mat, p, r, color) { return this.add(G.box(w, h, d), mat, p, r, null, color); },
    rbox(w, h, d, rad, mat, p, r, color) { return this.add(G.rbox(w, h, d, rad), mat, p, r, null, color); },
    at(p, r, s) { return view(M.clone().multiply(local(p, r, s))); },
  });
  const root = view(new THREE.Matrix4());
  root.parts = parts;
  root.geometries = () => { const out = new Map(); for (const [mat, L] of parts) out.set(mat, mergeParts(mat, L)); parts.clear(); return out; };
  root.build = (group, { cast = true } = {}) => { for (const [mat, geo] of root.geometries()) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast && !mat.userData.noCast; m.receiveShadow = !mat.userData.noReceive; m.matrixAutoUpdate = false; group.add(m); } };
  return root;
}
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3(), _c = new THREE.Color();
function mergeParts(mat, list) {
  let n = 0; const geos = list.map(pt => { const g = pt.geo.index ? pt.geo.toNonIndexed() : pt.geo; n += g.attributes.position.count; return g; });
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 3);
  const uvs = mat.userData.uv; let o = 0;
  list.forEach((pt, i) => {
    const g = geos[i], pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv;
    _nm.getNormalMatrix(pt.m); pt.m.decompose(_p, _q, _s); _c.set(pt.color ?? 0xffffff);
    for (let k = 0; k < pa.count; k++) {
      const j = o + k; _v.fromBufferAttribute(pa, k); _n.fromBufferAttribute(na, k);
      if (uvs) { const ax = Math.abs(_n.x), ay = Math.abs(_n.y), az = Math.abs(_n.z), x = _v.x * _s.x * uvs, y = _v.y * _s.y * uvs, z = _v.z * _s.z * uvs; let a, b; if (ay >= ax && ay >= az) { a = x; b = z; } else if (ax >= az) { a = z; b = y; } else { a = x; b = y; } U[j * 2] = a; U[j * 2 + 1] = b; }
      else if (ua) { U[j * 2] = ua.getX(k); U[j * 2 + 1] = ua.getY(k); }
      _v.applyMatrix4(pt.m);
      if (pt.nc) _n.copy(_v).sub(pt.nc).normalize(); else _n.applyMatrix3(_nm).normalize();
      P[j * 3] = _v.x; P[j * 3 + 1] = _v.y; P[j * 3 + 2] = _v.z; N[j * 3] = _n.x; N[j * 3 + 1] = _n.y; N[j * 3 + 2] = _n.z; C[j * 3] = _c.r; C[j * 3 + 1] = _c.g; C[j * 3 + 2] = _c.b;
    }
    o += pa.count; if (g !== pt.geo) g.dispose();
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
  geo.computeBoundingSphere(); mat.vertexColors = true; return geo;
}

// Matériau standard ; uv = répétitions de texture par mètre (projection « boîte » automatique)
export function M(o = {}) {
  const { uv, noCast, noReceive, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.8, ...rest });
  if (uv) m.userData.uv = uv; if (noCast) m.userData.noCast = true; if (noReceive) m.userData.noReceive = true;
  return m;
}

// Plusieurs copies d'une géométrie (arbres, herbe…) : un seul appel de dessin
export function instances(geo, mat, list, { cast = true, receive = true } = {}) {
  const im = new THREE.InstancedMesh(geo, mat, list.length), m = new THREE.Matrix4(), c = new THREE.Color();
  list.forEach((t, i) => { _e.set(t.rx || 0, t.ry || 0, t.rz || 0); _q.setFromEuler(_e); const s = t.s ?? 1; _s.set(t.sx ?? s, t.sy ?? s, t.sz ?? s); m.compose(_p.set(t.x, t.y || 0, t.z), _q, _s); im.setMatrixAt(i, m); if (t.c) im.setColorAt(i, c.set(t.c)); });
  im.castShadow = cast; im.receiveShadow = receive; im.computeBoundingSphere(); return im;
}

// Vent : fait onduler les sommets selon leur hauteur (herbe, feuillages)
export function addWind(mat, time, amp = 0.08, freq = 1.6) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = time;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = instanceMatrix[3].xyz;
      #else
        vec3 ip = (modelMatrix * vec4(position, 1.0)).xyz * 0.3;
      #endif
      float sw = sin(uTime * ${freq.toFixed(2)} + ip.x * 0.6 + ip.z * 0.45) * 0.6 + sin(uTime * ${(freq * 1.9).toFixed(2)} + ip.x * 1.7 + ip.z) * 0.3;
      float hh = max(position.y, 0.0);
      transformed.x += sw * ${amp.toFixed(3)} * hh * hh;
      transformed.z += sw * ${(amp * 0.6).toFixed(3)} * hh * hh;`);
  };
  mat.customProgramCacheKey = () => 'wind' + amp + freq;
  return mat;
}

/* ---------- Ciel : texture équirectangulaire peinte (nuages en perspective, soleil) ---------- */
export function skyTexture({ w = 1536, h = 768, zenith = '#3d78c4', horizon = '#cfe2ee', ground = '#6a7a5a', sun = [0.4, 0.6, -0.6], sunColor = '#fff4dc', glow = 0.6, glowPow = 6, clouds = 0.5, cloudColor = '#ffffff', cloudShade = '#9aa8b8', cloudLit = null, hexp = 0.55, s = 11, haze = null } = {}) {
  const Z = hex(zenith), Hc = hex(horizon), Gc = hex(ground), S = hex(sunColor), CC = hex(cloudColor), CS = hex(cloudShade), CL = cloudLit ? hex(cloudLit) : CC, HZ = haze ? hex(haze) : Hc;
  const sd = new THREE.Vector3(...sun).normalize(), f = fbm(8, 6, s), f2 = fbm(4, 3, s + 5);
  return pixels(w, h, (u, v, o) => {
    const phi = (u - 0.5) * Math.PI * 2, th = (0.5 - v) * Math.PI, cy = Math.sin(th), cr = Math.cos(th), dx = cr * Math.cos(phi), dz = cr * Math.sin(phi);
    const dot = Math.max(0, dx * sd.x + cy * sd.y + dz * sd.z);
    let col;
    if (cy >= 0) {
      col = mix3(Hc, Z, Math.pow(cy, hexp));
      col = mix3(col, HZ, Math.pow(1 - cy, 8) * 0.6);
      const gl = Math.pow(dot, glowPow) * glow + Math.pow(dot, 200) * 0.8; col = mix3(col, S, clamp(gl, 0, 1));
      if (clouds > 0 && cy > 0.015) {
        const k = 1 / (cy + 0.08), px = dx * k * 0.35 + 3.3, pz = dz * k * 0.35 + 1.7;
        let c = f(px, pz) * 0.75 + f2(px * 0.5, pz * 0.5) * 0.5 - 0.62 + clouds * 0.55; c = smooth(0.0, 0.32, c) * smooth(0.015, 0.2, cy);
        if (c > 0) { const lit = clamp(0.5 + (f(px + 0.07 * sd.x, pz + 0.07 * sd.z) - f(px, pz)) * 6, 0, 1); let cc = mix3(CS, CC, lit); cc = mix3(cc, CL, Math.pow(dot, 4)); cc = mix3(cc, Hc, Math.pow(1 - cy, 6) * 0.5); col = mix3(col, cc, c * 0.95); }
      }
    } else col = mix3(Hc, Gc, Math.pow(-cy, 0.35));
    o[0] = clamp(col[0], 0, 255); o[1] = clamp(col[1], 0, 255); o[2] = clamp(col[2], 0, 255);
  }, { mips: false });
}
// Dôme de ciel (dessiné par direction : pas de déformation)
export function skyDome(map, radius = 340) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { map: { value: map } },
    vertexShader: 'varying vec3 vd; void main(){ vd = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: 'uniform sampler2D map; varying vec3 vd; void main(){ vec3 d = normalize(vd); vec2 uv = vec2(atan(d.z, d.x) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.1415926 + 0.5); gl_FragColor = vec4(texture2D(map, uv).rgb, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), m); s.renderOrder = -10; s.frustumCulled = false; s.userData.sky = true; return s;
}

// Ombre de contact douce (sous les meubles)
let blobT = null;
export function blobMat() {
  if (!blobT) { blobT = paint(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(0.5, 'rgba(0,0,0,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }); blobT.userData.keep = true; }
  const m = new THREE.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, opacity: 0.6 });
  m.userData.noCast = true; m.userData.noReceive = true; return m;
}
// Halo lumineux (ampoules, lampes)
let glowT = null;
export function glowSprite(color = '#ffd9a0', size = 0.3, opacity = 0.8) {
  if (!glowT) { glowT = paint(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }); glowT.userData.keep = true; }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  s.scale.setScalar(size); return s;
}
// Sol en relief (heightFn(x, z)), couleurs par sommet (colorFn), uv par mètre
export function terrain(size, seg, heightFn, mat, { uv = 0.25, colorFn } = {}) {
  const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, U = g.attributes.uv, C = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, heightFn(x, z)); U.setXY(i, x * uv, z * uv); c.set(colorFn ? colorFn(x, z) : 0xffffff); C[i * 3] = c.r; C[i * 3 + 1] = c.g; C[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeVertexNormals(); mat.vertexColors = true;
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
}
// Bande texturée posée sur le sol (chemin)
export function pathStrip(points, width, heightFn, mat, uvScale = 0.5) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z))), N = 80, P = [], UV = [], I = [];
  let len = 0, prev = null;
  for (let i = 0; i <= N; i++) { const t = i / N, p = curve.getPoint(t), tg = curve.getTangent(t), nx = -tg.z, nz = tg.x; if (prev) len += p.distanceTo(prev); prev = p; for (const s of [-1, 1]) { const x = p.x + nx * s * width / 2, z = p.z + nz * s * width / 2; P.push(x, heightFn(x, z) + 0.02, z); UV.push((s + 1) / 2, len * uvScale); } if (i) { const a = (i - 1) * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
}
