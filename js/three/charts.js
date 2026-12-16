// Graphiques 3D saisissables : histogramme, nuage 2D/3D, courbe, barres, surface
import * as THREE from '../../lib/three.module.js';
import { app } from '../core/app.js';
import { uid } from '../core/store.js';
import { colValues, stats, histogram, numericCols, linreg } from '../core/data.js';
import { normCdf, fmt } from '../core/mathparse.js';
import { labelSprite } from './illustration.js';
import { headPos, headDir } from './scene.js';

export const CHART_TYPES = { hist: 'Histogramme', scatter: 'Nuage de points', scatter3: 'Nuage 3D', line: 'Courbe', bars: 'Barres (catégories)', box: 'Boîte à moustaches' };
export const PALETTES = {
  corail: ['#ff7a59', '#ffb199', '#cfe8e4'], sarcelle: ['#5fb3a8', '#2f9e6a', '#cfe8e4'], ocean: ['#3a86ff', '#8ecae6', '#ffd166'],
  aurore: ['#c77dff', '#ff6fb5', '#ffd6a5'], foret: ['#8ce99a', '#2f9e6a', '#ffe066'],
};
const live = new Map(); // id -> {group, cfg}
const dsOf = cfg => app.project.datasets.find(d => d.id === cfg.ds);

export function newChartCfg(ds, type) {
  const nc = numericCols(ds);
  return { id: uid('g'), ds: ds.id, type: type || (nc.length >= 3 ? 'scatter3' : nc.length >= 2 ? 'scatter' : nc.length ? 'hist' : 'bars'), x: nc[0] ?? 0, y: nc[1] ?? nc[0] ?? 0, z: nc[2] ?? nc[0] ?? 0,
    bins: 20, palette: 'corail', fit: true, mean: true, reg: false, height: 1, place: null, scale: 1 };
}

function disposeTree(o) { o.traverse(c => { c.geometry?.dispose(); if (c.material) { (Array.isArray(c.material) ? c.material : [c.material]).forEach(m => { m.map?.dispose(); m.dispose(); }); } }); }

