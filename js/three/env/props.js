// Mobilier et objets : affiches, cadres, livres, bureau, lampes, fauteuils, horloge, calendrier…
import { THREE, canvas, tex, paint, noiseFill, rnd, rand, pick, G, M, clamp } from './kit.js';

/* ---------- Affiches (peintes par le code) ---------- */
const serif = 'Georgia, "Times New Roman", serif', sans = 'Inter, "Segoe UI", Helvetica, Arial, sans-serif';
function paper(c, w, h, col = '#f3eee3') { c.fillStyle = col; c.fillRect(0, 0, w, h); noiseFill(c, w, h, { alpha: 0.12, op: 'multiply', sx: 2, sy: 2, s: 21 }); }
export const POSTERS = {
  montagnes(c, w, h) {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f6d7b0'); g.addColorStop(0.55, '#f1a77a'); g.addColorStop(1, '#c86b5a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff2d8'; c.beginPath(); c.arc(w * 0.62, h * 0.34, w * 0.12, 0, 7); c.fill();
    const layers = ['#d98a6a', '#b4645a', '#8a4a52', '#5c3446', '#382437'];
    layers.forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); let y = h * (0.42 + i * 0.1); c.lineTo(0, y); for (let x = 0; x <= w; x += w / 14) { y = h * (0.42 + i * 0.1) + Math.sin(x * 0.012 * (i + 1) + i * 2) * h * 0.05 - rand() * h * 0.05; c.lineTo(x, y); } c.lineTo(w, h); c.fill(); });
    c.fillStyle = '#fff2d8'; c.font = `600 ${w * 0.07}px ${sans}`; c.textAlign = 'center'; c.fillText('HAUTES-ALPES', w / 2, h * 0.93);
  },
  botanique(c, w, h) {
    paper(c, w, h, '#f1ead8'); c.save(); c.translate(w / 2, h * 0.8);
    c.strokeStyle = '#4b6b3a'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(10, -h * 0.3, 0, -h * 0.6); c.stroke();
    for (let k = 0; k < 9; k++) { const y = -h * 0.08 - k * h * 0.058, s = k % 2 ? 1 : -1, L = w * (0.28 - k * 0.018); c.save(); c.translate(0, y); c.rotate(s * 0.9); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(L * 0.35, -L * 0.25, 0, -L); c.quadraticCurveTo(-L * 0.35, -L * 0.25, 0, 0); c.fillStyle = k % 3 ? '#5f8a4a' : '#4d7a3c'; c.fill(); c.strokeStyle = '#2f5025'; c.lineWidth = 1.5; c.stroke(); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -L * 0.9); c.stroke(); for (let v = 1; v < 6; v++) { c.beginPath(); c.moveTo(0, -L * v / 6.5); c.lineTo(L * 0.18, -L * v / 6.5 - L * 0.12); c.moveTo(0, -L * v / 6.5); c.lineTo(-L * 0.18, -L * v / 6.5 - L * 0.12); c.stroke(); } c.restore(); }
    c.restore(); c.fillStyle = '#3a3226'; c.textAlign = 'center'; c.font = `italic ${w * 0.065}px ${serif}`; c.fillText('Ficus elastica', w / 2, h * 0.9); c.font = `${w * 0.035}px ${serif}`; c.fillText('PL. XII — MORACEAE', w / 2, h * 0.95);
  },
  systeme(c, w, h) {
    c.fillStyle = '#10142a'; c.fillRect(0, 0, w, h); for (let k = 0; k < 300; k++) { c.fillStyle = `rgba(255,255,255,${rnd(0.2, 0.9)})`; c.fillRect(rnd(0, w), rnd(0, h), 1.5, 1.5); }
    const cx = w / 2, cy = h * 0.47; const g = c.createRadialGradient(cx, cy, 0, cx, cy, w * 0.09); g.addColorStop(0, '#fff4c0'); g.addColorStop(0.5, '#ffb347'); g.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = g; c.beginPath(); c.arc(cx, cy, w * 0.09, 0, 7); c.fill();
    const pl = [['Mercure', '#b0a090', 2], ['Vénus', '#e8c27a', 3], ['Terre', '#4a90d9', 3.2], ['Mars', '#d0603a', 2.5], ['Jupiter', '#d9a46a', 7], ['Saturne', '#e6cf8a', 6], ['Uranus', '#9ad8e0', 4.5], ['Neptune', '#4a6ad9', 4.4]];
    c.font = `${w * 0.026}px ${sans}`; c.textAlign = 'center';
    pl.forEach(([n, col, r], i) => { const R = w * (0.13 + i * 0.045); c.strokeStyle = 'rgba(180,190,230,0.35)'; c.lineWidth = 1; c.beginPath(); c.ellipse(cx, cy, R, R * 0.55, 0, 0, 7); c.stroke(); const a = 0.6 + i * 0.9, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R * 0.55; c.fillStyle = col; c.beginPath(); c.arc(x, y, r * w / 500, 0, 7); c.fill(); if (n === 'Saturne') { c.strokeStyle = '#e6cf8a'; c.beginPath(); c.ellipse(x, y, r * 2.2 * w / 500, r * 0.6 * w / 500, -0.3, 0, 7); c.stroke(); } c.fillStyle = 'rgba(220,225,255,0.8)'; c.fillText(n, x, y + r * w / 500 + w * 0.03); });
    c.fillStyle = '#ffffff'; c.font = `700 ${w * 0.08}px ${sans}`; c.fillText('SYSTÈME SOLAIRE', w / 2, h * 0.88); c.font = `${w * 0.03}px ${sans}`; c.fillStyle = '#9aa4d8'; c.fillText('8 planètes · 1 étoile · 4,6 milliards d’années', w / 2, h * 0.93);
  },
  citation(c, w, h) { paper(c, w, h, '#efe9dd'); c.fillStyle = '#1f2a2a'; c.textAlign = 'left'; c.font = `700 ${w * 0.15}px ${serif}`; ['Reste', 'curieux.'].forEach((t, i) => c.fillText(t, w * 0.1, h * (0.42 + i * 0.16))); c.fillStyle = '#c2410c'; c.fillRect(w * 0.1, h * 0.7, w * 0.2, h * 0.012); c.fillStyle = '#4a5555'; c.font = `${w * 0.04}px ${sans}`; c.fillText('Apprendre un peu chaque jour', w * 0.1, h * 0.78); },
  bauhaus(c, w, h) {
    c.fillStyle = '#ede4d3'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#d94f30'; c.beginPath(); c.arc(w * 0.35, h * 0.33, w * 0.22, 0, 7); c.fill(); c.fillStyle = '#1e3a5f'; c.fillRect(w * 0.45, h * 0.35, w * 0.4, h * 0.32);
    c.fillStyle = '#e9b949'; c.beginPath(); c.moveTo(w * 0.12, h * 0.82); c.lineTo(w * 0.5, h * 0.82); c.lineTo(w * 0.31, h * 0.52); c.fill(); c.fillStyle = '#1c1c1c'; c.fillRect(w * 0.12, h * 0.86, w * 0.76, h * 0.01);
    c.font = `700 ${w * 0.05}px ${sans}`; c.textAlign = 'right'; c.fillText('FORME · COULEUR', w * 0.88, h * 0.93); noiseFill(c, w, h, { alpha: 0.1, op: 'multiply', sx: 2, sy: 2, s: 22 });
  },
  periodique(c, w, h) {
    paper(c, w, h, '#f7f5ef');
    const el = ['H', ...Array(16).fill(''), 'He', 'Li', 'Be', ...Array(10).fill(''), 'B', 'C', 'N', 'O', 'F', 'Ne', 'Na', 'Mg', ...Array(10).fill(''), 'Al', 'Si', 'P', 'S', 'Cl', 'Ar',
      'K', 'Ca', 'Sc', 'Ti', 'V', 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn', 'Ga', 'Ge', 'As', 'Se', 'Br', 'Kr', 'Rb', 'Sr', 'Y', 'Zr', 'Nb', 'Mo', 'Tc', 'Ru', 'Rh', 'Pd', 'Ag', 'Cd', 'In', 'Sn', 'Sb', 'Te', 'I', 'Xe',
      'Cs', 'Ba', 'La', 'Hf', 'Ta', 'W', 'Re', 'Os', 'Ir', 'Pt', 'Au', 'Hg', 'Tl', 'Pb', 'Bi', 'Po', 'At', 'Rn', 'Fr', 'Ra', 'Ac', 'Rf', 'Db', 'Sg', 'Bh', 'Hs', 'Mt', 'Ds', 'Rg', 'Cn', 'Nh', 'Fl', 'Mc', 'Lv', 'Ts', 'Og'];
    const col = (i, s) => s === 'H' ? '#a8dadc' : i === 0 ? '#e76f51' : i === 1 ? '#f4a261' : i < 12 ? '#e9c46a' : i < 16 ? '#8ab17d' : i === 16 ? '#2a9d8f' : '#7d9ad8';
    const cw = w * 0.9 / 18, ch = cw * 1.1, x0 = w * 0.05, y0 = h * 0.2; let z = 0;
    c.textAlign = 'center';
    el.forEach((s, k) => { const r = (k / 18) | 0, i = k % 18; if (!s) return; z++; const x = x0 + i * cw, y = y0 + r * ch; c.fillStyle = col(i, s); c.fillRect(x + 1, y + 1, cw - 2, ch - 2); c.fillStyle = '#1d2424'; c.font = `600 ${cw * 0.42}px ${sans}`; c.fillText(s, x + cw / 2, y + ch * 0.68); c.font = `${cw * 0.2}px ${sans}`; c.fillText(String(k < 18 ? [1, 2][s === 'He' ? 1 : 0] : ''), x + cw * 0.2, y + ch * 0.25); });
    c.fillStyle = '#1d2424'; c.font = `700 ${w * 0.055}px ${sans}`; c.fillText('Tableau périodique des éléments', w / 2, h * 0.12);
    c.font = `${w * 0.025}px ${sans}`; c.fillStyle = '#55605f'; c.fillText('Mendeleïev, 1869 — 118 éléments connus', w / 2, h * 0.9);
  },
  surf(c, w, h) {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f4d9a6'); g.addColorStop(1, '#e9b47a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#e8643c'; c.beginPath(); c.arc(w / 2, h * 0.42, w * 0.26, 0, 7); c.fill();
    for (let k = 0; k < 6; k++) { c.fillStyle = k % 2 ? '#1f6f8b' : '#2a8fa8'; c.beginPath(); c.moveTo(0, h * (0.5 + k * 0.05)); for (let x = 0; x <= w; x += 10) c.lineTo(x, h * (0.5 + k * 0.05) + Math.sin(x * 0.04 + k) * 6); c.lineTo(w, h); c.lineTo(0, h); c.fill(); }
    c.fillStyle = '#fff3e0'; c.font = `800 ${w * 0.11}px ${sans}`; c.textAlign = 'center'; c.fillText('SURF CLUB', w / 2, h * 0.17); c.font = `${w * 0.04}px ${sans}`; c.fillText('CÔTE SAUVAGE · DEPUIS 1972', w / 2, h * 0.24);
  },
  ciel(c, w, h) {
    c.fillStyle = '#0d1530'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(160,180,240,0.3)'; c.lineWidth = 1; c.beginPath(); c.arc(w / 2, h / 2, w * 0.44, 0, 7); c.stroke();
    for (let k = 1; k < 4; k++) { c.beginPath(); c.arc(w / 2, h / 2, w * 0.11 * k, 0, 7); c.stroke(); }
    const pts = []; for (let k = 0; k < 160; k++) { const a = rnd(0, 6.28), r = Math.sqrt(rand()) * w * 0.43; pts.push([w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r]); c.fillStyle = '#e8ecff'; c.beginPath(); c.arc(pts[k][0], pts[k][1], rnd(0.6, 2.6), 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(230,200,120,0.7)'; c.lineWidth = 1.5; for (let k = 0; k < 6; k++) { const s = (rand() * 150) | 0; c.beginPath(); c.moveTo(...pts[s]); for (let j = 1; j < 5; j++) c.lineTo(...pts[(s + j * 7) % 160]); c.stroke(); }
    c.fillStyle = '#e6c878'; c.font = `600 ${w * 0.05}px ${serif}`; c.textAlign = 'center'; c.fillText('CARTE DU CIEL', w / 2, h * 0.06 + 20);
  },
  minimal(c, w, h) { c.fillStyle = '#1b1d1f'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d8b26a'; c.lineWidth = w * 0.012; c.beginPath(); c.arc(w / 2, h * 0.42, w * 0.25, Math.PI * 0.1, Math.PI * 1.7); c.stroke(); c.fillStyle = '#e9e4da'; c.font = `300 ${w * 0.05}px ${sans}`; c.textAlign = 'center'; c.fillText('F O C U S', w / 2, h * 0.84); },
  vague(c, w, h) { paper(c, w, h, '#efe7d6'); for (let k = 0; k < 22; k++) { c.strokeStyle = `hsla(${200 + k * 2},45%,${30 + k * 1.8}%,0.85)`; c.lineWidth = w * 0.012; c.beginPath(); for (let x = 0; x <= w; x += 6) { const y = h * (0.25 + k * 0.025) + Math.sin(x / w * 6.28 * 1.5 + k * 0.35) * h * 0.06 * (1 - k / 30); x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); } c.fillStyle = '#2b3a44'; c.font = `italic ${w * 0.06}px ${serif}`; c.textAlign = 'center'; c.fillText('Ondes', w / 2, h * 0.9); },
};
export function posterTex(kind, w = 512, h = 724) { const t = paint(w, h, (c, W, H) => POSTERS[kind](c, W, H)); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; }

// Cadre avec passe-partout ; renvoie le maillage de l'image (matériau propre)
export function framed(B, group, frameM, kind, w, h, p, ry = 0, { matBorder = 0.05, depth = 0.03, frame = 0.025, glass = false } = {}) {
  const f = B.at(p, [0, ry, 0]);
  f.box(w + frame * 2, frame, depth, frameM, [0, h / 2 + frame / 2, 0]); f.box(w + frame * 2, frame, depth, frameM, [0, -h / 2 - frame / 2, 0]);
  f.box(frame, h, depth, frameM, [-w / 2 - frame / 2, 0, 0]); f.box(frame, h, depth, frameM, [w / 2 + frame / 2, 0, 0]);
  f.box(w, h, 0.005, PASSE(), [0, 0, -depth / 2 + 0.004]);
  const art = new THREE.Mesh(G.plane(w - matBorder * 2, h - matBorder * 2), new THREE.MeshStandardMaterial({ map: posterTex(kind), roughness: glass ? 0.25 : 0.85 }));
  art.position.set(p[0], p[1], p[2]); art.rotation.y = ry; art.translateZ(-depth / 2 + 0.008); art.receiveShadow = true; group.add(art); return art;
}
let _passe = null; const PASSE = () => (_passe ||= M({ color: '#f4f1ea', roughness: 0.95 }));
export function resetShared() { _passe = null; _bookM = null; }

/* ---------- Livres ---------- */
let _bookM = null;
export function bookMat() {
  if (_bookM) return _bookM;
  const t = paint(64, 256, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, 18, w, 5); c.fillRect(0, h - 23, w, 5); c.fillStyle = 'rgba(255,240,200,0.55)'; c.fillRect(8, 70, w - 16, 40); c.fillStyle = 'rgba(0,0,0,0.35)'; for (let k = 0; k < 3; k++) c.fillRect(14, 80 + k * 9, w - 28 - k * 6, 3); noiseFill(c, w, h, { alpha: 0.2, op: 'multiply', s: 30 }); });
  return (_bookM = M({ map: t, roughness: 0.7 }));
}
export const BOOK_COLORS = ['#8c2f2a', '#2f5d50', '#1f3b5c', '#d9b45a', '#6b4a6e', '#e8e0cc', '#2a2a2a', '#b5552d', '#5a7d8c', '#7a8a4a', '#c9a27a', '#3b4f7a'];
// Rangée de livres de x0 à x1 (repère local du builder), base y, dos tourné vers +z
export function bookRow(B, x0, x1, y, z, { maxH = 0.3, minH = 0.2, depth = 0.2, gapChance = 0.06, colors = BOOK_COLORS } = {}) {
  const bm = bookMat(); let x = x0;
  while (x < x1 - 0.03) {
    if (rand() < gapChance) { x += rnd(0.05, 0.15); continue; }
    if (rand() < 0.07 && x1 - x > 0.3) { // pile couchée
      let yy = y; for (let k = 0; k < (2 + rand() * 3 | 0); k++) { const t = rnd(0.025, 0.045), w = rnd(0.2, 0.26); B.add(G.box(w, t, depth * rnd(0.85, 1)), bm, [x + 0.14, yy + t / 2, z], [Math.PI / 2, rnd(-0.08, 0.08), Math.PI / 2], null, pick(colors)); yy += t; } x += 0.3; continue;
    }
    const t = rnd(0.022, 0.05), h = rnd(minH, maxH), lean = x1 - x > 0.2 && rand() < 0.04 ? rnd(0.2, 0.35) : 0;
    B.add(G.box(t, h, depth * rnd(0.82, 1)), bm, [x + t / 2 + (lean ? h * Math.sin(lean) / 2 : 0), y + h / 2 * Math.cos(lean), z], [0, 0, -lean], null, pick(colors));
    x += t + 0.002 + (lean ? h * Math.sin(lean) : 0);
  }
}

