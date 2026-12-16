// Zone de données : jeux importés, simulés ou récupérés sur le web ; tableau, statistiques, colonnes calculées
import { app, download, safeName } from '../core/app.js';
import { uid } from '../core/store.js';
import { GENERATORS, generate, regenerate, stats, numericCols, colValues, correlation, toCSV, addFormulaColumn, parseCSV, parseJSONData, makeDataset } from '../core/data.js';
import { fmt } from '../core/mathparse.js';
import { C, FONT, ellipsis } from '../ui/win.js';
import { newChartCfg, buildChart, rebuildForDataset, draw2D, removeChart } from '../three/charts.js';

const { wm } = app;
const V = { view: 'table', col0: 0, prevCol: 0, gen: 'normale', params: { ...GENERATORS.normale.params }, n: 500, fname: '', fexpr: '', url: '', rename: '', confirmDel: false, busy: false };
const P = () => app.project;
export const currentDs = () => P().datasets.find(d => d.id === P().selDs) || null;

export function addDataset(ds, open = true) { P().datasets.push(ds); P().selDs = ds.id; app.emit('data'); app.emit('dirty'); if (open) wm.open('data'); return ds; }
export function dataContext() {
  const d = currentDs(); if (!d) return null;
  const nc = numericCols(d); const st = nc.map(i => { const s = stats(colValues(d, i)); return s ? `${d.cols[i]} : n=${s.n}, moyenne=${fmt(s.mean, 4)}, écart-type=${fmt(s.sd, 4)}, min=${fmt(s.min, 4)}, médiane=${fmt(s.median, 4)}, max=${fmt(s.max, 4)}` : ''; }).filter(Boolean);
  return `Jeu de données « ${d.name} » (${d.rows.length} lignes, colonnes : ${d.cols.join(', ')})\nStatistiques :\n${st.join('\n')}\nPremières lignes (CSV) :\n${toCSV({ ...d, rows: d.rows.slice(0, 30) })}`;
}
export function makeChart(type) {
  const d = currentDs(); if (!d) return app.toast("Choisis d'abord un jeu de données.");
  const cfg = newChartCfg(d, type); if (type === 'hist' || type === 'box') cfg.x = numericCols(d)[V.prevCol % Math.max(1, numericCols(d).length)] ?? 0;
  P().charts.push(cfg); P().selChart = cfg.id; buildChart(cfg); app.emit('charts'); app.emit('dirty');
  app.toast('Graphique 3D créé à côté de toi : saisis-le pour le déplacer, écarte les mains pour l’agrandir. Règle-le dans « Graphiques ».', 6000);
}
async function loadURL() {
  let u = V.url.trim(); if (!u) return; if (!/^https?:\/\//i.test(u)) u = 'https://' + u; V.busy = true; wm.wins.data.draw();
  try { const r = await fetch(u); if (!r.ok) throw new Error('réponse ' + r.status); const t = await r.text(); const name = decodeURIComponent(u.split('/').pop().split('?')[0]) || 'Données web';
    const ds = /^\s*[[{]/.test(t) ? parseJSONData(t, name) : parseCSV(t, name); ds.source = u; addDataset(ds); V.view = 'table'; app.toast(`Chargé : ${ds.rows.length} lignes`); }
  catch (e) { app.toast('Chargement impossible : ' + (e.message || e) + " (le site doit autoriser la lecture depuis une autre page)", 7000); }
  V.busy = false; wm.wins.data.draw();
}

function table(c, p, d, x, y, w, h) {
  const nc = d.cols.length, per = Math.max(1, Math.min(nc, Math.floor(w / 170))), cw = (w - 70) / per; V.col0 = Math.min(V.col0, Math.max(0, nc - per));
  const rowH = 40, rows = Math.floor((h - 50 - 64) / rowH); const r0 = Math.min(p.scroll.rows || 0, Math.max(0, d.rows.length - rows)); p.scroll.rows = r0; p.scrollMax.rows = Math.max(0, d.rows.length - rows);
  c.fillStyle = C.btn; c.fillRect(x, y, w, 44); c.font = `700 20px ${FONT}`; c.fillStyle = C.ink;
  c.fillText('#', x + 10, y + 29); const num = numericCols(d);
  for (let k = 0; k < per && V.col0 + k < nc; k++) { const ci = V.col0 + k; c.fillStyle = num.includes(ci) ? C.ice : C.ink; c.fillText(ellipsis(c, d.cols[ci], cw - 14), x + 70 + k * cw, y + 29); }
  c.font = `400 20px ${FONT}`;
  for (let i = 0; i < rows && r0 + i < d.rows.length; i++) {
    const ry = y + 50 + i * rowH, row = d.rows[r0 + i]; if (i % 2) { c.fillStyle = 'rgba(255,255,255,0.04)'; c.fillRect(x, ry - 4, w, rowH); }
    c.fillStyle = C.mute; c.fillText(String(r0 + i + 1), x + 10, ry + 22);
    for (let k = 0; k < per && V.col0 + k < nc; k++) { const v = row[V.col0 + k]; c.fillStyle = C.ink; c.fillText(ellipsis(c, typeof v === 'number' ? fmt(v, 4) : String(v ?? ''), cw - 14), x + 70 + k * cw, ry + 22); }
  }
  p.row(x, y + h - 58, w, 54, [['▲ lignes', () => p.scrollBy(-rows, 'rows')], ['▼ lignes', () => p.scrollBy(rows, 'rows')], ['◀ colonnes', () => { V.col0 = Math.max(0, V.col0 - 1); p.draw(); }, null, { disabled: V.col0 === 0 }], ['colonnes ▶', () => { V.col0++; p.draw(); }, null, { disabled: V.col0 + per >= nc }]], 10, 20);
}
function statsView(c, p, d, x, y, w) {
  const nc = numericCols(d); c.font = `700 20px ${FONT}`; const heads = ['colonne', 'n', 'moyenne', 'écart-type', 'min', 'Q1', 'médiane', 'Q3', 'max']; const cw = w / heads.length;
  heads.forEach((h, k) => { c.fillStyle = C.ice; c.fillText(h, x + k * cw, y + 26); });
  c.font = `400 20px ${FONT}`;
  nc.slice(0, 11).forEach((ci, r) => { const s = stats(colValues(d, ci)); const vals = [d.cols[ci], s.n, s.mean, s.sd, s.min, s.q1, s.median, s.q3, s.max]; vals.forEach((v, k) => { c.fillStyle = k ? C.ink : C.acc; c.fillText(ellipsis(c, typeof v === 'number' && k > 1 ? fmt(v, 3) : String(v), cw - 8), x + k * cw, y + 66 + r * 40); }); });
  if (!nc.length) p.label('Aucune colonne numérique.', x, y + 70, 22);
  if (nc.length >= 2) { const r = correlation(colValues(d, nc[0]), colValues(d, nc[1])); p.label(`Corrélation entre « ${d.cols[nc[0]]} » et « ${d.cols[nc[1]]} » : ${fmt(r, 4)}`, x, y + 70 + Math.min(11, nc.length) * 40, 22, C.ice); }
}
function genView(c, p, x, y, w, h) {
  const keys = Object.keys(GENERATORS), half = (w - 10) / 2;
  keys.forEach((k, i) => p.btn(x + (i % 2) * (half + 10), y + Math.floor(i / 2) * 56, half, 48, GENERATORS[k].label, () => { V.gen = k; V.params = { ...GENERATORS[k].params }; p.draw(); }, V.gen === k ? 'on' : null, 19, { align: 'left' }));
  let yy = y + Math.ceil(keys.length / 2) * 56 + 14; const g = GENERATORS[V.gen];
  for (const [k, v] of Object.entries(V.params)) {
    p.label(`${k} = ${fmt(v, 3)}`, x, yy + 34, 24, C.ink, 700);
    p.row(x + 230, yy, w - 230, 50, [['− −', () => { V.params[k] = +(v - g.steps[k] * 4).toFixed(4); p.draw(); }], ['−', () => { V.params[k] = +(v - g.steps[k]).toFixed(4); p.draw(); }], ['+', () => { V.params[k] = +(v + g.steps[k]).toFixed(4); p.draw(); }], ['+ +', () => { V.params[k] = +(v + g.steps[k] * 4).toFixed(4); p.draw(); }]], 8, 22);
    yy += 60;
  }
  p.label(`n = ${V.n} tirages`, x, yy + 34, 24, C.ink, 700);
  p.row(x + 230, yy, w - 230, 50, [['÷ 10', () => { V.n = Math.max(10, Math.round(V.n / 10)); p.draw(); }], ['÷ 2', () => { V.n = Math.max(10, Math.round(V.n / 2)); p.draw(); }], ['× 2', () => { V.n = Math.min(5000, V.n * 2); p.draw(); }], ['× 10', () => { V.n = Math.min(5000, V.n * 10); p.draw(); }]], 8, 22);
  yy += 66; const d = currentDs();
  p.row(x, yy, w, 60, [['Générer un nouveau jeu', () => { addDataset(generate(V.gen, V.params, V.n), false); V.view = 'table'; p.draw(); }, 'acc'],
    ['Mettre à jour le jeu choisi', () => { d.gen = { kind: V.gen, params: { ...V.params }, n: V.n }; regenerate(d); rebuildForDataset(d.id); app.emit('data'); app.emit('dirty'); p.draw(); app.toast('Données et graphiques mis à jour'); }, null, { disabled: !d || !d.gen }]], 12, 21);
  p.label('Astuce : crée un graphique de ce jeu, puis change les paramètres et « Mettre à jour » : le graphique 3D se transforme en direct.', x, yy + 96, 19, C.mute, 400, w);
}

wm.register('data', { title: 'Données', w: 1.5, h: 1.15, scrollKey: 'rows', render(c, p) {
  const pr = P(), d = currentDs(), LW = 340; let y = p.cy;
  p.row(30, y, LW, 56, [['Simuler', () => { V.view = 'gen'; p.draw(); }, V.view === 'gen' ? 'on' : null], ['Par URL', () => { V.view = 'url'; p.draw(); }, V.view === 'url' ? 'on' : null]], 10, 21);
  if (!pr.datasets.length) p.label('Aucun jeu de données.', 36, y + 100, 21);
  p.list(30, y + 68, LW, p.H - 100, pr.datasets.map(x => ({ id: x.id, label: `${x.name}  (${x.rows.length})`, fn: () => { pr.selDs = x.id; V.col0 = 0; p.scroll.rows = 0; V.confirmDel = false; if (V.view === 'gen' && x.gen) { V.gen = x.gen.kind; V.params = { ...x.gen.params }; V.n = x.gen.n; } else if (V.view === 'gen') V.view = 'table'; app.emit('dirty'); p.draw(); } })), { key: 'dl', rowH: 58, fs: 19, sel: pr.selDs });
  const X = LW + 56, W = p.W - X - 30;
  if (V.view === 'gen') { p.label('Simuler une loi de probabilité', X, y + 30, 26, C.ink, 700); if (d) p.btn(p.W - 30 - 240, y, 240, 48, 'Voir le tableau ▶', () => { V.view = 'table'; p.draw(); }, null, 20); genView(c, p, X, y + 56, W, p.H - y - 80); return; }
  if (V.view === 'url') {
    p.label('Charger un fichier CSV ou JSON depuis Internet', X, y + 30, 26, C.ink, 700);
    p.field(X, y + 56, W, 62, { key: 'url', get: () => V.url, set: v => { V.url = v; }, submit: loadURL, placeholder: 'https://exemple.org/donnees.csv' }, 23);
    p.btn(X, y + 132, 300, 62, V.busy ? 'Chargement…' : 'Charger', loadURL, 'acc', 23, { disabled: V.busy });
    p.label("Pour tes propres fichiers (CSV, JSON, Excel enregistré en CSV), utilise le Menu hors du casque : « Importer des données ». Les tableaux des pages Wikipédia s'importent depuis le Lecteur web.", X, y + 240, 21, C.mute, 400, W);
    p.btn(X, y + 330, 300, 56, '◀ Retour', () => { V.view = 'table'; p.draw(); }, null, 22); return;
  }
  if (!d) { p.label('Choisis un jeu à gauche, ou crée-en un avec « Simuler ».', X, y + 40, 24); p.btn(X, y + 70, 420, 64, 'Simuler une loi (ex. normale)', () => { V.view = 'gen'; p.draw(); }, 'acc', 23); return; }
  c.fillStyle = C.ink; c.font = `700 28px ${FONT}`; c.fillText(ellipsis(c, d.name, W), X, y + 30);
  p.label(`${d.rows.length} lignes · ${d.cols.length} colonnes · ${d.source || 'local'}`, X, y + 62, 20);
  const tabs = [['table', 'Tableau'], ['stats', 'Statistiques'], ['preview', 'Aperçu'], ['formula', '+ Colonne calculée'], ['rename', 'Renommer']];
  p.row(X, y + 78, W, 50, tabs.map(([k, l]) => [l, () => { V.view = k; if (k === 'rename') V.rename = d.name; p.draw(); }, V.view === k ? 'on' : null]), 8, 19);
  const top = y + 142, bottom = p.H - 170;
  if (V.view === 'stats') statsView(c, p, d, X, top, W);
  else if (V.view === 'preview') {
    const nc = numericCols(d); if (!nc.length) p.label('Aucune colonne numérique à représenter.', X, top + 30, 22);
    else { const ci = nc[V.prevCol % nc.length]; draw2D(c, X, top, W, bottom - top - 64, { type: 'hist', x: ci, y: ci, bins: 24, palette: 'corail', fit: true }, d, { ink: C.ink, mute: C.mute, grid: C.line });
      p.row(X, bottom - 58, W, 52, [['◀ colonne', () => { V.prevCol = (V.prevCol + nc.length - 1) % nc.length; p.draw(); }], [`« ${d.cols[ci]} »`, () => {}], ['colonne ▶', () => { V.prevCol = (V.prevCol + 1) % nc.length; p.draw(); }]], 10, 20); }
  } else if (V.view === 'formula') {
    p.label('Nom de la nouvelle colonne', X, top + 22, 21);
    p.field(X, top + 34, W, 56, { key: 'fname', get: () => V.fname, set: v => { V.fname = v; }, placeholder: 'ex. carre' }, 23);
    p.label('Formule (avec les noms de colonnes)', X, top + 122, 21);
    p.field(X, top + 134, W, 56, { key: 'fexpr', get: () => V.fexpr, set: v => { V.fexpr = v; }, submit: () => doFormula(d), placeholder: 'ex. x^2  ·  (x - 3) / 2  ·  phi(x)  ·  ln(y)' }, 23);
    p.btn(X, top + 206, 260, 58, 'Ajouter la colonne', () => doFormula(d), 'acc', 22);
    p.label('Colonnes : ' + d.cols.map(s => s.replace(/[^A-Za-z0-9_À-ÿ]/g, '_')).join(', '), X, top + 300, 20, C.ice, 600, W);
    p.label('Fonctions : sqrt ln log exp abs sin cos phi (loi normale) npdf fact C(n;k) min max round, constantes pi et e.', X, top + 336, 19, C.mute, 400, W);
  } else if (V.view === 'rename') {
    p.field(X, top + 10, W, 60, { key: 'rename', get: () => V.rename, set: v => { V.rename = v; }, submit: () => { d.name = V.rename.trim() || d.name; app.emit('dirty'); app.emit('data'); }, placeholder: 'Nouveau nom' }, 24);
    p.btn(X, top + 86, 260, 58, 'Renommer', () => { d.name = V.rename.trim() || d.name; app.emit('dirty'); app.emit('data'); V.view = 'table'; p.draw(); }, 'acc', 22);
  } else table(c, p, d, X, top, W, bottom - top);
  p.row(X, p.H - 156, W, 60, [['Histogramme 3D', () => makeChart('hist')], ['Nuage 2D', () => makeChart('scatter')], ['Nuage 3D', () => makeChart('scatter3')], ['Barres', () => makeChart('bars')]], 10, 20);
  p.row(X, p.H - 86, W, 58, [['Exporter CSV', () => download(safeName(d.name) + '.csv', toCSV(d), 'text/csv')], ['Dupliquer', () => { const n = JSON.parse(JSON.stringify(d)); n.id = uid('d'); n.name += ' (copie)'; addDataset(n, false); p.draw(); }], d.gen ? ['Retirer à nouveau', () => { regenerate(d); rebuildForDataset(d.id); app.emit('dirty'); p.draw(); }] : null,
    [V.confirmDel ? 'Confirmer ?' : 'Supprimer', () => { if (!V.confirmDel) { V.confirmDel = true; p.draw(); setTimeout(() => { V.confirmDel = false; p.draw(); }, 4000); return; }
      pr.charts.filter(g => g.ds === d.id).forEach(g => removeChart(g.id)); pr.charts = pr.charts.filter(g => g.ds !== d.id); pr.datasets = pr.datasets.filter(x => x.id !== d.id); pr.selDs = pr.datasets[0]?.id || null; V.confirmDel = false; app.emit('charts'); app.emit('dirty'); p.draw(); }, 'bad']].filter(Boolean), 10, 20);
} });
function doFormula(d) {
  if (!V.fexpr.trim()) return; try { const bad = addFormulaColumn(d, V.fname.trim() || V.fexpr, V.fexpr); app.toast(`Colonne ajoutée${bad ? ` (${bad} valeurs impossibles laissées vides)` : ''}`); V.fexpr = ''; V.fname = ''; V.view = 'table'; rebuildForDataset(d.id); app.emit('dirty'); }
  catch (e) { app.toast('Formule : ' + e.message); } wm.wins.data.draw();
}
app.on('data', () => { wm.wins.data?.draw(); wm.wins.charts?.draw(); });
app.on('project', () => wm.wins.data?.draw());
export { makeDataset };