// Construit le contenu d'un graphique dans un cube de 1 × 1 × 1 (x, y, z dans [-0.5, 0.5])
function buildContent(cfg, ds) {
  const g = new THREE.Group(); const pal = PALETTES[cfg.palette] || PALETTES.corail;
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.02, cfg.type === 'scatter3' ? 1.12 : 0.36), new THREE.MeshStandardMaterial({ color: '#1d3533', roughness: 0.8 }));
  base.position.y = -0.52; g.add(base);
  const axisMat = new THREE.LineBasicMaterial({ color: '#cfe8e4', transparent: true, opacity: 0.6 });
  const axes = (pts) => g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(...p))), axisMat));
  const lab = (t, p, s = 0.07) => { const sp = labelSprite(String(t).slice(0, 40), { size: s }); sp.position.set(...p); g.add(sp); };
  const H = cfg.height || 1;
  const xs = colValues(ds, cfg.x), ys = colValues(ds, cfg.y), zs = colValues(ds, cfg.z);
  const norm = (v, s) => s.max === s.min ? 0 : (v - s.min) / (s.max - s.min) - 0.5;
  const info = [];

  if (cfg.type === 'hist' || cfg.type === 'box') {
    const st = stats(xs); if (!st) { lab('Pas de valeurs numériques', [0, 0, 0]); return { g, info }; }
    if (cfg.type === 'hist') {
      const h = histogram(xs, cfg.bins); const max = Math.max(...h.counts, 1), n = h.counts.length, bw = 1 / n;
      const geo = new THREE.BoxGeometry(bw * 0.9, 1, 0.22); const mat = new THREE.MeshStandardMaterial({ color: pal[0], roughness: 0.5 });
      const im = new THREE.InstancedMesh(geo, mat, n); const M = new THREE.Matrix4();
      h.counts.forEach((c, i) => { const hh = Math.max(0.002, c / max * H); M.compose(new THREE.Vector3(-0.5 + bw * (i + 0.5), -0.51 + hh / 2, 0), new THREE.Quaternion(), new THREE.Vector3(1, hh, 1)); im.setMatrixAt(i, M); });
      g.add(im);
      if (cfg.fit && !h.discrete && st.sd > 0) { // densité normale ajustée, à la même échelle
        const pts = []; for (let k = 0; k <= 80; k++) { const x = h.lo + (h.hi - h.lo) * k / 80; const dens = Math.exp(-((x - st.mean) ** 2) / (2 * st.var)) / (st.sd * Math.sqrt(2 * Math.PI)); pts.push(new THREE.Vector3(-0.5 + k / 80, -0.51 + dens * st.n * h.w / max * H, 0.13)); }
        g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: pal[2] }))); info.push('courbe : loi normale ajustée');
      }
      if (cfg.mean) { const mx = -0.5 + (st.mean - h.lo) / (h.hi - h.lo); axes([[mx, -0.51, 0.14], [mx, -0.51 + H * 1.02, 0.14]]); lab('moyenne ' + fmt(st.mean, 3), [mx, -0.42 + H, 0.16], 0.06); }
      lab(fmt(h.lo + (h.discrete ? 0.5 : 0), 3), [-0.5, -0.6, 0.15], 0.055); lab(fmt(h.hi - (h.discrete ? 0.5 : 0), 3), [0.5, -0.6, 0.15], 0.055); lab('max ' + max, [-0.62, -0.51 + H, 0], 0.05);
    } else {
      const s = st; const sc = v => -0.5 + (v - s.min) / ((s.max - s.min) || 1);
      const box = new THREE.Mesh(new THREE.BoxGeometry(sc(s.q3) - sc(s.q1) || 0.01, 0.3, 0.22), new THREE.MeshStandardMaterial({ color: pal[0] }));
      box.position.set((sc(s.q1) + sc(s.q3)) / 2, -0.1, 0); g.add(box);
      axes([[sc(s.min), -0.1, 0], [sc(s.q1), -0.1, 0], [sc(s.q3), -0.1, 0], [sc(s.max), -0.1, 0], [sc(s.median), -0.27, 0.12], [sc(s.median), 0.07, 0.12], [sc(s.min), -0.2, 0], [sc(s.min), 0, 0], [sc(s.max), -0.2, 0], [sc(s.max), 0, 0]]);
      [['min', s.min], ['Q1', s.q1], ['médiane', s.median], ['Q3', s.q3], ['max', s.max]].forEach(([k, v], i) => lab(`${k} ${fmt(v, 3)}`, [sc(v), 0.12 + (i % 2) * 0.1, 0.12], 0.05));
    }
    info.push(`n = ${st.n}`, `moyenne ${fmt(st.mean, 4)}`, `écart-type ${fmt(st.sd, 4)}`, `médiane ${fmt(st.median, 4)}`);
    lab(ds.cols[cfg.x], [0, -0.68, 0.15], 0.065);
  } else if (cfg.type === 'scatter' || cfg.type === 'scatter3' || cfg.type === 'line') {
    const n = Math.min(xs.length, ys.length, cfg.type === 'scatter3' ? zs.length : 1e9);
    if (n < 1) { lab('Pas de valeurs numériques', [0, 0, 0]); return { g, info }; }
    const sx = stats(xs.slice(0, n)), sy = stats(ys.slice(0, n)), sz = cfg.type === 'scatter3' ? stats(zs.slice(0, n)) : null;
    const yy = v => norm(v, sy) * H; const P = i => new THREE.Vector3(norm(xs[i], sx), yy(ys[i]), sz ? norm(zs[i], sz) : 0);
    if (cfg.type === 'line') {
      const idx = [...Array(n).keys()].sort((a, b) => xs[a] - xs[b]);
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(idx.map(P)), new THREE.LineBasicMaterial({ color: pal[0] })));
    } else {
      const r = n > 2000 ? 0.008 : n > 400 ? 0.012 : 0.018;
      const im = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 }), n);
      const M = new THREE.Matrix4(), c0 = new THREE.Color(pal[0]), c1 = new THREE.Color(pal[1]), c = new THREE.Color();
      for (let i = 0; i < n; i++) { M.makeTranslation(P(i)); im.setMatrixAt(i, M); im.setColorAt(i, c.copy(c0).lerp(c1, sz ? norm(zs[i], sz) + 0.5 : norm(ys[i], sy) + 0.5)); }
      g.add(im);
    }
    if (cfg.reg && cfg.type !== 'scatter3') { const { a, b } = linreg(xs.slice(0, n), ys.slice(0, n)); const f = x => yy(a * x + b); axes([[-0.5, f(sx.min), 0.02], [0.5, f(sx.max), 0.02]]); info.push(`droite : y = ${fmt(a, 3)} x + ${fmt(b, 3)}`); }
    const d = cfg.type === 'scatter3' ? 0.5 : 0;
    axes([[-0.5, -0.5 * H, -d], [0.5, -0.5 * H, -d], [-0.5, -0.5 * H, -d], [-0.5, 0.5 * H, -d], ...(d ? [[-0.5, -0.5 * H, -d], [-0.5, -0.5 * H, d]] : [])]);
    lab(ds.cols[cfg.x], [0.35, -0.5 * H - 0.08, -d], 0.06); lab(ds.cols[cfg.y], [-0.58, 0.45 * H, -d], 0.06); if (d) lab(ds.cols[cfg.z], [-0.5, -0.5 * H - 0.08, 0.45], 0.06);
    lab(fmt(sx.min, 3), [-0.5, -0.5 * H - 0.16, -d], 0.045); lab(fmt(sx.max, 3), [0.5, -0.5 * H - 0.16, -d], 0.045); lab(fmt(sy.min, 3), [-0.62, -0.5 * H, -d], 0.045); lab(fmt(sy.max, 3), [-0.62, 0.5 * H, -d], 0.045);
    info.push(`n = ${n}`);
    if (n > 2) { const mx = sx.mean, my = sy.mean; let sxy = 0; for (let i = 0; i < n; i++) sxy += (xs[i] - mx) * (ys[i] - my); info.push(`corrélation ${fmt(sxy / (n - 1) / (sx.sd * sy.sd), 3)}`); }
  } else if (cfg.type === 'bars') {
    // catégories (colonne x) -> valeur (colonne y numérique, ou effectifs)
    const numY = numericCols(ds).includes(cfg.y) && cfg.y !== cfg.x;
    const agg = new Map(); for (const r of ds.rows) { const k = String(r[cfg.x] ?? ''); const v = numY ? (typeof r[cfg.y] === 'number' ? r[cfg.y] : 0) : 1; agg.set(k, (agg.get(k) || 0) + v); }
    const items = [...agg.entries()].sort((a, b) => b[1] - a[1]).slice(0, 24); const max = Math.max(...items.map(i => Math.abs(i[1])), 1e-9), bw = 1 / Math.max(1, items.length);
    items.forEach(([k, v], i) => {
      const hh = Math.max(0.003, Math.abs(v) / max * H); const m = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.8, hh, 0.22), new THREE.MeshStandardMaterial({ color: pal[i % 2], roughness: 0.5 }));
      m.position.set(-0.5 + bw * (i + 0.5), -0.51 + hh / 2, 0); g.add(m);
      if (items.length <= 14) { const sp = labelSprite(k.slice(0, 18), { size: 0.045 }); sp.position.set(-0.5 + bw * (i + 0.5), -0.6 - (i % 2) * 0.06, 0.15); g.add(sp); const sv = labelSprite(fmt(v, 3), { size: 0.04 }); sv.position.set(-0.5 + bw * (i + 0.5), -0.48 + hh, 0.14); g.add(sv); }
    });
    info.push(`${agg.size} catégories`, numY ? `somme de « ${ds.cols[cfg.y]} »` : 'effectifs');
  }
  return { g, info };
}

