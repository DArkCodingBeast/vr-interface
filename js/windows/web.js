// Lecteur web dans le casque : Wikipédia, articles scientifiques (OpenAlex), pages web, recherche Claude
import { app } from '../core/app.js';
import { uid } from '../core/store.js';
import { tex } from '../core/text.js';
import { claude, claudeError } from '../core/claude.js';
import { tablesFromHTML } from '../core/data.js';
import { cs, generateCourse } from '../content/courses.js';
import { C, FONT, HFONT, TS, rich, ellipsis } from '../ui/win.js';
import { appendToNote } from './notes.js';

const { wm } = app;
const SRC = { wfr: 'Wikipédia', wen: 'Wikipedia EN', oa: 'Articles scientifiques', url: 'Adresse web', claude: 'Recherche Claude' };
const S = { src: 'wfr', query: '', results: [], view: 'search', page: null, hist: [], fwd: [], loading: false, err: '', scroll: 0, making: false };
export const webState = S;
export const webContext = () => S.page ? { title: S.page.title, text: S.page.text } : null;

const lang = () => S.src === 'wen' ? 'en' : 'fr';
async function getJSON(url) { const r = await fetch(url); if (!r.ok) throw new Error('réponse ' + r.status); return r.json(); }
const strip = h => { const d = new DOMParser().parseFromString(h, 'text/html'); return d.body.textContent || ''; };

function redraw() { wm.wins.web?.draw(); }
function setLoading(on, err = '') { S.loading = on; S.err = err; redraw(); }

export async function search(q, src = S.src) {
  q = String(q || '').trim(); if (!q) return; S.query = q; S.src = src; S.view = 'search'; S.results = []; S.scroll = 0;
  if (src === 'url') return openURL(q);
  if (src === 'claude') return claudeSearch(q);
  setLoading(true);
  try {
    if (src === 'oa') {
      const j = await getJSON(`https://api.openalex.org/works?search=${encodeURIComponent(q)}&per-page=25&select=id,title,publication_year,authorships,abstract_inverted_index,doi,primary_location,open_access,cited_by_count`);
      S.results = (j.results || []).map(w => ({ kind: 'paper', title: w.title || '(sans titre)', sub: `${w.publication_year || ''} · ${(w.authorships || []).slice(0, 3).map(a => a.author?.display_name).filter(Boolean).join(', ')}${w.authorships?.length > 3 ? ' et al.' : ''} · cité ${w.cited_by_count || 0} fois`, data: w }));
    } else {
      const j = await getJSON(`https://${lang()}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=25&format=json&origin=*`);
      S.results = (j.query?.search || []).map(r => ({ kind: 'wiki', title: r.title, sub: strip(r.snippet).slice(0, 140) + '…' }));
    }
    setLoading(false, S.results.length ? '' : 'Aucun résultat.');
  } catch (e) { setLoading(false, 'Recherche impossible : ' + (e.message || e) + '. Vérifie la connexion Internet du casque.'); }
}

function pushHist() { if (S.page) { S.hist.push({ page: S.page, scroll: S.scroll }); if (S.hist.length > 30) S.hist.shift(); } S.fwd = []; }

function htmlToBlocks(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('.mwe-math-element').forEach(m => { const a = m.querySelector('annotation')?.textContent || m.querySelector('img')?.getAttribute('alt') || ''; m.replaceWith(doc.createTextNode(' ' + tex(a.replace(/^\{\\displaystyle\s*/, '').replace(/\}$/, '')) + ' ')); });
  doc.querySelectorAll('style, script, sup.reference, .mw-editsection, .navbox, .metadata, .ambox, .noprint, .mw-empty-elt, .reference, .infobox, table, .bandeau-container, .homonymie').forEach(e => e.remove());
  const root = doc.querySelector('.mw-parser-output') || doc.body; const out = [];
  const walk = el => {
    for (const ch of el.children) {
      const t = ch.tagName;
      if (/^H[1-4]$/.test(t)) { const h = ch.textContent.trim(); if (/^(Notes et références|Références|Voir aussi|Liens externes|Bibliographie|References|See also|External links|Notes|Further reading)$/i.test(h)) return 'stop'; out.push({ type: 'h', t: h }); }
      else if (t === 'DIV' && ch.classList.contains('mw-heading')) { if (walk(ch) === 'stop') return 'stop'; }
      else if (t === 'P') { const s = ch.textContent.replace(/\s+/g, ' ').trim(); if (s) out.push({ type: 'p', t: s }); }
      else if (t === 'UL' || t === 'OL') ch.querySelectorAll(':scope > li').forEach(li => { const s = li.textContent.replace(/\s+/g, ' ').trim(); if (s) out.push({ type: 'li', t: s }); });
      else if (t === 'DL') ch.querySelectorAll('dt, dd').forEach(d => { const s = d.textContent.replace(/\s+/g, ' ').trim(); if (s) out.push({ type: d.tagName === 'DT' ? 'b' : 'p', t: s }); });
      else if (t === 'BLOCKQUOTE') out.push({ type: 'q', t: ch.textContent.replace(/\s+/g, ' ').trim() });
      else if (t === 'FIGURE' || ch.classList?.contains('thumb')) { const cap = ch.querySelector('figcaption, .thumbcaption')?.textContent.trim(); if (cap) out.push({ type: 'fig', t: '[Image] ' + cap }); }
      else if (t === 'SECTION' || t === 'DIV') { if (walk(ch) === 'stop') return 'stop'; }
    }
  };
  walk(root); return out;
}

