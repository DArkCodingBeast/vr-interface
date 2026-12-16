// Jeux de données : lecture CSV/JSON, statistiques, simulations, tableaux HTML
import { uid } from './store.js';
import { evaluate } from './mathparse.js';

export const MAX_ROWS = 5000;

const toVal = s => {
  if (typeof s === 'number') return s;
  const t = String(s ?? '').trim();
  if (/^[-+]?\d+([.,]\d+)?([eE][-+]?\d+)?$/.test(t)) return parseFloat(t.replace(',', '.'));
  if (/^[-+]?\d{1,3}([   ]\d{3})+([.,]\d+)?$/.test(t)) return parseFloat(t.replace(/[   ]/g, '').replace(',', '.'));
  return t;
};

export function makeDataset(name, cols, rows, source = '') {
  return { id: uid('d'), name: String(name || 'Données').slice(0, 80), cols: cols.map((c, i) => String(c || `col${i + 1}`).slice(0, 40)), rows: rows.slice(0, MAX_ROWS), source };
}

export function parseCSV(text, name = 'Import') {
  const lines = String(text).replace(/\r/g, '').split('\n').filter(l => l.trim());
  if (!lines.length) throw new Error('fichier vide');
  const first = lines[0];
  const delim = [['\t', (first.match(/\t/g) || []).length], [';', (first.match(/;/g) || []).length], [',', (first.match(/,/g) || []).length]].sort((a, b) => b[1] - a[1])[0][0];
  const split = line => { // gère les guillemets
    const out = []; let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"') q = true; else if (c === delim) { out.push(cur); cur = ''; } else cur += c;
    }
    out.push(cur); return out;
  };
  const rows = lines.map(split);
  const header = rows[0].every(v => typeof toVal(v) === 'string') && rows.length > 1;
  const cols = header ? rows[0] : rows[0].map((_, i) => `col${i + 1}`);
  const body = (header ? rows.slice(1) : rows).map(r => cols.map((_, i) => toVal(r[i])));
  return makeDataset(name, cols, body, 'fichier');
}

export function parseJSONData(text, name = 'Import JSON') {
  let j = JSON.parse(text);
  if (!Array.isArray(j)) { const k = Object.keys(j).find(k => Array.isArray(j[k])); if (!k) throw new Error('aucun tableau trouvé dans le JSON'); j = j[k]; }
  if (!j.length) throw new Error('tableau vide');
  if (Array.isArray(j[0])) return makeDataset(name, j[0].map((_, i) => `col${i + 1}`), j.map(r => r.map(toVal)), 'fichier');
  if (typeof j[0] !== 'object') return makeDataset(name, ['valeur'], j.map(v => [toVal(v)]), 'fichier');
  const cols = [...new Set(j.slice(0, 200).flatMap(o => Object.keys(o)))].filter(k => typeof j[0][k] !== 'object' || j[0][k] === null);
  return makeDataset(name, cols, j.map(o => cols.map(c => toVal(o[c]))), 'fichier');
}

