// Fenêtre flottante dessinée sur un canvas : barre de titre, boutons, champs, défilement, poignée de taille
import * as THREE from '../../lib/three.module.js';
import { app } from '../core/app.js';

export const PX = 1000; // pixels par mètre
export const FONT = 'Inter, system-ui, sans-serif', HFONT = 'Sora, Inter, sans-serif';

export const THEMES = {
  sarcelle: { name: 'Sarcelle', bg: 'rgba(16,38,36,0.985)', bar: '#173532', ink: '#e9f4f1', mute: '#9fbcb6', acc: '#ff7a59', accHi: '#ff9a80', ice: '#cfe8e4', btn: '#24403d', hov: '#33605b', ok: '#2f9e6a', bad: '#c2410c', good: '#8ce99a', warn: '#ffb199', line: '#2c4744', field: '#0b1716' },
  nuit: { name: 'Nuit', bg: 'rgba(14,18,34,0.985)', bar: '#1a2140', ink: '#e8ecff', mute: '#9aa3c7', acc: '#7aa2ff', accHi: '#9bb9ff', ice: '#c9d6ff', btn: '#252d52', hov: '#34407a', ok: '#2f9e6a', bad: '#c2410c', good: '#8ce99a', warn: '#ffb199', line: '#2b3561', field: '#0b0f1f' },
  sable: { name: 'Sable (clair)', bg: 'rgba(246,240,228,0.97)', bar: '#e8dcc6', ink: '#2a2118', mute: '#6f6252', acc: '#c2410c', accHi: '#dd5a22', ice: '#2a2118', btn: '#e2d4bb', hov: '#d4c09e', ok: '#2f7d4f', bad: '#b3361a', good: '#1d6b3d', warn: '#a33c12', line: '#cdbb9b', field: '#fffaf0' },
  contraste: { name: 'Contraste élevé', bg: 'rgba(0,0,0,0.97)', bar: '#111', ink: '#ffffff', mute: '#d0d0d0', acc: '#ffd400', accHi: '#ffe566', ice: '#ffffff', btn: '#262626', hov: '#444', ok: '#00a651', bad: '#e0301e', good: '#7dff9a', warn: '#ffb199', line: '#666', field: '#000' },
};
export const C = { ...THEMES[app.settings.theme] || THEMES.sarcelle };
export function setTheme(k) { Object.assign(C, THEMES[k] || THEMES.sarcelle); }
export const TS = n => Math.round(n * (app.settings.textScale || 1));

export function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
export function wrap(ctx, text, maxW) {
  const out = [];
  for (const para of String(text ?? '').split('\n')) {
    const words = para.split(/\s+/).filter(Boolean); let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; }
      else line = t;
      while (ctx.measureText(line).width > maxW && line.length > 8) { // mot très long (URL)
        let k = line.length; while (k > 1 && ctx.measureText(line.slice(0, k)).width > maxW) k--; out.push(line.slice(0, k)); line = line.slice(k);
      }
    }
    out.push(line);
  }
  return out;
}
export function rich(ctx, items, maxW) {
  const out = [];
  for (const it of items) { ctx.font = it.font; const size = parseInt(it.font.match(/(\d+)px/)[1]); for (const t of wrap(ctx, it.t, maxW)) out.push({ t, font: it.font, color: it.color, lh: it.lh || Math.round(size * 1.36), tag: it.tag }); }
  return out;
}
export const ellipsis = (ctx, t, maxW) => { t = String(t ?? ''); if (ctx.measureText(t).width <= maxW) return t; while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1); return t + '…'; };

