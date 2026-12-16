// Végétation : textures de feuilles (cartes transparentes), arbres, herbe, plantes d'intérieur
import { THREE, canvas, tex, rnd, rand, pick, G, M, builder, addWind, barkTex, clamp } from './kit.js';

const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
function leafPath(c, len, wid) { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(wid, len * 0.45, 0, len); c.quadraticCurveTo(-wid, len * 0.45, 0, 0); }
function drawLeaf(c, x, y, ang, len, wid, h, s, l) {
  c.save(); c.translate(x, y); c.rotate(ang);
  const g = c.createLinearGradient(-wid, 0, wid, 0); g.addColorStop(0, hsl(h, s, l * 0.8)); g.addColorStop(0.5, hsl(h, s, l * 1.15)); g.addColorStop(1, hsl(h, s, l * 0.7));
  leafPath(c, len, wid); c.fillStyle = g; c.fill();
  c.strokeStyle = hsl(h, s * 0.8, l * 1.5, 0.5); c.lineWidth = Math.max(0.6, wid * 0.08); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, len * 0.92); c.stroke();
  c.restore();
}
const finish = cv => { const t = tex(cv); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
export const leafMat = (map, o = {}) => M({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75, ...o });

// Bouquet de feuilles larges (hêtre, chêne, buisson)
export function broadLeafTex(hue = 100, sat = 45, light = 30) {
  const S = 256, cv = canvas(S, S), c = cv.getContext('2d');
  c.strokeStyle = '#4a3622'; c.lineWidth = 3; c.lineCap = 'round';
  const tw = []; for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + rnd(-1.2, 1.2), L = rnd(70, 115); const x1 = S / 2 + Math.cos(a) * L, y1 = S - 20 + Math.sin(a) * L; c.beginPath(); c.moveTo(S / 2, S - 10); c.quadraticCurveTo(S / 2 + Math.cos(a) * L * 0.4, S - 20 + Math.sin(a) * L * 0.6, x1, y1); c.stroke(); tw.push([x1, y1, a]); }
  for (let k = 0; k < 75; k++) {
    const t = pick(tw), f = rnd(0.35, 1), x = S / 2 + (t[0] - S / 2) * f + rnd(-30, 30), y = S - 15 + (t[1] - S + 15) * f + rnd(-30, 30);
    drawLeaf(c, clamp(x, 25, S - 25), clamp(y, 25, S - 25), t[2] + Math.PI / 2 + rnd(-1.4, 1.4) + Math.PI, rnd(26, 40), rnd(9, 14), hue + rnd(-10, 10), sat + rnd(-8, 8), light + rnd(-8, 10));
  }
  return finish(cv);
}
// Rameau d'aiguilles (sapin, épicéa) — la tige va de gauche à droite
export function needleTex(hue = 140, light = 22) {
  const W = 256, H = 128, cv = canvas(W, H), c = cv.getContext('2d'); c.lineCap = 'round';
  const twig = (x0, y0, x1, y1, n, len) => { c.strokeStyle = '#4a3a2a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); for (let i = 0; i < n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, l = len * (1 - t * 0.5); for (const s of [-1, 1]) { c.strokeStyle = hsl(hue + rnd(-8, 8), 40, light + rnd(-6, 8)); c.lineWidth = rnd(1.4, 2.4); c.beginPath(); c.moveTo(x, y); c.lineTo(x + l * 0.5 + rnd(-3, 3), y + s * l + rnd(-3, 3)); c.stroke(); } } };
  twig(4, H / 2, W - 6, H / 2 + rnd(-6, 6), 60, 26);
  for (let k = 0; k < 7; k++) { const x = 25 + k * 30, s = k % 2 ? 1 : -1; twig(x, H / 2, x + 50, H / 2 + s * 40, 18, 14); }
  return finish(cv);
}
// Palme (feuille de palmier) : nervure centrale verticale
export function palmTex(hue = 95) {
  const W = 128, H = 512, cv = canvas(W, H), c = cv.getContext('2d'); c.lineCap = 'round';
  for (let y = 8; y < H - 8; y += 5) { const t = y / H, L = Math.sin(t * Math.PI) * 58 + 4; for (const s of [-1, 1]) { c.strokeStyle = hsl(hue + rnd(-8, 8), 45, 24 + rnd(-4, 9) + t * 6); c.lineWidth = rnd(3, 4.5); c.beginPath(); c.moveTo(W / 2, y); c.quadraticCurveTo(W / 2 + s * L * 0.5, y + 4, W / 2 + s * L, y + 22 * (1 - t * 0.4)); c.stroke(); } }
  c.strokeStyle = '#8a7a3a'; c.lineWidth = 4; c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.stroke();
  return finish(cv);
}
// Fougère
export function fernTex() {
  const W = 128, H = 512, cv = canvas(W, H), c = cv.getContext('2d'); c.lineCap = 'round';
  c.strokeStyle = '#3d5a22'; c.lineWidth = 3; c.beginPath(); c.moveTo(W / 2, H); c.lineTo(W / 2, 6); c.stroke();
  for (let y = H - 20; y > 10; y -= 9) { const t = 1 - y / H, L = Math.sin(clamp(t * 1.15, 0, 1) * Math.PI) * 54 + 3; for (const s of [-1, 1]) for (let k = 0; k < L; k += 5) { drawLeaf(c, W / 2 + s * k, y - k * 0.3, s * Math.PI / 2 + Math.PI + 0.3 * s, 7, 3.2, 100 + rnd(-6, 6), 50, 30 + rnd(-4, 6)); } }
  return finish(cv);
}
// Fleurs (blanches, à teinter par couleur de sommet)
export function flowerTex() {
  const S = 128, cv = canvas(S, S), c = cv.getContext('2d');
  for (let k = 0; k < 4; k++) { const x = 32 + (k % 2) * 64, y = 32 + ((k / 2) | 0) * 64, r = rnd(16, 24); for (let p = 0; p < 12; p++) { c.save(); c.translate(x, y); c.rotate(p / 12 * Math.PI * 2); c.fillStyle = `rgba(255,255,255,${rnd(0.85, 1)})`; c.beginPath(); c.ellipse(0, r * 0.55, r * 0.16, r * 0.5, 0, 0, 7); c.fill(); c.restore(); } c.fillStyle = '#e8b830'; c.beginPath(); c.arc(x, y, r * 0.22, 0, 7); c.fill(); }
  return finish(cv);
}
// Feuille de monstera (découpes)
export function monsteraTex() {
  const S = 256, cv = canvas(S, S), c = cv.getContext('2d');
  c.translate(S / 2, S - 6); const g = c.createLinearGradient(-110, 0, 110, 0); g.addColorStop(0, '#1d4a22'); g.addColorStop(0.5, '#2f6e33'); g.addColorStop(1, '#1a4220');
  c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(125, -20, 125, -200, 0, -245); c.bezierCurveTo(-125, -200, -125, -20, 0, 0); c.fillStyle = g; c.fill();
  c.globalCompositeOperation = 'destination-out'; c.lineCap = 'round';
  for (let k = 0; k < 7; k++) { const t = 0.15 + k * 0.11; for (const s of [-1, 1]) { c.lineWidth = 7; c.beginPath(); const y = -245 * t - 10; c.moveTo(s * 130, y - 30); c.lineTo(s * 48, y + 2); c.stroke(); if (k % 2) { c.beginPath(); c.ellipse(s * 28, y + 6, 6, 3.5, 0, 0, 7); c.fill(); } } }
  c.globalCompositeOperation = 'source-over'; c.strokeStyle = 'rgba(160,200,120,0.6)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -235); c.stroke();
  return finish(cv);
}
// Petite feuille en cœur (pothos), panachée
export function heartLeafTex() {
  const S = 128, cv = canvas(S, S), c = cv.getContext('2d'); c.translate(S / 2, S - 4);
  c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(70, -10, 55, -95, 0, -120); c.bezierCurveTo(-55, -95, -70, -10, 0, 0); c.fillStyle = '#2f7a35'; c.fill();
  c.save(); c.clip(); for (let k = 0; k < 9; k++) { c.fillStyle = `rgba(230,225,140,${rnd(0.25, 0.5)})`; c.beginPath(); c.ellipse(rnd(-35, 35), rnd(-100, -15), rnd(3, 12), rnd(10, 25), rnd(-1, 1), 0, 7); c.fill(); } c.restore();
  c.strokeStyle = 'rgba(200,230,160,0.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -110); c.stroke();
  return finish(cv);
}
// Sansevieria (langue de belle-mère)
export function snakeLeafTex() {
  const W = 64, H = 512, cv = canvas(W, H), c = cv.getContext('2d');
  c.beginPath(); c.moveTo(4, H); c.lineTo(W - 4, H); c.quadraticCurveTo(W - 2, H * 0.3, W / 2, 0); c.quadraticCurveTo(2, H * 0.3, 4, H); c.closePath(); c.fillStyle = '#c8b850'; c.fill();
  c.save(); c.clip(); c.fillStyle = '#2c5a2a'; c.fillRect(9, 0, W - 18, H);
  for (let y = 0; y < H; y += rnd(10, 22)) { c.fillStyle = `rgba(150,190,120,${rnd(0.2, 0.45)})`; c.beginPath(); c.ellipse(W / 2, y, W / 2 - 10, rnd(2, 5), rnd(-0.2, 0.2), 0, 7); c.fill(); }
  c.restore(); return finish(cv);
}

/* ---------- Herbe : touffe de brins (couleur du pied au bout) ---------- */
export function grassClumpGeo(blades = 9, h = 0.4, w = 0.022, base = '#2f4a1c', tip = '#9ab85a', spread = 0.12, segs = 2) {
  const P = [], N = [], C = [], b = new THREE.Color(base), t = new THREE.Color(tip), c = new THREE.Color();
  for (let i = 0; i < blades; i++) {
    const a = rand() * Math.PI * 2, ox = Math.cos(a) * rnd(0, spread), oz = Math.sin(a) * rnd(0, spread), hh = h * rnd(0.55, 1.1), lean = rnd(0.15, 0.5), ww = w * rnd(0.7, 1.2);
    const dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx; const pts = [];
    for (let s = 0; s <= segs; s++) { const f = s / segs, y = hh * f, off = lean * hh * f * f, half = ww * (1 - f * 0.92) / 2; pts.push([ox + dx * off - px * half, y, oz + dz * off - pz * half], [ox + dx * off + px * half, y, oz + dz * off + pz * half], f); }
    for (let s = 0; s < segs; s++) {
      const [a0, a1, fa] = pts.slice(s * 3, s * 3 + 3), [b0, b1, fb] = pts.slice(s * 3 + 3, s * 3 + 6);
      for (const [v, f] of [[a0, fa], [a1, fa], [b0, fb], [a1, fa], [b1, fb], [b0, fb]]) { P.push(...v); N.push(dx * 0.3, 0.9, dz * 0.3); c.copy(b).lerp(t, Math.pow(f, 0.8)); C.push(c.r, c.g, c.b); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.computeBoundingSphere(); return g;
}
export function grassMat(time, amp = 0.35) { return addWind(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }), time, amp, 1.8); }

/* ---------- Arbres (gabarits fusionnés, puis instanciés) ---------- */
// Branche : cylindre orienté de a vers b
export function limb(B, mat, a, b, r0, r1, seg = 7) {
  const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A), L = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), e = new THREE.Euler().setFromQuaternion(q);
  const mid = A.clone().add(Bv).multiplyScalar(0.5);
  B.add(G.cyl(r1, r0, L, seg, true), mat, mid.toArray(), [e.x, e.y, e.z]);
}
// Feuillu : renvoie { geos: Map(mat → geo) }
export function broadleafTemplate(barkM, leafM, { h = 9, crown = 3.2, clusters = 22, cards = 7, card = 1.7, trunkR = 0.22 } = {}) {
  const B = builder();
  let x = 0, z = 0; const segs = 5, pts = [[0, 0, 0]];
  for (let i = 1; i <= segs; i++) { x += rnd(-0.12, 0.12); z += rnd(-0.12, 0.12); pts.push([x, h * 0.62 * i / segs, z]); }
  for (let i = 0; i < segs; i++) limb(B, barkM, pts[i], pts[i + 1], trunkR * (1 - i / segs * 0.55) * (i === 0 ? 1.25 : 1), trunkR * (1 - (i + 1) / segs * 0.55), 9);
  const top = pts[segs], cy = h - crown * 0.95;
  const ends = [];
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * Math.PI * 2 + rnd(-0.3, 0.3), y0 = h * rnd(0.42, 0.62), from = [x * y0 / (h * 0.62), y0, z * y0 / (h * 0.62)];
    const L = crown * rnd(0.75, 1.05), to = [from[0] + Math.cos(a) * L, y0 + L * rnd(0.6, 1.0), from[2] + Math.sin(a) * L];
    limb(B, barkM, from, to, trunkR * 0.45, trunkR * 0.12, 6); ends.push(to);
    const mid = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2]; ends.push(mid);
  }
  ends.push([top[0], top[1] + crown * 0.4, top[2]]);
  for (let k = 0; k < clusters; k++) {
    const e = k < ends.length ? ends[k] : [top[0] + rnd(-crown, crown) * 0.8, cy + rnd(-0.3, 1.2) * crown * 0.7, top[2] + rnd(-crown, crown) * 0.8];
    for (let j = 0; j < cards; j++) {
      const p = [e[0] + rnd(-0.6, 0.6), e[1] + rnd(-0.4, 0.5), e[2] + rnd(-0.6, 0.6)], s = card * rnd(0.8, 1.2);
      B.add(G.plane(1, 1), leafM, p, [rnd(-1.4, 1.4), rnd(0, 6.28), rnd(-1.4, 1.4)], s, null, [top[0], cy, top[2]]);
    }
  }
  return B.geometries();
}
// Conifère
export function coniferTemplate(barkM, leafM, { h = 11, r = 2.4, levels = 13, per = 7, trunkR = 0.18 } = {}) {
  const B = builder();
  limb(B, barkM, [0, 0, 0], [0, h * 0.93, 0], trunkR, 0.02, 8);
  for (let l = 0; l < levels; l++) {
    const t = l / levels, y = h * (0.18 + t * 0.78), R = r * Math.pow(1 - t, 0.95) + 0.25;
    for (let k = 0; k < per; k++) {
      const a = k / per * Math.PI * 2 + l * 0.7 + rnd(-0.2, 0.2), L = R * rnd(0.85, 1.15);
      const geo = G.plane(1, 1);
      // la carte part du tronc et retombe légèrement
      const m = new THREE.Matrix4().makeRotationY(-a).multiply(new THREE.Matrix4().makeRotationZ(-rnd(0.15, 0.45))).multiply(new THREE.Matrix4().makeTranslation(L / 2, 0, 0)).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2 + rnd(-0.35, 0.35))).multiply(new THREE.Matrix4().makeScale(L, L * 0.55, 1));
      const e = new THREE.Euler().setFromRotationMatrix(m), sc = new THREE.Vector3(); m.decompose(new THREE.Vector3(), new THREE.Quaternion(), sc);
      const pos = new THREE.Vector3().setFromMatrixPosition(m);
      B.add(geo, leafM, [pos.x, y + pos.y, pos.z], [e.x, e.y, e.z], [sc.x, sc.y, 1], null, [0, y + 0.6, 0]);
    }
  }
  return B.geometries();
}
// Palmier : tronc annelé courbé, palmes arquées, noix de coco
export function palmTree(B, trunkM, frondM, nutM, { h = 5, lean = 1, fronds = 11 } = {}) {
  const segs = 12; let prev = [0, 0, 0]; const pts = [];
  for (let i = 1; i <= segs; i++) { const t = i / segs; const p = [lean * t * t * 1.2, h * t, 0]; pts.push(p); limb(B, trunkM, prev, p, 0.17 - t * 0.05, 0.16 - t * 0.06, 9); prev = p; }
  const top = prev;
  for (let k = 0; k < 4; k++) B.add(G.sph(0.09, 10, 8), nutM, [top[0] + Math.cos(k * 1.6) * 0.13, top[1] - 0.12, top[2] + Math.sin(k * 1.6) * 0.13]);
  for (let k = 0; k < fronds; k++) {
    const a = k / fronds * Math.PI * 2 + rnd(-0.2, 0.2), droop = rnd(0.7, 1.4), L = rnd(2.2, 2.9);
    B.add(G.bent(0.9, L, -0.55, 6, 0.15), frondM, top, [droop + rnd(-0.2, 0.2), a, 0, 'YXZ'], [1, 1, 1]);
  }
  for (let k = 0; k < 4; k++) B.add(G.bent(0.7, 1.6, -0.3, 4), frondM, [top[0], top[1] + 0.05, top[2]], [rnd(0.1, 0.4), rnd(0, 6.28), 0, 'YXZ']);
}