export function toCSV(ds) {
  const esc = v => { const s = String(v ?? ''); return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return [ds.cols.map(esc).join(','), ...ds.rows.map(r => r.map(esc).join(','))].join('\n');
}

export const colValues = (ds, c) => ds.rows.map(r => r[c]).filter(v => typeof v === 'number' && Number.isFinite(v));
export const numericCols = ds => ds.cols.map((_, i) => i).filter(i => { const n = ds.rows.length; if (!n) return false; return colValues(ds, i).length >= Math.max(1, n * 0.6); });

export function stats(arr) {
  const n = arr.length; if (!n) return null;
  const s = [...arr].sort((a, b) => a - b);
  const mean = s.reduce((a, b) => a + b, 0) / n;
  const v = n > 1 ? s.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1) : 0;
  const q = p => { const i = (n - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
  return { n, mean, sd: Math.sqrt(v), var: v, min: s[0], max: s[n - 1], median: q(0.5), q1: q(0.25), q3: q(0.75), sum: mean * n };
}

export function correlation(xs, ys) {
  const n = Math.min(xs.length, ys.length); if (n < 2) return NaN;
  const mx = xs.slice(0, n).reduce((a, b) => a + b, 0) / n, my = ys.slice(0, n).reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { const dx = xs[i] - mx, dy = ys[i] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; }
  return sxy / Math.sqrt(sxx * syy);
}

export function linreg(xs, ys) {
  const n = Math.min(xs.length, ys.length); const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0; for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; }
  const a = sxy / sxx; return { a, b: my - a * mx };
}

export function histogram(arr, bins, lo, hi) {
  const st = stats(arr); if (!st) return { counts: [], lo: 0, hi: 1, w: 1 };
  lo = lo ?? st.min; hi = hi ?? st.max; if (hi === lo) { hi = lo + 1; }
  const allInt = arr.every(Number.isInteger) && hi - lo <= 60;
  if (allInt) { lo -= 0.5; hi += 0.5; bins = Math.round(hi - lo); }
  const w = (hi - lo) / bins, counts = new Array(bins).fill(0);
  for (const v of arr) { let k = Math.floor((v - lo) / w); if (k === bins) k--; if (k >= 0 && k < bins) counts[k]++; }
  return { counts, lo, hi, w, discrete: allInt };
}

// Générateurs aléatoires
const randn = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const rpois = l => { if (l > 60) return Math.max(0, Math.round(l + Math.sqrt(l) * randn())); const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; };
const rbin = (n, p) => { let k = 0; for (let i = 0; i < n; i++) if (Math.random() < p) k++; return k; };

export const GENERATORS = {
  normale: { label: 'Loi normale N(μ, σ²)', params: { mu: 0, sigma: 1 }, steps: { mu: 0.5, sigma: 0.25 }, cols: ['x'], row: p => [randn() * p.sigma + p.mu] },
  exponentielle: { label: 'Loi exponentielle Exp(λ)', params: { lambda: 1 }, steps: { lambda: 0.25 }, cols: ['x'], row: p => [-Math.log(1 - Math.random()) / p.lambda] },
  uniforme: { label: 'Loi uniforme U(a, b)', params: { a: 0, b: 1 }, steps: { a: 0.5, b: 0.5 }, cols: ['x'], row: p => [p.a + Math.random() * (p.b - p.a)] },
  binomiale: { label: 'Loi binomiale B(n, p)', params: { n: 10, p: 0.5 }, steps: { n: 1, p: 0.05 }, cols: ['k'], row: p => [rbin(Math.round(p.n), Math.min(1, Math.max(0, p.p)))] },
  poisson: { label: 'Loi de Poisson P(λ)', params: { lambda: 3 }, steps: { lambda: 0.5 }, cols: ['k'], row: p => [rpois(p.lambda)] },
  des: { label: 'Somme de dés', params: { des: 2 }, steps: { des: 1 }, cols: ['somme'], row: p => { let s = 0; for (let i = 0; i < Math.max(1, Math.round(p.des)); i++) s += 1 + Math.floor(Math.random() * 6); return [s]; } },
  tcl: { label: 'Moyennes (TCL) de n uniformes', params: { n: 5 }, steps: { n: 1 }, cols: ['moyenne'], row: p => { const n = Math.max(1, Math.round(p.n)); let s = 0; for (let i = 0; i < n; i++) s += Math.random(); return [s / n]; } },
  maxunif: { label: 'Max de n uniformes', params: { n: 5 }, steps: { n: 1 }, cols: ['max'], row: p => { let m = 0; for (let i = 0; i < Math.max(1, Math.round(p.n)); i++) m = Math.max(m, Math.random()); return [m]; } },
  correle: { label: 'Couple gaussien corrélé (ρ)', params: { rho: 0.6 }, steps: { rho: 0.1 }, cols: ['x', 'y'], row: p => { const r = Math.max(-0.99, Math.min(0.99, p.rho)); const x = randn(), y = r * x + Math.sqrt(1 - r * r) * randn(); return [x, y]; } },
  nuage3d: { label: 'Nuage 3D gaussien', params: { rho: 0.5 }, steps: { rho: 0.1 }, cols: ['x', 'y', 'z'], row: p => { const r = Math.max(-0.99, Math.min(0.99, p.rho)); const x = randn(), y = r * x + Math.sqrt(1 - r * r) * randn(), z = 0.5 * x - 0.3 * y + 0.6 * randn(); return [x, y, z]; } },
  marche: { label: 'Marche aléatoire', params: { p: 0.5 }, steps: { p: 0.05 }, cols: ['t', 'position'], seq: true, row: (p, i, prev) => [i, (prev ? prev[1] : 0) + (Math.random() < p.p ? 1 : -1)] },
};

export function generate(kind, params, n) {
  const g = GENERATORS[kind]; const p = { ...g.params, ...params }; const rows = []; let prev = null;
  n = Math.max(1, Math.min(MAX_ROWS, Math.round(n)));
  for (let i = 0; i < n; i++) { prev = g.row(p, i, prev); rows.push(prev.map(v => Math.round(v * 1e6) / 1e6)); }
  const desc = Object.entries(p).map(([k, v]) => `${k}=${+(+v).toFixed(3)}`).join(', ');
  const ds = makeDataset(`${g.label.split(' (')[0].split(' ').slice(0, 3).join(' ')} (${desc}, n=${n})`, g.cols, rows, 'simulation');
  ds.gen = { kind, params: p, n }; return ds;
}

export function regenerate(ds) { if (!ds.gen) return ds; const fresh = generate(ds.gen.kind, ds.gen.params, ds.gen.n); ds.rows = fresh.rows; ds.name = fresh.name; ds.gen = fresh.gen; return ds; }

// Ajoute une colonne calculée (expression sur les autres colonnes)
export function addFormulaColumn(ds, name, expr) {
  const safe = ds.cols.map(c => c.replace(/[^A-Za-z0-9_À-ÿ]/g, '_'));
  let bad = 0; const vals = ds.rows.map(r => {
    const vars = {}; safe.forEach((c, i) => vars[c] = r[i]); vars.i = 0;
    try { const v = evaluate(expr, vars); return Number.isFinite(v) ? Math.round(v * 1e9) / 1e9 : (bad++, ''); } catch (e) { bad++; if (bad > ds.rows.length / 2) throw e; return ''; }
  });
  ds.cols.push(String(name || expr).slice(0, 40)); ds.rows.forEach((r, i) => r.push(vals[i]));
  return bad;
}

// Tableaux d'une page HTML (Wikipédia et autres)
export function tablesFromHTML(html, pageTitle = '') {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const out = [];
  doc.querySelectorAll('table').forEach((t, k) => {
    if (t.closest('.infobox, .navbox, .metadata, .ambox') || t.classList.contains('infobox')) return;
    const trs = [...t.querySelectorAll('tr')]; if (trs.length < 3) return;
    const clean = el => el.textContent.replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
    const grid = trs.map(tr => [...tr.children].filter(c => /^T[DH]$/.test(c.tagName)).map(clean)).filter(r => r.length);
    const width = Math.max(...grid.map(r => r.length)); if (width < 2 || width > 30) return;
    const head = grid[0].length === width ? grid[0] : grid[0].concat(Array(width - grid[0].length).fill(''));
    const body = grid.slice(1).filter(r => r.length === width).map(r => r.map(toVal));
    if (body.length < 2) return;
    const cap = t.querySelector('caption'); const name = (cap ? clean(cap) : '') || `${pageTitle} – tableau ${out.length + 1}`;
    out.push(makeDataset(name, head, body, 'web'));
  });
  return out;
}