export class Win {
  constructor(id, o) {
    this.id = id; this.o = o; this.title = o.title || id; this.w = o.w || 1.1; this.h = o.h || 1;
    this.chrome = o.chrome !== false; this.closable = o.closable !== false;
    this.regions = []; this.hot = new Map(); this.dirty = true; this.scroll = {}; this.scrollMax = {};
    this.cv = document.createElement('canvas'); this.cv.width = Math.round(this.w * PX); this.cv.height = Math.round(this.h * PX);
    this.ctx = this.cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8; this.tex.generateMipmaps = true; this.tex.minFilter = THREE.LinearMipmapLinearFilter;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(this.w, this.h), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, toneMapped: false }));
    this.mesh.userData.win = this; this.mesh.renderOrder = 2;
    this.root = new THREE.Group(); this.root.add(this.mesh); this.root.visible = false; this.root.userData.win = this;
    app.world.add(this.root);
  }
  get W() { return this.cv.width; } get H() { return this.cv.height; }
  get isOpen() { return this.root.visible; }
  draw() { this.dirty = true; }
  isHot(i) { for (const v of this.hot.values()) if (v === i) return true; return false; }
  setHot(pid, i) { const prev = this.hot.get(pid); if (prev === i) return; if (i < 0) this.hot.delete(pid); else this.hot.set(pid, i); this.draw(); }

  paint() {
    const { ctx, W, H } = this; this.dirty = false; this.regions = [];
    ctx.clearRect(0, 0, W, H);
    rr(ctx, 0, 0, W, H, 32); ctx.fillStyle = C.bg; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = C.line; ctx.stroke();
    this.cy = 28;
    if (this.chrome) {
      ctx.save(); rr(ctx, 0, 0, W, 76, [32, 32, 0, 0]); ctx.fillStyle = C.bar; ctx.fill(); ctx.restore();
      this.region(0, 0, W, 76, { kind: 'move' });
      // poignée visuelle
      ctx.fillStyle = C.mute; for (let k = 0; k < 3; k++) for (let j = 0; j < 2; j++) { ctx.beginPath(); ctx.arc(30 + j * 12, 26 + k * 12, 3.2, 0, 7); ctx.fill(); }
      ctx.fillStyle = C.ink; ctx.font = `700 30px ${HFONT}`; ctx.textBaseline = 'middle';
      const bw = (this.closable ? 70 : 0) + 132;
      ctx.fillText(ellipsis(ctx, this.title, W - 80 - bw - 20), 62, 40); ctx.textBaseline = 'alphabetic';
      let x = W - 14;
      if (this.closable) { x -= 64; this.btn(x, 10, 60, 56, '✕', () => app.wm.close(this.id), 'bad', 30); }
      x -= 128; this.btn(x, 10, 122, 56, 'Devant', () => app.wm.front(this.id), null, 24);
      this.cy = 96;
    }
    try { this.o.render(ctx, this); } catch (e) { console.error(this.id, e); ctx.fillStyle = C.warn; ctx.font = `400 24px ${FONT}`; ctx.fillText('Erreur : ' + e.message, 40, H - 40); }
    if (this.chrome && this.o.resizable !== false) { // poignée de taille
      this.region(W - 64, H - 64, 64, 64, { kind: 'resize' });
      ctx.strokeStyle = C.mute; ctx.lineWidth = 4; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(W - 16 - k * 14, H - 12); ctx.lineTo(W - 12, H - 16 - k * 14); ctx.stroke(); }
    }
    this.tex.needsUpdate = true;
  }

  region(x, y, w, h, r) { this.regions.push({ x, y, w, h, ...r }); return this.regions.length - 1; }
  hit(uv) { const x = uv.x * this.W, y = (1 - uv.y) * this.H; for (let i = this.regions.length - 1; i >= 0; i--) { const b = this.regions[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return i; } return -1; }

  // Bouton. style : null | 'acc' | 'ok' | 'bad' | 'ice' | 'on' | 'ghost'
  btn(x, y, w, h, label, fn, style, fs = 26, opt = {}) {
    const c = this.ctx, dis = !!opt.disabled;
    const i = this.region(x, y, w, h, { kind: 'btn', fn: dis ? null : fn, hint: opt.hint, label });
    const hot = this.isHot(i) && !dis;
    rr(c, x, y, w, h, Math.min(16, h / 3));
    c.fillStyle = style === 'acc' ? (hot ? C.accHi : C.acc) : style === 'ok' ? C.ok : style === 'bad' ? (hot ? '#e0552a' : C.bad) : style === 'ice' || style === 'on' ? C.ice : style === 'ghost' ? 'rgba(0,0,0,0)' : (hot ? C.hov : C.btn);
    c.globalAlpha = dis ? 0.4 : 1; c.fill();
    if (style === 'ghost') { c.lineWidth = 2; c.strokeStyle = C.line; c.stroke(); }
    if (hot) { c.lineWidth = 4; c.strokeStyle = C.ice === '#2a2118' ? C.acc : C.ice; c.stroke(); }
    c.fillStyle = (style === 'acc' || style === 'ice' || style === 'on') ? (C.ice === '#2a2118' && style !== 'acc' ? '#fffaf0' : '#120a06') : style === 'ok' || style === 'bad' ? '#ffffff' : C.ink;
    c.font = `600 ${fs}px ${FONT}`; c.textBaseline = 'middle';
    const ls = wrap(c, label, w - 28).slice(0, 3);
    const al = opt.align || (ls.length === 1 && c.measureText(ls[0]).width < w - 40 && w < 360 ? 'center' : 'left');
    ls.forEach((s, k) => { const ty = y + h / 2 + (k - (ls.length - 1) / 2) * fs * 1.15; if (al === 'center') { c.textAlign = 'center'; c.fillText(s, x + w / 2, ty); c.textAlign = 'left'; } else c.fillText(s, x + 16, ty); });
    c.textBaseline = 'alphabetic'; c.globalAlpha = 1;
    return i;
  }
  // Champ de texte : f = {key, get(), set(v), submit?(), placeholder, multiline, noMic}
  field(x, y, w, h, f, fs = 26) {
    const c = this.ctx, focused = app.focus && app.focus.win === this && app.focus.key === f.key;
    const i = this.region(x, y, w, h, { kind: 'field', field: { ...f, win: this } });
    rr(c, x, y, w, h, 12); c.fillStyle = C.field; c.fill(); c.lineWidth = focused ? 4 : 2; c.strokeStyle = focused ? C.acc : (this.isHot(i) ? C.ice : C.line); c.stroke();
    // bouton micro (dictée) au bout du champ
    const vc = app.voice, mic = vc && vc.supported && h >= 44 && w >= 220 && !f.noMic;
    const listening = mic && vc.active && focused;
    if (mic) {
      const s = Math.min(52, h - 12), mx = x + w - s - 6, my = f.multiline ? y + 6 : y + (h - s) / 2;
      const mi = this.region(mx, my, s, s, { kind: 'btn', label: '🎤', hint: 'Dicter', fn: () => { if (listening) vc.stop(); else { app.input.focusField({ ...f, win: this }); vc.start(); } } });
      rr(c, mx, my, s, s, s / 2); c.fillStyle = listening ? C.acc : this.isHot(mi) ? C.line : 'rgba(255,255,255,0.06)'; c.fill();
      drawMic(c, mx + s / 2, my + s / 2, s * 0.5, listening ? '#120a06' : C.ice);
      w -= s + 10;
    }
    let v = String(f.get() ?? ''); c.font = `400 ${fs}px ${FONT}`;
    if (listening && vc.interim) v += (v && !/\s$/.test(v) ? ' ' : '') + vc.interim + '…';
    if (!v && !focused) { c.fillStyle = C.mute; c.fillText(ellipsis(c, f.placeholder || '', w - 28), x + 14, y + Math.min(h / 2 + fs * 0.35, fs + 16)); return i; }
    c.fillStyle = C.ink;
    const caret = focused && (performance.now() / 500 | 0) % 2 === 0 ? '|' : '';
    if (f.multiline) {
      const lines = wrap(c, v + caret, w - 28), lh = fs * 1.3, max = Math.max(1, Math.floor((h - 16) / lh));
      lines.slice(Math.max(0, lines.length - max)).forEach((t, k) => c.fillText(t, x + 14, y + 10 + fs + k * lh));
    } else {
      let t = v + caret; while (c.measureText(t).width > w - 28 && t.length > 1) t = t.slice(1);
      c.fillText(t, x + 14, y + h / 2 + fs * 0.35);
    }
    return i;
  }
  heading(t, sub, subColor) {
    const c = this.ctx; let y = this.cy;
    if (sub) { c.fillStyle = subColor || C.mute; c.font = `600 24px ${FONT}`; c.fillText(ellipsis(c, sub, this.W - 80), 40, y + 26); y += 36; }
    c.fillStyle = C.ink; c.font = `700 34px ${HFONT}`; const l = wrap(c, t, this.W - 80);
    l.slice(0, 2).forEach((s, i) => c.fillText(s, 40, y + 36 + i * 42)); return y + 36 + Math.min(l.length, 2) * 42 - 18;
  }
  label(t, x, y, fs = 24, color = C.mute, weight = 600, maxW) { const c = this.ctx; c.font = `${weight} ${fs}px ${FONT}`; c.fillStyle = color; c.fillText(maxW ? ellipsis(c, t, maxW) : t, x, y); }
  // Texte défilant ; renvoie la dernière position y dessinée
  scrollText(lines, x, y0, maxY, key = 'main', width) {
    const c = this.ctx; const s = this.scroll;
    let start = Math.max(0, Math.min(s[key] || 0, lines.length - 1)), y = y0, last = start;
    for (let i = start; i < lines.length; i++) { const l = lines[i]; if (y + l.lh > maxY) break; c.font = l.font; c.fillStyle = l.color; c.fillText(l.t, x, y + l.lh * 0.75); y += l.lh; last = i; }
    let h = 0, k = lines.length; while (k > 0 && h + lines[k - 1].lh <= maxY - y0) { h += lines[k - 1].lh; k--; }
    s[key] = Math.min(start, k); this.scrollMax[key] = k;
    if (start > 0 || last < lines.length - 1) {
      const H = maxY - y0, sx = (width ? x + width + 8 : this.W - 24); rr(c, sx, y0, 8, H, 4); c.fillStyle = C.btn; c.fill();
      const th = Math.max(30, H * (H / (H + k * 40))), ty = y0 + (H - th) * (k ? start / k : 0); rr(c, sx, ty, 8, th, 4); c.fillStyle = C.mute; c.fill();
    }
    return y;
  }
  scrollBy(d, key) {
    if (this.o.onScroll) return this.o.onScroll(d, this);
    key = key || this.o.scrollKey || 'main'; this.scroll[key] = Math.max(0, Math.min((this.scroll[key] || 0) + d, this.scrollMax[key] ?? 1e9)); this.draw();
  }
  // Rangée de boutons égaux
  row(x, y, w, h, items, gap = 14, fs = 24) {
    const n = items.length, bw = (w - gap * (n - 1)) / n;
    items.forEach((it, k) => { if (!it) return; const [label, fn, style, opt] = it; this.btn(x + k * (bw + gap), y, bw, h, label, fn, style, fs, opt || {}); });
    return y + h;
  }
  // Liste paginée de lignes cliquables
  list(x, y, w, maxY, items, { key = 'list', rowH = 64, fs = 24, sel } = {}) {
    const per = Math.max(1, Math.floor((maxY - y - 70) / (rowH + 8)));
    const pages = Math.max(1, Math.ceil(items.length / per)); const pg = Math.min(this.scroll[key] || 0, pages - 1); this.scroll[key] = pg;
    items.slice(pg * per, pg * per + per).forEach((it, k) => this.btn(x, y + k * (rowH + 8), w, rowH, it.label, it.fn, it.id === sel ? 'on' : it.style || null, fs, { align: 'left' }));
    if (pages > 1) {
      const by = maxY - 60; const bw = (w - 20) / 3;
      this.btn(x, by, bw, 56, '◀', () => { this.scroll[key] = Math.max(0, pg - 1); this.draw(); }, null, 26);
      this.label(`${pg + 1} / ${pages}`, x + bw + 20 + bw / 2 - 30, by + 37, 24, C.mute);
      this.btn(x + 2 * bw + 20, by, bw, 56, '▶', () => { this.scroll[key] = Math.min(pages - 1, pg + 1); this.draw(); }, null, 26);
    }
    return { per, pages };
  }
}

// Petit pictogramme de micro dessiné (pas d'emoji : rendu identique partout)
export function drawMic(c, cx, cy, s, color) {
  c.save(); c.fillStyle = color; c.strokeStyle = color; c.lineWidth = Math.max(2, s * 0.11); c.lineCap = 'round';
  const bw = s * 0.42, bh = s * 0.62; rr(c, cx - bw / 2, cy - s * 0.5, bw, bh, bw / 2); c.fill();
  c.beginPath(); c.arc(cx, cy - s * 0.12, s * 0.36, 0.1 * Math.PI, 0.9 * Math.PI); c.stroke();
  c.beginPath(); c.moveTo(cx, cy + s * 0.24); c.lineTo(cx, cy + s * 0.46); c.moveTo(cx - s * 0.2, cy + s * 0.46); c.lineTo(cx + s * 0.2, cy + s * 0.46); c.stroke();
  c.restore();
}