/* ---------- Plantes d'intérieur (à poser via un builder) ---------- */
export function plantMats() {
  return {
    monstera: leafMat(monsteraTex()), heart: leafMat(heartLeafTex()), snake: leafMat(snakeLeafTex()),
    ficus: leafMat(broadLeafTex(110, 45, 26)), stem: M({ color: '#4d6b35', roughness: 0.8 }), soil: M({ color: '#3a2a1e', roughness: 1 }),
    trunk: M({ color: '#6b5440', roughness: 0.9 }),
  };
}
export function pot(B, mat, soil, r, h, p, shape = 'round') {
  if (shape === 'round') B.add(G.cyl(r, r * 0.78, h, 24), mat, [p[0], p[1] + h / 2, p[2]]);
  else B.rbox(r * 2, h, r * 2, 0.015, mat, [p[0], p[1] + h / 2, p[2]]);
  B.add(G.cyl(r * 0.94, r * 0.94, 0.02, 20), soil, [p[0], p[1] + h - 0.03, p[2]]);
}
export function monsteraPlant(B, PM, p, size = 1) {
  const n = 9; for (let k = 0; k < n; k++) {
    const a = k / n * Math.PI * 2 + rnd(-0.3, 0.3), h = size * rnd(0.45, 0.95), out = size * rnd(0.12, 0.35);
    const tip = [p[0] + Math.cos(a) * out, p[1] + h, p[2] + Math.sin(a) * out];
    limb(B, PM.stem, p, tip, 0.008 * size, 0.006 * size, 5);
    B.add(G.bent(0.5 * size, 0.5 * size, -0.3, 3, 0.2), PM.monstera, tip, [rnd(0.5, 0.95), -a + Math.PI / 2, 0, 'YXZ'], rnd(0.8, 1.15));
  }
}
export function snakePlant(B, PM, p, size = 1) { for (let k = 0; k < 9; k++) { const a = rnd(0, 6.28), o = rnd(0, 0.06) * size; B.add(G.bent(0.07 * size, rnd(0.45, 0.8) * size, rnd(-0.1, 0.15), 3), PM.snake, [p[0] + Math.cos(a) * o, p[1], p[2] + Math.sin(a) * o], [rnd(-0.18, 0.18), rnd(0, 6.28), rnd(-0.18, 0.18)]); } }
export function ficusPlant(B, PM, p, h = 1.7) {
  limb(B, PM.trunk, p, [p[0] + 0.03, p[1] + h * 0.7, p[2]], 0.025, 0.015, 6);
  const top = [p[0], p[1] + h * 0.72, p[2]];
  for (let k = 0; k < 16; k++) B.add(G.plane(0.45, 0.45), PM.ficus, [top[0] + rnd(-0.3, 0.3), top[1] + rnd(-0.25, 0.4), top[2] + rnd(-0.3, 0.3)], [rnd(-1.4, 1.4), rnd(0, 6.28), rnd(-1.4, 1.4)], rnd(0.9, 1.3), null, top);
}
// Plante retombante (pothos) depuis le bord d'une étagère
export function trailingPlant(B, PM, p, strands = 6, len = 0.7) {
  for (let s = 0; s < strands; s++) {
    const a = rnd(0, 6.28), L = len * rnd(0.5, 1.2); let x = p[0] + Math.cos(a) * 0.06, z = p[2] + Math.sin(a) * 0.06, y = p[1];
    const dx = Math.cos(a) * 0.05, dz = Math.sin(a) * 0.05;
    for (let k = 0; k < L / 0.06; k++) { y -= 0.055; x += dx * Math.max(0, 1 - k * 0.25) + rnd(-0.01, 0.01); z += dz * Math.max(0, 1 - k * 0.25) + rnd(-0.01, 0.01); B.add(G.plane(0.075, 0.075), PM.heart, [x, y, z], [rnd(-0.6, 0.6), rnd(0, 6.28), Math.PI + rnd(-0.6, 0.6)], rnd(0.8, 1.2)); }
  }
  for (let k = 0; k < 10; k++) B.add(G.plane(0.08, 0.08), PM.heart, [p[0] + rnd(-0.08, 0.08), p[1] + rnd(0, 0.06), p[2] + rnd(-0.08, 0.08)], [rnd(-1, -0.2), rnd(0, 6.28), 0]);
}
export function succulent(B, mat, p, s = 1) { for (let k = 0; k < 14; k++) { const a = k * 2.4, r = 0.012 + k * 0.0025; B.add(G.cone(0.012 * s, 0.05 * s, 6), mat, [p[0] + Math.cos(a) * r * s, p[1] + 0.02 * s, p[2] + Math.sin(a) * r * s], [Math.sin(a) * (0.4 + k * 0.05), 0, -Math.cos(a) * (0.4 + k * 0.05)]); } }
export { barkTex };
