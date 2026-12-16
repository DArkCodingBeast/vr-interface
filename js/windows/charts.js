// Fenêtre Graphiques : régler chaque graphique 3D (type, colonnes, classes, couleurs, taille) et l'exporter
import { app, download, safeName } from '../core/app.js';
import { uid } from '../core/store.js';
import { numericCols } from '../core/data.js';
import { C, FONT, ellipsis } from '../ui/win.js';
import { CHART_TYPES, PALETTES, buildChart, removeChart, chartInfo, rotateChart, scaleChart, bringChart, selectFrame, draw2D, saveTransform } from '../three/charts.js';
import { appendToNote } from './notes.js';

const { wm } = app;
const P = () => app.project;
let confirmDel = false;
const cur = () => P().charts.find(c => c.id === P().selChart) || null;
const upd = cfg => { buildChart(cfg); app.emit('dirty'); wm.wins.charts?.draw(); };

function exportPNG(cfg, ds) {
  const cv = document.createElement('canvas'); cv.width = 1400; cv.height = 900; const c = cv.getContext('2d');
  c.fillStyle = '#0b1716'; c.fillRect(0, 0, cv.width, cv.height); c.fillStyle = '#e9f4f1'; c.font = '700 36px Inter, sans-serif'; c.fillText(`${CHART_TYPES[cfg.type]} · ${ds.name}`, 40, 60);
  draw2D(c, 30, 90, 1340, 760, cfg.type === 'scatter3' ? { ...cfg, type: 'scatter' } : cfg, ds);
  c.fillStyle = '#9fbcb6'; c.font = '400 22px Inter, sans-serif'; c.fillText(chartInfo(cfg.id).join('  ·  '), 40, 880);
  cv.toBlob(b => download(safeName(ds.name + ' - ' + CHART_TYPES[cfg.type]) + '.png', b, 'image/png'));
}