export function buildChart(cfg) {
  const ds = dsOf(cfg); let e = live.get(cfg.id);
  if (!e) {
    const root = new THREE.Group(); root.name = 'chart'; app.world.add(root);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.35, 1.1), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 0.02; hit.userData.root = root; root.add(hit);
    const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.2, 1.35, 1.1)), new THREE.LineBasicMaterial({ color: '#ff7a59', transparent: true, opacity: 0, depthWrite: false })); root.add(frame);
    root.userData = { hit, chart: cfg.id, scaleLimits: [0.15, 4], face: false,
      onHover: on => { frame.material.opacity = on ? 0.6 : (app.project.selChart === cfg.id ? 0.25 : 0); },
      onGrab: () => { frame.material.opacity = 0.9; app.project.selChart = cfg.id; app.emit('charts'); },
      onRelease: () => { frame.material.opacity = 0.25; saveTransform(cfg.id); } };
    hit.userData.root = root; app.grabbables.push(root);
    e = { root, frame, content: null, title: null }; live.set(cfg.id, e);
    if (cfg.place) { e.root.position.fromArray(cfg.place.p); e.root.quaternion.fromArray(cfg.place.q); e.root.scale.setScalar(cfg.place.s); }
    else { // devant le regard, un peu à droite
      const hp = headPos(), d = headDir(); d.y = 0; d.normalize(); const side = new THREE.Vector3(-d.z, 0, d.x);
      const p = hp.clone().addScaledVector(d, 1.3).addScaledVector(side, 0.55); p.y = hp.y - 0.1;
      e.root.position.copy(app.world.worldToLocal(p)); e.root.lookAt(hp.x, p.y, hp.z); e.root.scale.setScalar(0.45); saveTransform(cfg.id);
    }
  }
  if (e.content) { e.root.remove(e.content); disposeTree(e.content); }
  if (e.title) { e.root.remove(e.title); disposeTree(e.title); }
  if (!ds) { e.content = new THREE.Group(); const l = labelSprite('Données supprimées'); e.content.add(l); e.root.add(e.content); return e; }
  const { g, info } = buildContent(cfg, ds); e.content = g; e.root.add(g); e.info = info;
  const deep = cfg.type === 'scatter3'; e.root.userData.hit.scale.z = deep ? 1 : 0.4; e.frame.scale.z = deep ? 1 : 0.4;
  e.title = labelSprite(`${CHART_TYPES[cfg.type]} · ${ds.name}`.slice(0, 60), { size: 0.08 }); e.title.position.set(0, 0.66, 0); e.root.add(e.title);
  e.frame.material.opacity = app.project.selChart === cfg.id ? 0.25 : 0;
  return e;
}
export function chartInfo(id) { return live.get(id)?.info || []; }
export function saveTransform(id) {
  const e = live.get(id), cfg = app.project.charts.find(c => c.id === id); if (!e || !cfg) return;
  cfg.place = { p: e.root.position.toArray(), q: e.root.quaternion.toArray(), s: e.root.scale.x }; app.emit('dirty');
}
export function removeChart(id) { const e = live.get(id); if (e) { app.world.remove(e.root); disposeTree(e.root); app.grabbables.splice(app.grabbables.indexOf(e.root), 1); live.delete(id); } }
export function chartRoot(id) { return live.get(id)?.root; }
export function syncCharts() { // reconstruit tous les graphiques du projet ouvert
  for (const id of [...live.keys()]) if (!app.project.charts.find(c => c.id === id)) removeChart(id);
  for (const cfg of app.project.charts) buildChart(cfg);
}
export function clearCharts() { for (const id of [...live.keys()]) removeChart(id); }
export function rebuildForDataset(dsId) { for (const cfg of app.project.charts) if (cfg.ds === dsId) buildChart(cfg); }
export function selectFrame() { for (const [id, e] of live) e.frame.material.opacity = app.project.selChart === id ? 0.25 : 0; }
export function rotateChart(id, a) { const e = live.get(id); if (e) { e.root.rotateY(a); saveTransform(id); } }
export function scaleChart(id, f) { const e = live.get(id); if (e) { e.root.scale.setScalar(Math.min(4, Math.max(0.15, e.root.scale.x * f))); saveTransform(id); } }
export function bringChart(id) { const e = live.get(id); if (!e) return; const cfg = app.project.charts.find(c => c.id === id); cfg.place = null; removeChart(id); buildChart(cfg); }