/* ---------- Petits objets ---------- */
export function mug(B, mat, p, ry = 0) { const m = B.at(p, [0, ry, 0]); m.add(G.cyl(0.042, 0.038, 0.095, 20, true), mat, [0, 0.0475, 0]); m.add(G.cyl(0.038, 0.038, 0.006, 20), mat, [0, 0.003, 0]); m.add(G.torus(0.026, 0.007, 8, 16, Math.PI * 1.2), mat, [0.044, 0.05, 0], [0, 0, -Math.PI * 0.6]); m.add(G.cyl(0.039, 0.039, 0.004, 20), COFFEE(), [0, 0.08, 0]); }
let _coffee = null; const COFFEE = () => (_coffee ||= M({ color: '#2a170c', roughness: 0.2 }));
export function plantSmallClear() { _coffee = null; }
// Cahier ouvert
export function notebookTex() { return paint(512, 360, (c, w, h) => { c.fillStyle = '#fbf9f3'; c.fillRect(0, 0, w, h); c.strokeStyle = '#b9d2e8'; c.lineWidth = 1.5; for (let y = 40; y < h; y += 18) { c.beginPath(); c.moveTo(10, y); c.lineTo(w / 2 - 12, y); c.moveTo(w / 2 + 12, y); c.lineTo(w - 10, y); c.stroke(); } c.strokeStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.stroke(); c.fillStyle = '#1f3b6e'; c.font = 'italic 17px Georgia, serif'; ['Révisions — chapitre 3', 'P(A∩B) = P(A)·P(B|A)', 'Variance : E[X²] − E[X]²', '→ refaire exo 12', '', 'Idées :', '• carte mentale', '• fiches à relire'].forEach((t, i) => c.fillText(t, 22, 36 + i * 18)); c.strokeStyle = '#1f3b6e'; c.lineWidth = 1.5; c.beginPath(); for (let x = 0; x < 180; x += 3) c.lineTo(w / 2 + 40 + x, 120 - Math.exp(-((x - 90) ** 2) / 900) * 70); c.stroke(); c.beginPath(); c.moveTo(w / 2 + 30, 125); c.lineTo(w / 2 + 230, 125); c.stroke(); }); }
export function notebook(B, coverM, pageM, p, ry = 0) { const n = B.at(p, [0, ry, 0]); n.box(0.44, 0.012, 0.3, coverM, [0, 0.006, 0]); n.add(G.plane(0.42, 0.29), pageM, [0, 0.0125, 0], [-Math.PI / 2, 0, 0]); }
// Lampe de bureau articulée ; renvoie la position de l'ampoule (repère du builder)
export function deskLamp(B, metal, shadeM, bulbM, p, ry = 0) {
  const l = B.at(p, [0, ry, 0]);
  l.add(G.cyl(0.075, 0.085, 0.02, 24), metal, [0, 0.01, 0]); l.add(G.sph(0.016, 10, 8), metal, [0, 0.025, 0]);
  l.add(G.cyl(0.008, 0.008, 0.36, 8), metal, [0.05, 0.19, 0], [0, 0, -0.28]); l.add(G.sph(0.014, 10, 8), metal, [0.1, 0.36, 0]);
  l.add(G.cyl(0.007, 0.007, 0.3, 8), metal, [-0.02, 0.42, 0], [0, 0, 1.18]);
  l.add(G.cyl(0.04, 0.085, 0.13, 24, true), shadeM, [-0.15, 0.42, 0], [0, 0, 0.7]); l.add(G.sph(0.03, 12, 8), bulbM, [-0.16, 0.4, 0]);
  return new THREE.Vector3(-0.17, 0.37, 0).applyMatrix4(l.M);
}
// Fauteuil rembourré
export function armchair(B, fabric, wood, p, ry = 0, col) {
  const a = B.at(p, [0, ry, 0]);
  a.rbox(0.8, 0.18, 0.78, 0.05, fabric, [0, 0.36, 0], null, col); a.rbox(0.66, 0.14, 0.62, 0.06, fabric, [0, 0.5, 0.05], null, col);
  a.rbox(0.8, 0.5, 0.16, 0.06, fabric, [0, 0.66, -0.33], [-0.12, 0, 0], col);
  for (const s of [-1, 1]) a.rbox(0.13, 0.26, 0.74, 0.05, fabric, [s * 0.36, 0.55, 0], null, col);
  for (const [x, z] of [[-0.33, -0.3], [0.33, -0.3], [-0.33, 0.3], [0.33, 0.3]]) a.add(G.cyl(0.018, 0.012, 0.27, 8), wood, [x, 0.135, z], [z < 0 ? 0.12 : -0.12, 0, x < 0 ? -0.1 : 0.1]);
}
// Canapé
export function sofa(B, fabric, leg, p, ry = 0, w = 2, col, cushCols) {
  const s = B.at(p, [0, ry, 0]);
  s.rbox(w, 0.2, 0.9, 0.04, fabric, [0, 0.3, 0], null, col);
  const n = Math.round(w / 0.7); for (let k = 0; k < n; k++) { const cw = (w - 0.3) / n; s.rbox(cw - 0.01, 0.15, 0.68, 0.06, fabric, [-w / 2 + 0.15 + cw * (k + 0.5), 0.47, 0.06], null, col); s.rbox(cw - 0.02, 0.45, 0.18, 0.08, fabric, [-w / 2 + 0.15 + cw * (k + 0.5), 0.73, -0.3], [-0.15, 0, 0], col); }
  for (const x of [-1, 1]) s.rbox(0.15, 0.36, 0.9, 0.06, fabric, [x * (w / 2 - 0.075), 0.52, 0], null, col);
  s.rbox(w, 0.5, 0.14, 0.04, fabric, [0, 0.58, -0.39], null, col);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s.add(G.cyl(0.02, 0.015, 0.2, 8), leg, [x * (w / 2 - 0.08), 0.1, z * 0.38]);
  (cushCols || []).forEach((cc, i) => s.rbox(0.42, 0.4, 0.13, 0.07, fabric, [-w / 2 + 0.45 + i * (w - 0.9) / Math.max(1, cushCols.length - 1), 0.72, -0.18], [-0.25, rnd(-0.2, 0.2), rnd(-0.12, 0.12)], cc));
}
// Chaise en bois
export function woodChair(B, wood, p, ry = 0, col) {
  const c = B.at(p, [0, ry, 0]);
  c.rbox(0.44, 0.035, 0.42, 0.01, wood, [0, 0.45, 0], null, col);
  for (const [x, z] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) c.add(G.cyl(0.016, 0.014, 0.45, 8), wood, [x, 0.225, z], null, null, col);
  for (const x of [-0.19, 0.19]) c.add(G.cyl(0.016, 0.016, 0.45, 8), wood, [x, 0.68, -0.19], [-0.08, 0, 0], null, col);
  for (const y of [0.62, 0.78]) c.rbox(0.42, 0.06, 0.02, 0.008, wood, [0, y, -0.2], [-0.08, 0, 0], col);
}
// Tapis à motif
export function rugTex(kind = 'berbere', base = '#e9e1d0', line = '#3b3a36') {
  return paint(512, 768, (c, w, h) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    if (kind === 'berbere') { c.strokeStyle = line; c.lineWidth = 5; for (let y = -w; y < h + w; y += 90) { c.beginPath(); for (let x = 0; x <= w; x += 64) c.lineTo(x, y + ((x / 64) % 2 ? 45 : 0)); c.stroke(); } c.fillStyle = line; for (let y = 22; y < h; y += 90) for (let x = 32; x < w; x += 128) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 10, y + 10); c.lineTo(x, y + 20); c.lineTo(x - 10, y + 10); c.fill(); } }
    else { c.strokeStyle = line; c.lineWidth = 14; c.strokeRect(26, 26, w - 52, h - 52); c.lineWidth = 4; c.strokeRect(54, 54, w - 108, h - 108); c.fillStyle = line; c.globalAlpha = 0.5; for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse(w / 2, h / 2, 40 + k * 30, 60 + k * 45, 0, 0, 7); c.lineWidth = 3; c.strokeStyle = line; c.stroke(); } c.globalAlpha = 1; }
    for (let i = 0; i < w; i += 3) { c.fillStyle = 'rgba(0,0,0,0.05)'; c.fillRect(i, 0, 1, h); }
    noiseFill(c, w, h, { alpha: 0.25, op: 'multiply', sx: 1, sy: 1, s: 41 });
  });
}
// Horloge murale à l'heure réelle ; renvoie la fonction de mise à jour
export function wallClock(group, p, ry = 0, r = 0.17, face = '#f7f4ec', rim = '#222') {
  const g = new THREE.Group(); g.position.set(...p); g.rotation.y = ry; group.add(g);
  const ft = paint(256, 256, (c, w) => { c.fillStyle = face; c.fillRect(0, 0, w, w); c.fillStyle = '#222'; c.textAlign = 'center'; c.font = '600 26px Inter, sans-serif'; for (let k = 1; k <= 12; k++) { const a = k / 12 * Math.PI * 2 - Math.PI / 2; c.fillText(String(k), w / 2 + Math.cos(a) * 98, w / 2 + Math.sin(a) * 98 + 9); } for (let k = 0; k < 60; k++) { const a = k / 60 * Math.PI * 2; c.fillRect(w / 2 + Math.cos(a) * 118 - 1, w / 2 + Math.sin(a) * 118 - 1, k % 5 ? 2 : 4, k % 5 ? 2 : 4); } });
  const faceM = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.4 })); faceM.position.z = 0.0135; g.add(faceM);
  const rimM = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 8, 48), new THREE.MeshStandardMaterial({ color: rim, roughness: 0.4, metalness: 0.5 })); rimM.position.z = 0.013; g.add(rimM);
  const back = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.025, 48), rimM.material); back.rotation.x = Math.PI / 2; g.add(back);
  const hand = (len, wd, col, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(wd, len, 0.003), new THREE.MeshStandardMaterial({ color: col })); m.geometry.translate(0, len / 2 - 0.015, 0); m.position.z = z; g.add(m); return m; };
  const hh = hand(r * 0.5, 0.012, '#1a1a1a', 0.016), mm = hand(r * 0.75, 0.008, '#1a1a1a', 0.019), ss = hand(r * 0.8, 0.003, '#c2410c', 0.022);
  return () => { const d = new Date(), s = d.getSeconds() + d.getMilliseconds() / 1000, m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60; ss.rotation.z = -s / 60 * Math.PI * 2; mm.rotation.z = -m / 60 * Math.PI * 2; hh.rotation.z = -h / 12 * Math.PI * 2; };
}
// Calendrier du mois en cours
export function calendarTex() {
  const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
  return paint(512, 720, (c, w, h) => {
    const d = new Date(), y = d.getFullYear(), mo = d.getMonth(), first = (new Date(y, mo, 1).getDay() + 6) % 7, days = new Date(y, mo + 1, 0).getDate();
    c.fillStyle = '#fbfaf6'; c.fillRect(0, 0, w, h);
    const g = c.createLinearGradient(0, 0, w, 330); g.addColorStop(0, '#2f6e5a'); g.addColorStop(1, '#8fb996'); c.fillStyle = g; c.fillRect(0, 0, w, 330);
    c.fillStyle = 'rgba(255,255,255,0.25)'; for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(0, 330); c.lineTo(k * 130 + 40, 150 + k * 20); c.lineTo(k * 130 + 160, 330); c.fill(); }
    c.fillStyle = '#1f2a2a'; c.font = '700 44px Inter, sans-serif'; c.textAlign = 'left'; c.fillText(`${MOIS[mo]} ${y}`, 30, 390);
    c.font = '600 20px Inter, sans-serif'; c.fillStyle = '#6b7676'; ['L', 'M', 'M', 'J', 'V', 'S', 'D'].forEach((t, i) => c.fillText(t, 42 + i * 66, 430));
    c.font = '500 24px Inter, sans-serif';
    for (let k = 1; k <= days; k++) { const i = first + k - 1, col = i % 7, row = (i / 7) | 0, x = 36 + col * 66, yy = 472 + row * 46; if (k === d.getDate()) { c.strokeStyle = '#c2410c'; c.lineWidth = 3; c.beginPath(); c.arc(x + 14, yy - 8, 20, 0, 7); c.stroke(); } c.fillStyle = col > 4 ? '#c2410c' : '#1f2a2a'; c.fillText(String(k), x + (k < 10 ? 7 : 0), yy); }
  });
}
// Tableau de liège avec post-it et photos
export function corkTex() {
  return paint(768, 512, (c, w, h) => {
    c.fillStyle = '#b88a5a'; c.fillRect(0, 0, w, h); for (let k = 0; k < 9000; k++) { c.fillStyle = `rgba(${rand() < 0.5 ? '90,55,25' : '230,190,140'},${rnd(0.15, 0.5)})`; c.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), rnd(1, 3)); }
    const notes = [['#ffe680', 'À faire :\n- relire chap. 2\n- exercices 4-7'], ['#ffb3c7', 'Examen\n12 janvier'], ['#a8e6cf', 'Idée projet :\ngraphe 3D\ndes données'], ['#9ad0ff', 'Ne pas\noublier\nde boire !']];
    notes.forEach(([col, t], i) => { const x = 40 + i * 175 + rnd(-10, 10), y = 40 + (i % 2) * 210 + rnd(-10, 10); c.save(); c.translate(x + 75, y + 75); c.rotate(rnd(-0.08, 0.08)); c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 8; c.shadowOffsetY = 4; c.fillStyle = col; c.fillRect(-75, -75, 150, 150); c.shadowColor = 'transparent'; c.fillStyle = '#2a2a3a'; c.font = 'italic 19px "Comic Sans MS", "Segoe Print", cursive'; t.split('\n').forEach((l, j) => c.fillText(l, -62, -40 + j * 26)); c.fillStyle = '#c0392b'; c.beginPath(); c.arc(0, -66, 7, 0, 7); c.fill(); c.restore(); });
    for (let k = 0; k < 2; k++) { const x = 130 + k * 360, y = 270 - k * 220 + 10; c.save(); c.translate(x + 70, y + 85); c.rotate(rnd(-0.12, 0.12)); c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 8; c.fillStyle = '#fafafa'; c.fillRect(-70, -85, 140, 170); c.shadowColor = 'transparent'; const g = c.createLinearGradient(0, -75, 0, 45); g.addColorStop(0, k ? '#7fb3e6' : '#f6b27a'); g.addColorStop(1, k ? '#3c7a4a' : '#2a5a7a'); c.fillStyle = g; c.fillRect(-60, -75, 120, 120); c.fillStyle = k ? '#2f5d3a' : '#1f3b5c'; c.beginPath(); c.moveTo(-60, 45); c.lineTo(-20, -10); c.lineTo(10, 20); c.lineTo(40, -25); c.lineTo(60, 45); c.fill(); c.restore(); }
  });
}
// Écran : éditeur de code
export function screenTex() {
  return paint(768, 432, (c, w, h) => {
    c.fillStyle = '#1b1f27'; c.fillRect(0, 0, w, h); c.fillStyle = '#232833'; c.fillRect(0, 0, 150, h); c.fillStyle = '#2b313d'; c.fillRect(0, 0, w, 26);
    ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.arc(16 + i * 18, 13, 5, 0, 7); c.fill(); });
    c.font = '13px Menlo, Consolas, monospace'; c.fillStyle = '#8b93a5'; ['▾ projet', '  index.html', '  style.css', '▾ js', '   main.js', '   scene.js', '   data.js', '  README.md'].forEach((t, i) => c.fillText(t, 10, 50 + i * 20));
    const toks = [['#c678dd', 'import'], ['#e5c07b', ' * as THREE'], ['#c678dd', ' from'], ['#98c379', " './three.js'"], [null], ['#c678dd', 'export function'], ['#61afef', ' moyenne'], ['#abb2bf', '(xs) {'], [null, 1], ['#c678dd', '  const'], ['#e06c75', ' n'], ['#abb2bf', ' = xs.length;'], [null, 1], ['#c678dd', '  return'], ['#abb2bf', ' xs.reduce((a, b) => a + b, '], ['#d19a66', '0'], ['#abb2bf', ') / n;'], [null], ['#abb2bf', '}'], [null], ['#7f848e', '// écart-type de l’échantillon'], [null], ['#c678dd', 'export function'], ['#61afef', ' ecartType'], ['#abb2bf', '(xs) {'], [null], ['#c678dd', '  const'], ['#e06c75', ' m'], ['#abb2bf', ' = moyenne(xs);'], [null]];
    let x = 200, y = 56, ln = 1; c.fillStyle = '#4b5263'; c.fillText(String(ln), 168, y);
    for (const [col, t] of toks) { if (!col) { y += 20; x = 200; ln++; c.fillStyle = '#4b5263'; c.fillText(String(ln), ln > 9 ? 162 : 168, y); continue; } c.fillStyle = col; c.fillText(t, x, y); x += c.measureText(t).width; }
    c.fillStyle = '#528bff'; c.fillRect(x + 2, y - 12, 2, 16);
  });
}
export function keyboardTex() { return paint(512, 160, (c, w, h) => { c.fillStyle = '#2a2c30'; c.fillRect(0, 0, w, h); const rows = [14, 14, 13, 12]; rows.forEach((n, r) => { for (let k = 0; k < n; k++) { c.fillStyle = '#d9d9d6'; c.fillRect(8 + k * 35.5 + r * 8, 8 + r * 36, 31, 31); } }); c.fillStyle = '#d9d9d6'; c.fillRect(120, 8 + 4 * 36, 250, 0); c.fillRect(130, 148 - 4, 240, -4); }); }
// Petite table d'appoint ronde (à côté de soi, hors du champ des fenêtres) ; renvoie la hauteur du plateau
export function sideTable(B, topM, legM, p, h = 0.58) {
  B.add(G.cyl(0.24, 0.24, 0.03, 32), topM, [p[0], h - 0.015, p[2]]); B.add(G.cyl(0.018, 0.018, h - 0.03, 8), legM, [p[0], (h - 0.03) / 2, p[2]]); B.add(G.cyl(0.17, 0.19, 0.02, 24), legM, [p[0], 0.01, p[2]]);
  return h;
}