wm.register('charts', { title: 'Graphiques 3D', w: 1.3, h: 1.15, render(c, p) {
  const pr = P(), g = cur(), LW = 330; let y = p.cy;
  if (!pr.charts.length) {
    p.label('Aucun graphique pour le moment.', 36, y + 34, 26, C.ink, 700);
    p.label("Ouvre la fenêtre Données, choisis ou simule un jeu de données, puis appuie sur « Histogramme 3D » ou « Nuage 3D ». Le graphique apparaît à côté de toi : vise-le et garde la gâchette (ou pince) pour le saisir, écarte les deux mains pour l'agrandir.", 36, y + 80, 22, C.mute, 400, p.W - 72);
    const lines = 5; p.btn(36, y + 90 + lines * 34, 360, 66, 'Ouvrir Données', () => wm.open('data', { front: true }), 'acc', 24); return;
  }
  p.list(30, y, LW, p.H - 30, pr.charts.map(x => { const ds = pr.datasets.find(d => d.id === x.ds); return { id: x.id, label: `${CHART_TYPES[x.type]}\n${ds ? ds.name : '(données supprimées)'}`, fn: () => { pr.selChart = x.id; confirmDel = false; selectFrame(); p.draw(); } }; }), { key: 'cl', rowH: 82, fs: 19, sel: pr.selChart });
  const X = LW + 54, W = p.W - X - 30;
  if (!g) { p.label('Choisis un graphique à gauche.', X, y + 40, 24); return; }
  const ds = pr.datasets.find(d => d.id === g.ds);
  if (!ds) { p.label('Les données de ce graphique ont été supprimées.', X, y + 40, 24); p.btn(X, y + 70, 260, 60, 'Supprimer', () => { removeChart(g.id); pr.charts = pr.charts.filter(x => x.id !== g.id); pr.selChart = null; app.emit('dirty'); p.draw(); }, 'bad'); return; }
  // type
  const types = Object.keys(CHART_TYPES); const tw = (W - 5 * 8) / 6;
  types.forEach((t, i) => p.btn(X + i * (tw + 8), y, tw, 54, CHART_TYPES[t].split(' ')[0].replace('Boîte', 'Boîte').replace('Nuage', i === 2 ? 'Nuage 3D' : 'Nuage'), () => { g.type = t; upd(g); }, g.type === t ? 'on' : null, 18));
  y += 66;
  const nc = numericCols(ds), allc = ds.cols.map((_, i) => i);
  const axis = (key, label, pool) => {
    if (!pool.length) return; p.label(label, X, y + 36, 22, C.mute);
    const i = Math.max(0, pool.indexOf(g[key]));
    p.btn(X + 120, y, 70, 52, '◀', () => { g[key] = pool[(i + pool.length - 1) % pool.length]; upd(g); }, null, 22);
    c.fillStyle = C.ink; c.font = `600 22px ${FONT}`; c.fillText(ellipsis(c, ds.cols[g[key]] ?? '?', W - 300), X + 206, y + 34);
    p.btn(X + W - 70, y, 70, 52, '▶', () => { g[key] = pool[(i + 1) % pool.length]; upd(g); }, null, 22); y += 60;
  };
  axis('x', g.type === 'bars' ? 'Catégories' : 'Axe X', g.type === 'bars' ? allc : nc);
  if (['scatter', 'scatter3', 'line', 'bars'].includes(g.type)) axis('y', g.type === 'bars' ? 'Valeurs' : 'Axe Y', g.type === 'bars' ? [...nc, g.x] : nc);
  if (g.type === 'scatter3') axis('z', 'Axe Z', nc);
  y += 4;
  const opts = [];
  if (g.type === 'hist') opts.push([`Classes : ${g.bins}`, () => {}], ['− classes', () => { g.bins = Math.max(3, g.bins - 3); upd(g); }], ['+ classes', () => { g.bins = Math.min(80, g.bins + 3); upd(g); }]);
  opts.push(['− hauteur', () => { g.height = Math.max(0.3, +(g.height - 0.15).toFixed(2)); upd(g); }], ['+ hauteur', () => { g.height = Math.min(2.5, +(g.height + 0.15).toFixed(2)); upd(g); }]);
  p.row(X, y, W, 52, opts, 8, 19); y += 62;
  const tog = [];
  if (g.type === 'hist') tog.push([g.fit ? 'Courbe normale ✓' : 'Courbe normale', () => { g.fit = !g.fit; upd(g); }, g.fit ? 'on' : null], [g.mean ? 'Moyenne ✓' : 'Moyenne', () => { g.mean = !g.mean; upd(g); }, g.mean ? 'on' : null]);
  if (g.type === 'scatter' || g.type === 'line') tog.push([g.reg ? 'Droite de régression ✓' : 'Droite de régression', () => { g.reg = !g.reg; upd(g); }, g.reg ? 'on' : null]);
  const pk = Object.keys(PALETTES); tog.push([`Couleurs : ${g.palette}`, () => { g.palette = pk[(pk.indexOf(g.palette) + 1) % pk.length]; upd(g); }]);
  p.row(X, y, W, 52, tog, 8, 19); y += 66;
  p.label('Position et taille', X, y + 24, 22, C.ink, 700); y += 36;
  p.row(X, y, W, 52, [['↺ Tourner', () => rotateChart(g.id, 0.4)], ['Tourner ↻', () => rotateChart(g.id, -0.4)], ['− Taille', () => scaleChart(g.id, 0.8)], ['+ Taille', () => scaleChart(g.id, 1.25)], ['Devant moi', () => bringChart(g.id)]], 8, 19); y += 66;
  const info = chartInfo(g.id); if (info.length) { c.fillStyle = C.ice; c.font = `600 21px ${FONT}`; info.slice(0, 6).forEach((t, k) => c.fillText(t, X + (k % 2) * (W / 2), y + 26 + Math.floor(k / 2) * 32)); y += Math.ceil(Math.min(6, info.length) / 2) * 32 + 14; }
  p.row(X, p.H - 156, W, 58, [['Voir les données', () => { pr.selDs = ds.id; wm.open('data'); app.emit('data'); }], ['Statistiques → Notes', () => appendToNote(`${CHART_TYPES[g.type]} · ${ds.name}`, info.join('\n'))], ['Exporter PNG', () => exportPNG(g, ds)]], 10, 20);
  p.row(X, p.H - 88, W, 58, [['Dupliquer', () => { const n = JSON.parse(JSON.stringify(g)); n.id = uid('g'); n.place = null; pr.charts.push(n); pr.selChart = n.id; buildChart(n); app.emit('dirty'); p.draw(); }],
    [confirmDel ? 'Confirmer ?' : 'Supprimer', () => { if (!confirmDel) { confirmDel = true; p.draw(); setTimeout(() => { confirmDel = false; p.draw(); }, 4000); return; } removeChart(g.id); pr.charts = pr.charts.filter(x => x.id !== g.id); pr.selChart = pr.charts[0]?.id || null; confirmDel = false; app.emit('dirty'); p.draw(); }, 'bad']], 10, 20);
} });
app.on('charts', () => wm.wins.charts?.draw());
export { saveTransform };