export async function openWiki(title, l = lang()) {
  setLoading(true);
  try {
    const j = await getJSON(`https://${l}.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(title)}&prop=text|links|displaytitle&redirects=1&format=json&formatversion=2&origin=*`);
    if (j.error) throw new Error(j.error.info);
    const html = j.parse.text; const blocks = htmlToBlocks(html);
    const page = { kind: 'wiki', lang: l, title: j.parse.title, url: `https://${l}.wikipedia.org/wiki/${encodeURIComponent(j.parse.title.replace(/ /g, '_'))}`, blocks,
      links: (j.parse.links || []).filter(x => x.ns === 0 && x.exists !== false).map(x => x.title).slice(0, 400), tables: tablesFromHTML(html, j.parse.title), thumb: null };
    page.text = blocks.map(b => b.t).join('\n');
    pushHist(); S.page = page; S.view = 'page'; S.scroll = 0; setLoading(false);
    getJSON(`https://${l}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(page.title)}`).then(s => { if (s.thumbnail?.source) loadImg(page, s.thumbnail.source); }).catch(() => {});
  } catch (e) { setLoading(false, 'Ouverture impossible : ' + (e.message || e)); }
}
function loadImg(page, src) { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { page.thumb = im; redraw(); }; im.src = src; }

function openPaper(w) {
  const inv = w.abstract_inverted_index; let abs = '';
  if (inv) { const arr = []; for (const [word, pos] of Object.entries(inv)) for (const p of pos) arr[p] = word; abs = arr.join(' '); }
  const url = w.open_access?.oa_url || w.primary_location?.landing_page_url || (w.doi ? w.doi : '');
  const blocks = [{ type: 'b', t: `${w.publication_year || ''} · ${(w.authorships || []).map(a => a.author?.display_name).filter(Boolean).slice(0, 12).join(', ')}` },
    { type: 'p', t: w.primary_location?.source?.display_name ? 'Publié dans : ' + w.primary_location.source.display_name : '' },
    { type: 'p', t: `Cité ${w.cited_by_count || 0} fois · ${w.open_access?.is_oa ? 'accès libre' : 'accès restreint'}` },
    { type: 'h', t: 'Résumé' }, { type: 'p', t: abs || "Pas de résumé disponible pour cet article. Utilise « Ouvrir hors VR » pour le lire sur le site de l'éditeur." },
    { type: 'p', t: url ? 'Lien : ' + url : '' }].filter(b => b.t);
  pushHist(); S.page = { kind: 'paper', title: w.title, url, blocks, links: [], tables: [], text: (w.title + '\n' + abs) }; S.view = 'page'; S.scroll = 0; redraw();
}

