// Calcul d'expressions sans eval : + - * / ^ %, !, fonctions, variables.
// Séparateur d'arguments : « ; » (ou « , » suivi d'un espace). La virgule seule entre deux chiffres est décimale.

const erf = x => { // Abramowitz-Stegun 7.1.26
  const s = Math.sign(x); x = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * x);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return s * y;
};
export const normCdf = x => 0.5 * (1 + erf(x / Math.SQRT2));
const fact = n => { if (n < 0 || !Number.isInteger(n)) return gamma(n + 1); let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };
function gamma(z) { // Lanczos
  if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
  z -= 1; const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  let x = c[0]; for (let i = 1; i < g + 2; i++) x += c[i] / (z + i);
  const t = z + g + 0.5; return Math.sqrt(2 * Math.PI) * Math.pow(t, z + 0.5) * Math.exp(-t) * x;
}
const binom = (n, k) => { if (k < 0 || k > n) return 0; k = Math.min(k, n - k); let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r * 1e6) / 1e6; };

export const FUNCS = {
  sqrt: Math.sqrt, '√': Math.sqrt, ln: Math.log, log: Math.log10, log10: Math.log10, log2: Math.log2, exp: Math.exp,
  sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
  abs: Math.abs, floor: Math.floor, ceil: Math.ceil, round: Math.round, sign: Math.sign,
  min: Math.min, max: Math.max, fact, gamma, C: binom, binom,
  phi: normCdf, Φ: normCdf, npdf: x => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI),
  binompmf: (n, p, k) => binom(n, k) * p ** k * (1 - p) ** (n - k),
  poisson: (l, k) => Math.exp(-l) * l ** k / fact(k),
  expcdf: (l, x) => x < 0 ? 0 : 1 - Math.exp(-l * x),
};
export const CONSTS = { pi: Math.PI, π: Math.PI, e: Math.E };

function tokenize(src) {
  const s = String(src).replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/²/g, '^2').replace(/³/g, '^3');
  const out = []; let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9.]/.test(c)) {
      let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++;
      if (s[j] === ',' && /[0-9]/.test(s[j + 1] || '')) { j++; while (j < s.length && /[0-9]/.test(s[j])) j++; }
      if (/[eE]/.test(s[j] || '') && /[-+0-9]/.test(s[j + 1] || '')) { j += 2; while (j < s.length && /[0-9]/.test(s[j])) j++; }
      out.push({ t: 'num', v: parseFloat(s.slice(i, j).replace(',', '.')) }); i = j; continue;
    }
    if (/[A-Za-z_À-ÿπΦ√]/.test(c)) {
      let j = i + 1; if (c !== '√') while (j < s.length && /[A-Za-z_0-9À-ÿ]/.test(s[j])) j++;
      out.push({ t: 'id', v: s.slice(i, j) }); i = j; continue;
    }
    if ('+-*/^%(),;!'.includes(c)) { out.push({ t: c === ';' ? ',' : c }); i++; continue; }
    throw new Error(`caractère inattendu « ${c} »`);
  }
  return out;
}

export function evaluate(src, vars = {}) {
  const tk = tokenize(src); let p = 0;
  const peek = () => tk[p], eat = t => { if (tk[p] && tk[p].t === t) { p++; return true; } return false; };
  const need = t => { if (!eat(t)) throw new Error(`« ${t} » attendu`); };
  function expr() { let v = term(); for (;;) { if (eat('+')) v += term(); else if (eat('-')) v -= term(); else return v; } }
  function term() { let v = unary(); for (;;) { if (eat('*')) v *= unary(); else if (eat('/')) v /= unary(); else if (eat('%')) v %= unary(); else return v; } }
  function unary() { if (eat('-')) return -unary(); if (eat('+')) return unary(); return power(); }
  function power() { const b = postfix(); if (eat('^')) return Math.pow(b, unary()); return b; }
  function postfix() { let v = atom(); while (eat('!')) v = fact(v); return v; }
  function atom() {
    const t = peek(); if (!t) throw new Error('expression incomplète');
    if (t.t === 'num') { p++; return t.v; }
    if (eat('(')) { const v = expr(); need(')'); return v; }
    if (t.t === 'id') {
      p++; const name = t.v;
      if (peek() && peek().t === '(') {
        const f = FUNCS[name]; if (!f) throw new Error(`fonction inconnue « ${name} »`);
        p++; const args = []; if (!eat(')')) { do { args.push(expr()); } while (eat(',')); need(')'); }
        return f(...args);
      }
      if (name === '√') return Math.sqrt(atom());
      if (name in vars) { const v = vars[name]; return typeof v === 'number' ? v : parseFloat(v); }
      if (name in CONSTS) return CONSTS[name];
      throw new Error(`nom inconnu « ${name} »`);
    }
    throw new Error('expression mal formée');
  }
  const v = expr(); if (p < tk.length) throw new Error('fin inattendue');
  return v;
}

export function fmt(x, d = 6) {
  if (typeof x !== 'number') return String(x);
  if (!Number.isFinite(x)) return Number.isNaN(x) ? 'indéfini' : (x > 0 ? '∞' : '−∞');
  if (x !== 0 && (Math.abs(x) >= 1e9 || Math.abs(x) < 1e-5)) return x.toExponential(3).replace('.', ',');
  return String(+x.toFixed(d)).replace('.', ',');
}