// Version 2D d'un graphique, pour l'aperçu et l'export PNG
export function draw2D(ctx, x0, y0, W, H, cfg, ds, colors = { ink: '#e9f4f1', mute: '#9fbcb6', grid: '#2c4744' }) {
  const pal = PALETTES[cfg.palette] || PALETTES.corail; ctx.save(); ctx.font = '400 18px Inter, sans-serif';
  const L = x0 + 70, R = x0 + W - 20, T = y0 + 20, B = y0 + H - 50;
  ctx.strokeStyle = colors.grid; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(L, T); ctx.lineTo(L, B); ctx.lineTo(R, B); ctx.stroke();
  const xs = colValues(ds, cfg.x), ys = colValues(ds, cfg.y);
  const txt = (t, x, y, al = 'left') => { ctx.fillStyle = colors.mute; ctx.textAlign = al; ctx.fillText(t, x, y); ctx.textAlign = 'left'; };
  if (cfg.type === 'hist' || cfg.type === 'box') {
    const st = stats(xs); if (!st) { txt('Pas de valeurs numériques', L + 10, T + 30); ctx.restore(); return; }
    const h = histogram(xs, cfg.bins); const max = Math.max(...h.counts, 1), bw = (R - L) / h.counts.length;
    ctx.fillStyle = pal[0]; h.counts.forEach((c, i) => { const hh = c / max * (B - T); ctx.fillRect(L + i * bw + 1, B - hh, bw - 2, hh); });
    if (cfg.fit && !h.discrete && st.sd > 0) { ctx.strokeStyle = pal[2]; ctx.lineWidth = 3; ctx.beginPath(); for (let k = 0; k <= 100; k++) { const x = h.lo + (h.hi - h.lo) * k / 100, d = Math.exp(-((x - st.mean) ** 2) / (2 * st.var)) / (st.sd * Math.sqrt(2 * Math.PI)); const py = B - d * st.n * h.w / max * (B - T); k ? ctx.lineTo(L + (R - L) * k / 100, py) : ctx.moveTo(L, py); } ctx.stroke(); }
    txt(fmt(h.lo, 3), L, B + 24); txt(fmt(h.hi, 3), R, B + 24, 'right'); txt(String(max), L - 8, T + 14, 'right'); txt(ds.cols[cfg.x], (L + R) / 2, B + 44, 'center');
  } else if (cfg.type === 'bars') {
    const agg = new Map(); const numY = numericCols(ds).includes(cfg.y) && cfg.y !== cfg.x; for (const r of ds.rows) { const k = String(r[cfg.x] ?? ''); agg.set(k, (agg.get(k) || 0) + (numY ? (+r[cfg.y] || 0) : 1)); }
    const items = [...agg.entries()].sort((a, b) => b[1] - a[1]).slice(0, 24), max = Math.max(...items.map(i => i[1]), 1e-9), bw = (R - L) / Math.max(1, items.length);
    items.forEach(([k, v], i) => { const hh = Math.max(0, v) / max * (B - T); ctx.fillStyle = pal[i % 2]; ctx.fillRect(L + i * bw + 3, B - hh, bw - 6, hh); });
    txt(`${items.length} catégories`, L, B + 24);
  } else {
    const n = Math.min(xs.length, ys.length); if (!n) { txt('Pas de valeurs numériques', L + 10, T + 30); ctx.restore(); return; }
    const sx = stats(xs.slice(0, n)), sy = stats(ys.slice(0, n)); const px = v => L + (v - sx.min) / ((sx.max - sx.min) || 1) * (R - L), py = v => B - (v - sy.min) / ((sy.max - sy.min) || 1) * (B - T);
    if (cfg.type === 'line') { const idx = [...Array(n).keys()].sort((a, b) => xs[a] - xs[b]); ctx.strokeStyle = pal[0]; ctx.lineWidth = 3; ctx.beginPath(); idx.forEach((i, k) => k ? ctx.lineTo(px(xs[i]), py(ys[i])) : ctx.moveTo(px(xs[i]), py(ys[i]))); ctx.stroke(); }
    else { ctx.fillStyle = pal[0]; const r = n > 1000 ? 2 : 4; for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.arc(px(xs[i]), py(ys[i]), r, 0, 7); ctx.fill(); } }
    if (cfg.reg) { const { a, b } = linreg(xs.slice(0, n), ys.slice(0, n)); ctx.strokeStyle = pal[2]; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px(sx.min), py(a * sx.min + b)); ctx.lineTo(px(sx.max), py(a * sx.max + b)); ctx.stroke(); }
    txt(fmt(sx.min, 3), L, B + 24); txt(fmt(sx.max, 3), R, B + 24, 'right'); txt(fmt(sy.max, 3), L - 8, T + 14, 'right'); txt(fmt(sy.min, 3), L - 8, B, 'right');
    txt(`${ds.cols[cfg.x]} → ${ds.cols[cfg.y]}`, (L + R) / 2, B + 44, 'center');
  }
  ctx.restore();
}
export { normCdf };