async function openURL(u) {
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  const wk = u.match(/^https?:\/\/(\w+)\.(?:m\.)?wikipedia\.org\/wiki\/([^#?]+)/); if (wk) return openWiki(decodeURIComponent(wk[2]).replace(/_/g, ' '), wk[1]);
  setLoading(true);
  try {
    const r = await fetch(u); if (!r.ok) throw new Error('réponse ' + r.status);
    const type = r.headers.get('content-type') || ''; const body = await r.text();
    let blocks, tables = [], title = u;
    if (/html/.test(type) || /^\s*</.test(body)) {
      const doc = new DOMParser().parseFromString(body, 'text/html'); title = doc.title || u; tables = tablesFromHTML(body, title);
      const main = doc.querySelector('article, main, [role=main]') || doc.body; main.querySelectorAll('nav, header, footer, aside, script, style, form').forEach(e => e.remove());
      blocks = [...main.querySelectorAll('h1, h2, h3, p, li, blockquote, pre')].map(e => ({ type: /^H/.test(e.tagName) ? 'h' : e.tagName === 'LI' ? 'li' : 'p', t: e.textContent.replace(/\s+/g, ' ').trim() })).filter(b => b.t.length > 1);
    } else blocks = body.split(/\n{2,}/).map(t => ({ type: 'p', t: t.trim() })).filter(b => b.t);
    pushHist(); S.page = { kind: 'url', title, url: u, blocks, links: [], tables, text: blocks.map(b => b.t).join('\n') }; S.view = 'page'; S.scroll = 0; setLoading(false);
  } catch (e) {
    setLoading(false, `Ce site ne se laisse pas lire directement par une page web (protection des navigateurs). Utilise « Ouvrir hors VR », ou cherche-le sur Wikipédia ou avec la recherche Claude.`);
    S.page = S.page || null; S.pendingURL = u; redraw();
  }
}

async function claudeSearch(q) {
  if (!claude.available) return setLoading(false, "La recherche Claude demande Claude (claude.ai ou ta clé API).");
  setLoading(true);
  try {
    const r = await claude.ask(`Cherche sur Internet : ${q}\nRéponds en français, texte brut sans markdown : une synthèse claire de 250 à 400 mots, puis 5 points clés précédés de « • ». Formules en Unicode.`, { web: true, onText: ({ text }) => { S.err = `Claude cherche… ${text.length} caractères`; redraw(); } });
    const blocks = r.text.split(/\n+/).filter(Boolean).map(t => ({ type: t.startsWith('•') ? 'li' : 'p', t }));
    if (r.sources.length) blocks.push({ type: 'h', t: 'Sources' }, ...r.sources.slice(0, 10).map(s => ({ type: 'li', t: `${s.title} — ${s.url}` })));
    pushHist(); S.page = { kind: 'claude', title: 'Claude : ' + q, url: r.sources[0]?.url || '', blocks, links: [], sources: r.sources, tables: [], text: r.text }; S.view = 'page'; S.scroll = 0; setLoading(false);
  } catch (e) { setLoading(false, 'Recherche Claude : ' + claudeError(e)); }
}

function outside(url) {
  if (!url) return app.toast('Pas de lien pour cette page.');
  const go = () => { const w = window.open(url, '_blank'); if (!w) app.toast('Lien : ' + url, 8000); };
  const s = app.renderer.xr.getSession(); if (s) { s.end().then(go); } else go();
}
function bookmark() {
  const p = S.page; if (!p) return; const b = app.project.bookmarks;
  if (b.find(x => x.title === p.title)) { app.project.bookmarks = b.filter(x => x.title !== p.title); app.toast('Favori retiré'); }
  else { b.unshift({ id: uid('b'), title: p.title, kind: p.kind, lang: p.lang, url: p.url }); app.toast('Ajouté aux favoris du projet'); }
  app.emit('dirty'); redraw();
}
function openBookmark(b) { if (b.kind === 'wiki') openWiki(b.title, b.lang || 'fr'); else if (b.url) openURL(b.url); }
async function makeCourse() {
  if (!S.page || S.making) return; if (!claude.available) return app.toast('Créer un cours demande Claude.');
  S.making = true; redraw();
  try { const c = await generateCourse({ topic: S.page.title.replace(/^Claude : /, ''), notes: S.page.text.slice(0, 60000), onStatus: t => { S.err = t; redraw(); } }); S.err = ''; app.toast(`Cours créé : « ${c.title} »`); wm.open('plan'); }
  catch (e) { S.err = 'Création du cours : ' + claudeError(e); }
  S.making = false; redraw();
}

wm.register('web', { title: 'Lecteur web', w: 1.4, h: 1.2, onScroll(d, p) { if (S.view === 'page') { S.scroll = Math.max(0, S.scroll + d); } else { p.scroll[S.view] = Math.max(0, (p.scroll[S.view] || 0) + Math.sign(d)); } p.draw(); }, render(c, p) {
  let y = p.cy;
  // barre de navigation
  p.btn(30, y, 70, 60, '◀', () => { const h = S.hist.pop(); if (h) { S.fwd.push({ page: S.page, scroll: S.scroll }); S.page = h.page; S.scroll = h.scroll; S.view = 'page'; } else S.view = 'search'; p.draw(); }, null, 26, { disabled: !S.hist.length && S.view === 'search' });
  p.btn(108, y, 70, 60, '▶', () => { const f = S.fwd.pop(); if (f) { S.hist.push({ page: S.page, scroll: S.scroll }); S.page = f.page; S.scroll = f.scroll; S.view = 'page'; p.draw(); } }, null, 26, { disabled: !S.fwd.length });
  p.field(190, y, p.W - 190 - 360, 60, { key: 'q', get: () => S.query, set: v => { S.query = v; }, submit: () => search(S.query), placeholder: S.src === 'url' ? 'Adresse : https://…' : `Chercher dans ${SRC[S.src]}…` }, 25);
  p.btn(p.W - 350, y, 160, 60, 'Chercher', () => search(S.query), 'acc', 24);
  p.btn(p.W - 180, y, 150, 60, 'Favoris', () => { S.view = S.view === 'marks' ? (S.page ? 'page' : 'search') : 'marks'; p.draw(); }, S.view === 'marks' ? 'on' : null, 23);
  y += 72;
  const srcs = Object.keys(SRC).filter(k => k !== 'claude' || claude.available); const bw = (p.W - 60 - (srcs.length - 1) * 10) / srcs.length;
  srcs.forEach((k, i) => p.btn(30 + i * (bw + 10), y, bw, 52, SRC[k], () => { S.src = k; if (S.query && k !== 'url') search(S.query, k); else p.draw(); }, S.src === k ? 'on' : null, 21));
  y += 66;
  if (S.loading || S.err) { p.label(S.loading ? 'Chargement…' + (S.err ? ' ' + S.err : '') : S.err, 36, y + 28, 23, S.loading ? C.ice : C.warn, 600, p.W - 72); y += 44; }
  const bottom = p.H - 96;

  if (S.view === 'marks') {
    p.label('Favoris du projet', 36, y + 30, 26, C.ink, 700); y += 50;
    if (!app.project.bookmarks.length) p.label('Aucun favori. Ouvre une page puis appuie sur « ☆ Favori ».', 36, y + 30, 23);
    p.list(30, y, p.W - 60, bottom, app.project.bookmarks.map(b => ({ id: b.id, label: `${b.title}  ·  ${b.kind === 'wiki' ? 'Wikipédia' : b.kind === 'paper' ? 'article' : 'web'}`, fn: () => openBookmark(b) })), { key: 'marks', rowH: 60, fs: 22 });
  } else if (S.view === 'search') {
    if (!S.results.length && !S.loading) {
      const sec = cs.course.sections[cs.st.sec];
      p.label('Idées de recherche', 36, y + 30, 26, C.ink, 700); y += 50;
      const ideas = [sec.title, cs.course.title, ...sec.keyPoints.slice(0, 2).map(k => k.split(/[:,.]/)[0].slice(0, 50))].filter(Boolean);
      ideas.forEach((t, k) => p.btn(30, y + k * 70, p.W - 60, 60, 'Chercher « ' + t + ' »', () => search(t), null, 23, { align: 'left' }));
      y += ideas.length * 70 + 10;
      p.label("Astuce : la source « Adresse web » ouvre une page précise ; beaucoup de sites refusent d'être lus depuis une autre page, Wikipédia et OpenAlex marchent toujours.", 36, y + 30, 21, C.mute, 400, p.W - 72);
    } else p.list(30, y, p.W - 60, bottom + 70, S.results.map((r, i) => ({ id: i, label: `${r.title}\n${r.sub}`, fn: () => r.kind === 'wiki' ? openWiki(r.title) : openPaper(r.data) })), { key: 'search', rowH: 92, fs: 21 });
  } else if (S.view === 'links' && S.page) {
    p.label(`Liens de « ${S.page.title} » (${S.page.links.length})`, 36, y + 30, 24, C.ink, 700, p.W - 72); y += 50;
    const half = (p.W - 70) / 2; const per = Math.floor((bottom - y - 70) / 62) * 2; const pg = p.scroll.links || 0, pages = Math.max(1, Math.ceil(S.page.links.length / per)); p.scroll.links = Math.min(pg, pages - 1);
    S.page.links.slice(p.scroll.links * per, p.scroll.links * per + per).forEach((t, k) => p.btn(30 + (k % 2) * (half + 10), y + Math.floor(k / 2) * 62, half, 54, t, () => openWiki(t, S.page.lang), null, 21, { align: 'left' }));
    p.row(30, bottom - 60, p.W - 60, 54, [['◀', () => { p.scroll.links = Math.max(0, p.scroll.links - 1); p.draw(); }], [`${p.scroll.links + 1} / ${pages}`, () => {}], ['▶', () => { p.scroll.links = Math.min(pages - 1, p.scroll.links + 1); p.draw(); }], ['Retour au texte', () => { S.view = 'page'; p.draw(); }, 'acc']], 10, 22);
  } else if (S.view === 'tables' && S.page) {
    p.label(`Tableaux trouvés : ${S.page.tables.length}`, 36, y + 30, 24, C.ink, 700); y += 50;
    if (!S.page.tables.length) p.label('Aucun tableau de données exploitable sur cette page.', 36, y + 30, 23);
    p.list(30, y, p.W - 60, bottom - 70, S.page.tables.map(t => ({ id: t.id, label: `Importer : ${t.name}  (${t.rows.length} lignes × ${t.cols.length} colonnes)`, fn: () => { const ds = JSON.parse(JSON.stringify(t)); ds.id = uid('d'); app.project.datasets.push(ds); app.project.selDs = ds.id; app.emit('data'); app.emit('dirty'); wm.open('data'); app.toast(`Tableau importé dans Données : ${ds.name}`); } })), { key: 'tables', rowH: 64, fs: 21 });
    p.btn(30, bottom - 60, 300, 54, 'Retour au texte', () => { S.view = 'page'; p.draw(); }, 'acc', 22);
  } else if (S.page) {
    const pg = S.page; let tx = 36, tw = p.W - 100;
    c.fillStyle = C.ink; c.font = `700 ${TS(32)}px ${HFONT}`; c.fillText(ellipsis(c, pg.title, p.W - (pg.thumb ? 300 : 90)), 36, y + 34);
    let top = y + 54;
    if (pg.thumb && S.scroll === 0) { const ih = 170, iw = Math.min(240, pg.thumb.width / pg.thumb.height * ih); try { c.drawImage(pg.thumb, p.W - iw - 40, y - 4, iw, ih); } catch (e) {} tw = p.W - iw - 110; }
    const items = pg.blocks.map(b => b.type === 'h' ? { t: b.t, font: `700 ${TS(28)}px ${HFONT}`, color: C.acc, lh: TS(44) } : b.type === 'li' ? { t: '•  ' + b.t, font: `400 ${TS(25)}px ${FONT}`, color: C.ink, lh: TS(35) } : b.type === 'b' ? { t: b.t, font: `600 ${TS(25)}px ${FONT}`, color: C.ice, lh: TS(35) } : b.type === 'fig' || b.type === 'q' ? { t: b.t, font: `italic 400 ${TS(23)}px ${FONT}`, color: C.mute, lh: TS(32) } : { t: b.t, font: `400 ${TS(25)}px ${FONT}`, color: C.ink, lh: TS(36) });
    const lines = rich(c, items, tw); p.scroll.page = S.scroll;
    p.scrollText(lines, tx, top, bottom - 74, 'page'); S.scroll = p.scroll.page;
    const vis = []; let hh = 0; for (let i = S.scroll; i < lines.length && hh < bottom - 74 - top; i++) { vis.push(lines[i].t); hh += lines[i].lh; } p._visible = vis.join(' ');
    const marked = app.project.bookmarks.find(b => b.title === pg.title);
    p.row(30, bottom - 64, p.W - 60, 58, [['▲', () => p.scrollBy(-6)], ['▼', () => p.scrollBy(6)], [`Liens (${pg.links.length})`, () => { S.view = 'links'; p.scroll.links = 0; p.draw(); }, null, { disabled: !pg.links.length }], [`Tableaux (${pg.tables.length})`, () => { S.view = 'tables'; p.draw(); }, null, { disabled: !pg.tables.length }], [marked ? '★ Favori' : '☆ Favori', bookmark, marked ? 'on' : null]], 10, 21);
  }
  if (S.page && S.view === 'page') p.row(30, p.H - 90, p.W - 60, 64, [['Extrait → Notes', () => appendToNote(S.page.title, (p._visible || '').slice(0, 3000) + (S.page.url ? '\nSource : ' + S.page.url : ''))], ['Résumé → Notes', () => appendToNote(S.page.title, S.page.text.slice(0, 1500) + '…' + (S.page.url ? '\nSource : ' + S.page.url : ''))], [S.making ? 'Création…' : 'Créer un cours', makeCourse, null, { disabled: S.making || !claude.available }], ['Demander à Claude', () => { app.emit('askAbout', 'web'); }, null, { disabled: !claude.available }], ['Ouvrir hors VR', () => outside(S.page.url)]], 10, 20);
  else if (S.pendingURL && S.view === 'search' && S.err) p.btn(30, p.H - 90, 400, 64, 'Ouvrir hors VR', () => outside(S.pendingURL), 'acc', 22);
} });
app.on('claude', redraw);
