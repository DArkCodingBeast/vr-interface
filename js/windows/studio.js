// Studio de cours : depuis n'importe quel lieu, réunir ses sources (fichiers, sites, liens, Wikipédia, données publiques, notes…)
// dans un panier, laisser Claude proposer un plan, puis créer un nouveau cours ou enrichir un cours existant.
import { app } from '../core/app.js';
import { store } from '../core/store.js';
import { tex } from '../core/text.js';
import { claude, claudeError } from '../core/claude.js';
import { readFile, readURL, datasetText } from '../core/files.js';
import { basket, activeItems, addItem, removeItem, toggleItem, clearBasket, sizeOf, inBasket } from '../content/basket.js';
import { cs, allCourses, generateCourse, suggestPlan, extendCourse, courseFromSources } from '../content/courses.js';
import { C, FONT, TS, rich, wrap, ellipsis } from '../ui/win.js';
import { currentNote } from './notes.js';
import { webContext } from './web.js';
import { addDataset, currentDs } from './data.js';

const { wm } = app;
const LEVELS = ['Débutant', 'Lycée', 'Université', 'Expert'];
const DEFAULT_SITES = [
  { name: 'Google Drive', url: 'https://drive.google.com/' }, { name: 'OneDrive', url: 'https://onedrive.live.com/' },
  { name: 'Dropbox', url: 'https://www.dropbox.com/home' }, { name: 'Google Docs', url: 'https://docs.google.com/' },
];
const S = {
  tab: 'sources', view: 'home', q: '', lang: 'fr', results: [], busy: false, msg: '', alsoData: true,
  gouv: null, url: '', free: '', siteName: '', siteUrl: '', confirmClear: false,
  dest: 'new', topic: '', level: 'Université', web: false, plan: null, making: false, status: '',
  sites: store.get('vrw.sites', null) || DEFAULT_SITES,
};
export const studioState = S;
const draw = () => wm.wins.studio?.draw();
const say = (m = '') => { S.msg = m; draw(); };
async function getJSON(url) { const r = await fetch(url); if (!r.ok) throw new Error('réponse ' + r.status); return r.json(); }

const SOURCES = [
  ['files', 'Mes fichiers', "PDF, texte, Markdown, CSV, photos de l'appareil"],
  ['wiki', 'Wikipédia', 'Articles en français ou en anglais'],
  ['oa', 'Articles scientifiques', 'OpenAlex : résumés et PDF en accès libre'],
  ['gouv', 'Données publiques', 'data.gouv.fr : jeux de données ouverts'],
  ['link', 'Lien de partage', 'Google Docs ou Sheets, Drive, Dropbox, GitHub, page web'],
  ['sites', 'Mes sites', 'Moodle, ENT, Drive… : y télécharger tes fichiers'],
  ['app', "Dans l'appli", 'Notes, données, page web ouverte, cours'],
  ['claude', 'Recherche Claude', 'Claude cherche sur Internet et résume'],
  ['text', 'Texte libre', 'Écris ce que tu veux apprendre en priorité'],
];

/* ---------- Ajouts au panier ---------- */
function fromSource(src) {
  if (src.ds && S.alsoData) addDataset(src.ds, false);
  return addItem(src);
}
let picker = null;
function pickFiles() {
  if (!picker) {
    picker = document.createElement('input'); picker.type = 'file'; picker.multiple = true; picker.hidden = true;
    picker.accept = '.pdf,.md,.markdown,.txt,.csv,.tsv,.json,.html,.htm,image/jpeg,image/png,image/webp,application/pdf,text/plain,text/markdown,text/csv,application/json';
    picker.onchange = async () => {
      const files = [...picker.files]; picker.value = ''; let ok = 0;
      for (const f of files) { say(`Lecture de ${f.name}…`); try { if (fromSource(await readFile(f))) ok++; } catch (e) { say(`${f.name} : ${e.message || 'lecture impossible'}`); await new Promise(r => setTimeout(r, 1500)); } }
      say(ok ? `${ok} fichier(s) ajouté(s) au panier.` : S.msg);
    };
    document.body.appendChild(picker);
  }
  picker.click();
  if (app.inXR()) say("Le sélecteur de fichiers du casque s'ouvre. S'il n'apparaît pas, quitte la VR : le Menu a le même bouton « Tes documents », et ce qui y est ajouté arrive ici.");
}

// Wikipédia en texte brut, formules converties en Unicode
function unDisplay(t) {
  let out = '', i = 0;
  while (i < t.length) {
    const k = t.indexOf('{\\displaystyle', i); if (k < 0) { out += t.slice(i); break; }
    out += t.slice(i, k); let d = 0, j = k;
    for (; j < t.length; j++) { if (t[j] === '{') d++; else if (t[j] === '}' && --d === 0) break; }
    out += tex(t.slice(k + 14, j).trim()); i = j + 1;
  }
  return out;
}
async function wikiText(title, lang) {
  const j = await getJSON(`https://${lang}.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exsectionformat=wiki&redirects=1&titles=${encodeURIComponent(title)}&format=json&formatversion=2&origin=*`);
  const pg = j.query?.pages?.[0]; if (!pg || pg.missing) throw new Error('article introuvable');
  let t = unDisplay(pg.extract || '').replace(/\n={2,}\s*(Notes et références|Références|Voir aussi|Liens externes|Bibliographie|References|See also|External links|Notes|Further reading)\s*={2,}[\s\S]*$/i, '');
  t = t.replace(/^(={2,})\s*(.+?)\s*\1$/gm, (_, e, h) => '#'.repeat(Math.min(4, e.length)) + ' ' + h);
  return { name: pg.title, kind: 'Wikipédia', text: t, url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(pg.title.replace(/ /g, '_'))}` };
}

async function search() {
  const q = S.q.trim(); if (!q || S.busy) return; S.busy = true; S.results = []; S.gouv = null; say('Recherche…');
  try {
    if (S.view === 'wiki') {
      const j = await getJSON(`https://${S.lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=30&format=json&origin=*`);
      S.results = (j.query?.search || []).map(r => ({ title: r.title, sub: new DOMParser().parseFromString(r.snippet, 'text/html').body.textContent.slice(0, 110) + '…', key: `u:https://${S.lang}.wikipedia.org/wiki/${encodeURIComponent(r.title.replace(/ /g, '_'))}`, add: async () => fromSource(await wikiText(r.title, S.lang)) }));
    } else if (S.view === 'oa') {
      const j = await getJSON(`https://api.openalex.org/works?search=${encodeURIComponent(q)}&per-page=30&select=id,title,publication_year,authorships,abstract_inverted_index,doi,primary_location,best_oa_location,cited_by_count`);
      S.results = (j.results || []).map(w => ({ title: w.title || '(sans titre)', sub: `${w.publication_year || ''} · ${(w.authorships || []).slice(0, 2).map(a => a.author?.display_name).filter(Boolean).join(', ')} · cité ${w.cited_by_count || 0} fois${w.best_oa_location?.pdf_url ? ' · PDF libre' : ''}`, key: 'u:' + w.id, add: () => addPaper(w) }));
    } else if (S.view === 'gouv') {
      const j = await getJSON(`https://www.data.gouv.fr/api/1/datasets/?q=${encodeURIComponent(q)}&page_size=30`);
      S.results = (j.data || []).map(d => ({ title: d.title, sub: `${d.organization?.name || ''} · ${(d.resources || []).length} fichier(s)`, open: () => { S.gouv = d; wm.wins.studio.scroll.res = 0; say(''); } }));
    } else if (S.view === 'claude') {
      if (!claude.available) throw new Error("demande Claude (claude.ai ou ta clé API dans le Menu)");
      const r = await claude.ask(`Cherche sur Internet des informations fiables pour apprendre : ${q}\nRédige en français une synthèse de 600 à 1200 mots, texte brut : notions clés dans l'ordre d'apprentissage, définitions, formules en Unicode, exemples, erreurs fréquentes.`, { web: true, onText: ({ text }) => say(`Claude cherche… ${text.length} caractères`) });
      const src = r.sources.filter(x => /^https?:/.test(x.url)).slice(0, 10);
      addItem({ name: 'Recherche Claude : ' + q, kind: 'recherche web', text: r.text + (src.length ? '\n\nSources :\n' + src.map(x => `- ${x.title} (${x.url})`).join('\n') : ''), key: 'c:' + q });
      S.busy = false; return say('Synthèse ajoutée au panier.');
    }
    say(S.results.length ? 'Choisis ce que tu veux mettre dans le panier.' : 'Aucun résultat.');
  } catch (e) { say('Recherche impossible : ' + (e.message || e) + '. Vérifie la connexion Internet.'); }
  S.busy = false; draw();
}
async function addPaper(w) {
  const inv = w.abstract_inverted_index; let abs = '';
  if (inv) { const arr = []; for (const [word, pos] of Object.entries(inv)) for (const p of pos) arr[p] = word; abs = arr.join(' '); }
  const meta = `${w.title}\n${w.publication_year || ''} · ${(w.authorships || []).map(a => a.author?.display_name).filter(Boolean).slice(0, 10).join(', ')}${w.primary_location?.source?.display_name ? '\nPublié dans : ' + w.primary_location.source.display_name : ''}`;
  let full = '';
  if (w.best_oa_location?.pdf_url) { say('Téléchargement du PDF libre…'); try { const r = await readURL(w.best_oa_location.pdf_url); full = r.text || ''; } catch (e) { full = ''; } }
  if (!abs && !full) throw new Error("ni résumé ni PDF lisible : ouvre l'article hors VR et télécharge-le, puis « Mes fichiers »");
  fromSource({ name: w.title || 'Article', kind: full ? 'article (PDF)' : 'article (résumé)', text: `${meta}\n\nRésumé :\n${abs || '(non disponible)'}${full ? '\n\nTexte intégral :\n' + full : ''}`, url: w.id, key: 'u:' + w.id });
  if (w.best_oa_location?.pdf_url && !full) say("Seul le résumé a pu être lu : l'éditeur bloque le PDF depuis une page web.");
}
async function run(fn, label) {
  if (S.busy) return; S.busy = true; say(label || 'Chargement…');
  try { const r = await fn(); if (S.msg === (label || 'Chargement…')) say(r === null ? '' : 'Ajouté au panier.'); }
  catch (e) { say(e.code === 'cors' ? `${e.message}. Ouvre-le hors VR, télécharge le fichier, puis « Mes fichiers ».` : 'Impossible : ' + (e.message || e)); }
  S.busy = false; draw();
}
async function importLink() {
  const u = S.url.trim(); if (!u) return;
  await run(async () => {
    const m = u.match(/^https?:\/\/(\w+)\.(?:m\.)?wikipedia\.org\/wiki\/([^#?]+)/);
    const src = m ? await wikiText(decodeURIComponent(m[2]).replace(/_/g, ' '), m[1]) : await readURL(u);
    if (fromSource({ ...src, url: src.url || u })) S.url = '';
  }, 'Téléchargement…');
}
function outside(url) {
  const go = () => { const w = window.open(url, '_blank'); if (!w) app.toast('Lien : ' + url, 8000); };
  const s = app.renderer.xr.getSession(); if (s) s.end().then(go); else go();
}
function fromApp(kind) {
  const P = app.project;
  if (kind === 'note') { const n = currentNote(); if (n) addItem({ name: 'Note : ' + n.title, kind: 'note', text: n.text, key: 'note:' + n.id }); }
  if (kind === 'notes') addItem({ name: `Toutes les notes de « ${P.name} »`, kind: 'notes', text: P.notes.map(n => `## ${n.title}\n${n.text}`).join('\n\n'), key: 'notes:' + P.id + ':' + P.notes.length });
  if (kind === 'ds') { const d = currentDs(); if (d) addItem({ name: 'Données : ' + d.name, kind: 'données', text: datasetText(d), key: 'ds:' + d.id }); }
  if (kind === 'dsall') P.datasets.forEach(d => { if (!inBasket('ds:' + d.id)) addItem({ name: 'Données : ' + d.name, kind: 'données', text: datasetText(d), key: 'ds:' + d.id }); });
  if (kind === 'web') { const w = webContext(); if (w) addItem({ name: w.title, kind: 'page web', text: w.text }); }
  if (kind === 'course') { const c = cs.course; addItem({ name: 'Cours : ' + c.title, kind: 'cours', text: c.sections.map(s => `## ${s.title}\n${s.explanation}\nÀ retenir : ${s.keyPoints.join(' ; ')}`).join('\n\n'), key: 'course:' + c.id }); }
  if (kind === 'bookmarks') run(async () => {
    let n = 0; for (const b of P.bookmarks.slice(0, 15)) { try { const src = b.kind === 'wiki' ? await wikiText(b.title, b.lang || 'fr') : await readURL(b.url); if (fromSource({ ...src, url: b.url || src.url })) n++; } catch (e) { /* site fermé : ignoré */ } }
    say(`${n} favori(s) ajouté(s) au panier.`); return null;
  }, 'Lecture des favoris…');
  draw();
}

/* ---------- Plan et création ---------- */
const pickedPlan = () => S.plan ? { ...S.plan, parts: S.plan.parts.filter(x => x.on) } : null;
async function proposePlan() {
  if (S.making) return; const items = activeItems();
  S.making = true; S.status = ''; draw();
  try {
    S.plan = await suggestPlan({ sources: items.filter(x => !x.image), images: items.filter(x => x.image).map(x => x.image), topic: S.topic.trim(), level: S.level, onStatus: t => { S.status = t; draw(); } });
    S.dest = S.plan.target; S.level = S.plan.level; S.status = S.plan.target === 'new' ? 'Plan prêt : décoche les parties inutiles, puis crée le cours.' : 'Claude conseille d’enrichir un cours existant : tu peux changer la destination à gauche.';
  } catch (e) { S.status = 'Échec : ' + claudeError(e); }
  S.making = false; draw();
}
async function create() {
  if (S.making) return; const items = activeItems(), plan = pickedPlan();
  const sources = items.filter(x => !x.image), images = items.filter(x => x.image).map(x => x.image);
  if (plan && !plan.parts.length) { S.status = 'Garde au moins une partie du plan.'; return draw(); }
  S.making = true; S.status = ''; draw();
  const onStatus = t => { S.status = t; draw(); };
  try {
    if (S.dest === 'new') {
      const c = await generateCourse({ topic: S.topic.trim() || plan?.title || '', level: S.level, sources, images, web: S.web, plan, onStatus });
      S.status = `Prêt : « ${c.title} », ${c.sections.length} parties, ${c.quiz.length} questions. Il est ouvert dans Plan et Explication.`;
    } else {
      const r = await extendCourse(S.dest, { sources, images, level: S.level, plan, onStatus });
      S.status = `« ${r.course.title} » : ${r.added} parties et ${r.questions} questions ajoutées. La première nouvelle partie est ouverte.`; S.dest = r.course.id;
    }
    S.plan = null; wm.open('plan'); wm.open('explain'); app.toast('Cours prêt');
  } catch (e) { S.status = 'Échec : ' + claudeError(e); }
  S.making = false; draw();
}
function createRaw() {
  try { const items = activeItems().filter(x => !x.image); const c = courseFromSources(items, S.topic.trim() || S.plan?.title || ''); S.status = `Cours de lecture créé : « ${c.title} », ${c.sections.length} parties. Claude pourra ajouter illustrations et questions plus tard.`; wm.open('plan'); wm.open('explain'); }
  catch (e) { S.status = 'Impossible : ' + e.message; }
  draw();
}

/* ---------- Fenêtre ---------- */
wm.register('studio', { title: 'Studio : nouveau cours', w: 1.5, h: 1.2, onScroll(d, p) { const k = S.tab === 'basket' ? 'bk' : S.gouv ? 'res' : 'list'; p.scroll[k] = Math.max(0, (p.scroll[k] || 0) + Math.sign(d)); p.draw(); }, render(c, p) {
  const W = p.W, H = p.H, n = activeItems().length, N = basket.items.length;
  p.row(30, p.cy, W - 60, 64, [
    ['1 · Trouver des sources', () => { S.tab = 'sources'; p.draw(); }, S.tab === 'sources' ? 'on' : null],
    [`2 · Panier (${n === N ? N : n + '/' + N})`, () => { S.tab = 'basket'; p.draw(); }, S.tab === 'basket' ? 'on' : null],
    ['3 · Plan et création', () => { S.tab = 'plan'; p.draw(); }, S.tab === 'plan' ? 'on' : null]], 14, 24);
  const y0 = p.cy + 84;
  if (S.tab === 'basket') return basketView(c, p, y0);
  if (S.tab === 'plan') return planView(c, p, y0);
  if (S.view === 'home') return homeView(c, p, y0);
  p.btn(30, y0, 210, 60, '◀ Sources', () => { S.view = 'home'; S.results = []; S.gouv = null; S.msg = ''; p.draw(); }, 'ghost', 23);
  const def = SOURCES.find(s => s[0] === S.view); p.label(def[1], 262, y0 + 42, 30, C.ink, 700);
  const y = y0 + 80, bottom = H - 96;
  ({ files: filesView, wiki: searchView, oa: searchView, gouv: searchView, claude: searchView, link: linkView, sites: sitesView, app: appView, text: textView })[S.view](c, p, y, bottom);
  if (S.msg) { c.font = `600 22px ${FONT}`; c.fillStyle = C.ice; wrap(c, S.msg, W - 80).slice(0, 2).forEach((t, k) => c.fillText(t, 40, H - 62 + k * 28)); }
} });

function homeView(c, p, y) {
  const W = p.W, gap = 16, tw = (W - 60 - gap * 2) / 3, th = 150;
  SOURCES.forEach(([id, t, d], i) => p.btn(30 + (i % 3) * (tw + gap), y + Math.floor(i / 3) * (th + gap), tw, th, `${t}\n${d}`, () => { S.view = id; S.results = []; S.gouv = null; S.msg = ''; S.q = ''; p.draw(); }, null, 23, { align: 'left' }));
  y += 3 * (th + gap) + 8;
  c.font = `400 ${TS(22)}px ${FONT}`; c.fillStyle = C.mute;
  wrap(c, 'Mets dans le panier tout ce qui doit servir au cours : tes documents, des articles, des données. Claude lit ensuite le panier, propose un plan, et crée un nouveau cours ou complète un cours existant.', W - 80).forEach((t, k) => c.fillText(t, 40, y + 26 + k * 30));
  const n = activeItems().length;
  p.row(30, p.H - 104, W - 60, 76, [[n ? `Panier : ${n} source(s) · voir` : 'Panier vide', () => { S.tab = 'basket'; p.draw(); }], ['Plan et création ▶', () => { S.tab = 'plan'; p.draw(); }, 'acc']], 14, 24);
}

function resultList(p, y, bottom, items, key = 'list') {
  p.list(30, y, p.W - 60, bottom, items, { key, rowH: 76, fs: 21 });
}
function searchView(c, p, y, bottom) {
  const W = p.W, ph = { wiki: 'Rechercher un article (ex. loi binomiale)', oa: 'Rechercher des articles (ex. CRISPR, apprentissage profond)', gouv: 'Rechercher des données (ex. population communes, qualité de l’air)', claude: 'Sujet à rechercher (ex. histoire de la cryptographie)' }[S.view];
  const extra = S.view === 'wiki' ? 220 : 0;
  p.field(30, y, W - 60 - 220 - extra, 64, { key: 'studioq', get: () => S.q, set: v => { S.q = v; }, submit: search, placeholder: ph }, 24);
  if (extra) p.row(W - 30 - 220 - extra + 14, y, extra - 14, 64, [['FR', () => { S.lang = 'fr'; p.draw(); }, S.lang === 'fr' ? 'on' : null], ['EN', () => { S.lang = 'en'; p.draw(); }, S.lang === 'en' ? 'on' : null]], 8, 22);
  p.btn(W - 30 - 206, y, 206, 64, S.busy ? '…' : (S.view === 'claude' ? 'Chercher (Claude)' : 'Chercher'), search, 'acc', 22, { disabled: S.busy || (S.view === 'claude' && !claude.available) });
  y += 80;
  if (S.view === 'claude') { c.font = `400 22px ${FONT}`; c.fillStyle = C.mute; wrap(c, claude.available ? 'Claude cherche sur Internet, rédige une synthèse avec ses sources et la met dans le panier. Environ 30 secondes.' : "La recherche Claude demande ta clé API (Menu hors du casque) ou l'appli ouverte depuis claude.ai.", W - 80).forEach((t, k) => c.fillText(t, 40, y + 26 + k * 30)); return; }
  if (S.view === 'gouv' && S.gouv) {
    const d = S.gouv; p.label(ellipsis(c, d.title, W - 80), 40, y + 26, 24, C.ink, 700); y += 40;
    const res = (d.resources || []).map((r, i) => ({ id: i, label: `${inBasket('u:' + r.url) ? '✓ ' : '+ '}${r.title || 'Fichier'}\n${(r.format || '?').toUpperCase()}${r.filesize ? ' · ' + Math.round(r.filesize / 1024) + ' Ko' : ''}`, fn: () => run(async () => { const src = await readURL(r.url); fromSource({ ...src, name: `${d.title} · ${r.title || src.name}`, url: r.url, key: 'u:' + r.url }); }, `Téléchargement de ${r.title || 'fichier'}…`) }));
    res.unshift({ id: 'desc', label: `${inBasket('g:' + d.id) ? '✓ ' : '+ '}Description du jeu de données\ntexte de présentation, organisme, licence`, fn: () => { addItem({ name: d.title, kind: 'description de données', text: `${d.title}\n${d.organization?.name || ''}\n${d.description || ''}\nLicence : ${d.license || '?'}\nFichiers : ${(d.resources || []).map(r => `${r.title} (${r.format})`).join(', ')}`, key: 'g:' + d.id }); draw(); } });
    resultList(p, y, bottom - 70, res, 'res');
    p.btn(30, bottom - 62, 300, 56, '◀ Résultats', () => { S.gouv = null; p.draw(); }, 'ghost', 22);
    return;
  }
  resultList(p, y, bottom, S.results.map((r, i) => ({ id: i, label: `${r.key && inBasket(r.key) ? '✓ ' : r.open ? '▸ ' : '+ '}${r.title}\n${r.sub}`, fn: () => r.open ? r.open() : run(r.add, `Ajout de « ${r.title} »…`) })));
}
function filesView(c, p, y) {
  const W = p.W;
  p.btn(30, y, W - 60, 110, 'Choisir des fichiers sur cet appareil\nPDF, texte, Markdown, CSV, JSON, page HTML, photos de pages', pickFiles, 'acc', 26, { align: 'left' }); y += 126;
  p.btn(30, y, W - 60, 60, (S.alsoData ? '✓ ' : '○ ') + 'Mettre aussi les CSV et JSON dans la fenêtre Données (graphiques)', () => { S.alsoData = !S.alsoData; p.draw(); }, S.alsoData ? 'on' : null, 22, { align: 'left' }); y += 80;
  const tips = ['Sur le Quest 3 : les fichiers téléchargés avec le navigateur du casque sont dans « Téléchargements ». Télécharge-les depuis tes sites (voir « Mes sites »), puis reviens ici.',
    "Si le sélecteur ne s'ouvre pas pendant la VR : quitte la VR, ajoute-les dans le Menu (« Tes documents ») ; ils arrivent dans ce panier.",
    'Un PDF scanné n’a pas de texte : envoie plutôt des photos des pages, Claude sait les lire.'];
  c.font = `400 ${TS(22)}px ${FONT}`; c.fillStyle = C.mute; let k = 0;
  for (const t of tips) { for (const l of wrap(c, '•  ' + t, W - 80)) c.fillText(l, 40, y + 26 + 30 * k++); k += 0.4; }
  y += 30 * k + 30;
  const last = basket.items.filter(x => /PDF|texte|données|photo|Harness|page web/.test(x.kind)).slice(-4).reverse();
  if (last.length) { p.label('Derniers ajouts', 40, y + 4, 22, C.ink, 700); last.forEach((it, i) => p.label(`${it.name} · ${it.kind} · ${sizeOf(it)}`, 40, y + 38 + i * 30, 21, C.ice, 400, W - 80)); }
}
function linkView(c, p, y) {
  const W = p.W;
  p.field(30, y, W - 60 - 220, 64, { key: 'studiourl', get: () => S.url, set: v => { S.url = v; }, submit: importLink, placeholder: 'Colle ou tape un lien de partage (https://…)' }, 23);
  p.btn(W - 30 - 206, y, 206, 64, S.busy ? '…' : 'Importer', importLink, 'acc', 23, { disabled: S.busy }); y += 90;
  const lines = [['Google Sheets', 'partage « Tous les utilisateurs disposant du lien » : la feuille arrive comme tableau de données'],
    ['Google Docs et Slides', 'partagés par lien : le texte est importé'],
    ['Dropbox', 'lien de partage d’un fichier PDF, texte ou CSV'], ['GitHub', 'lien vers un fichier (.md, .csv, .txt…)'],
    ['Page web ou PDF en ligne', 'si le site autorise la lecture ; sinon télécharge le fichier hors VR et passe par « Mes fichiers »'],
    ['Google Drive, OneDrive', 'souvent bloqués à la lecture directe : télécharge le fichier dans le casque, puis « Mes fichiers »']];
  for (const [a, b] of lines) { p.label(a, 40, y + 26, 23, C.ink, 700); c.font = `400 ${TS(21)}px ${FONT}`; c.fillStyle = C.mute; const ls = wrap(c, b, W - 80); ls.forEach((t, k) => c.fillText(t, 40, y + 56 + k * 28)); y += 44 + ls.length * 28; }
  c.font = `400 21px ${FONT}`; c.fillStyle = C.mute; c.fillText('Astuce : « Coller » sur le clavier virtuel colle un lien copié.', 40, y + 30);
}
function sitesView(c, p, y, bottom) {
  const W = p.W;
  c.font = `400 ${TS(22)}px ${FONT}`; c.fillStyle = C.mute;
  const intro = wrap(c, "Tes sites (cours en ligne, ENT, Drive…) : un appui ouvre le site dans le navigateur du casque, hors VR. Télécharge tes fichiers, reviens dans l'espace, puis « Importer un fichier téléchargé ».", W - 80);
  intro.forEach((t, k) => c.fillText(t, 40, y + 22 + k * 30)); y += intro.length * 30 + 16;
  const listBottom = bottom - 230;
  const per = Math.max(1, Math.floor((listBottom - y) / 70)), pg = Math.min(p.scroll.list || 0, Math.max(0, Math.ceil(S.sites.length / per) - 1)); p.scroll.list = pg;
  S.sites.slice(pg * per, pg * per + per).forEach((s, i) => {
    const yy = y + i * 70; p.btn(30, yy, W - 60 - 130, 62, `${s.name}  ·  ${s.url.replace(/^https?:\/\//, '').slice(0, 60)}`, () => outside(s.url), null, 22, { align: 'left' });
    p.btn(W - 30 - 116, yy, 116, 62, '✕', () => { S.sites = S.sites.filter(x => x !== s); store.set('vrw.sites', S.sites); p.draw(); }, 'ghost', 24);
  });
  if (S.sites.length > per) p.row(30, listBottom - 4, 300, 50, [['◀', () => { p.scroll.list = Math.max(0, pg - 1); p.draw(); }], ['▶', () => { p.scroll.list = pg + 1; p.draw(); }]], 10, 22);
  let yb = bottom - 210;
  p.field(30, yb, 360, 60, { key: 'sitename', get: () => S.siteName, set: v => { S.siteName = v; }, placeholder: 'Nom (ex. Moodle)' }, 22);
  p.field(404, yb, W - 404 - 30 - 220, 60, { key: 'siteurl', get: () => S.siteUrl, set: v => { S.siteUrl = v; }, placeholder: 'Adresse (ex. moodle.mon-universite.fr)' }, 22);
  p.btn(W - 30 - 206, yb, 206, 60, 'Ajouter le site', () => { const u = S.siteUrl.trim(); if (!u) return; S.sites.push({ name: S.siteName.trim() || u.replace(/^https?:\/\//, '').split('/')[0], url: /^https?:\/\//.test(u) ? u : 'https://' + u }); S.siteName = S.siteUrl = ''; store.set('vrw.sites', S.sites); p.draw(); }, null, 21);
  yb += 76; p.btn(30, yb, W - 60, 76, 'Importer un fichier téléchargé', pickFiles, 'acc', 25);
}
function appView(c, p, y) {
  const P = app.project, n = currentNote(), d = currentDs(), w = webContext(), W = p.W, half = (W - 60 - 14) / 2;
  const items = [
    [`Note ouverte${n ? ` « ${n.title.slice(0, 30)} »` : ''}`, () => fromApp('note'), !n, n && inBasket('note:' + n.id)],
    [`Toutes les notes du projet (${P.notes.length})`, () => fromApp('notes'), !P.notes.length],
    [`Jeu de données choisi${d ? ` « ${d.name.slice(0, 26)} »` : ''}`, () => fromApp('ds'), !d, d && inBasket('ds:' + d.id)],
    [`Tous les jeux de données (${P.datasets.length})`, () => fromApp('dsall'), !P.datasets.length],
    [`Page du lecteur web${w ? ` « ${w.title.slice(0, 28)} »` : ''}`, () => fromApp('web'), !w],
    [`Favoris web du projet (${P.bookmarks.length})`, () => fromApp('bookmarks'), !P.bookmarks.length || S.busy],
    [`Cours ouvert « ${cs.course.title.slice(0, 30)} » (pour le fusionner)`, () => fromApp('course'), false, inBasket('course:' + cs.course.id)],
  ];
  items.forEach(([l, fn, dis, done], i) => p.btn(30 + (i % 2) * (half + 14), y + Math.floor(i / 2) * 104, half, 92, (done ? '✓ ' : '+ ') + l, fn, done ? 'on' : null, 22, { disabled: !!dis, align: 'left' }));
}
function textView(c, p, y, bottom) {
  const W = p.W;
  p.field(30, y, W - 60, bottom - y - 100, { key: 'studiofree', multiline: true, get: () => S.free, set: v => { S.free = v; }, placeholder: "Ce que tu veux apprendre, ce que dit ton professeur, tes difficultés… (clavier virtuel ou dictée)" }, 25);
  p.btn(30, bottom - 84, W - 60, 76, 'Ajouter au panier', () => { const t = S.free.trim(); if (!t) return; addItem({ name: 'Texte : ' + t.split(/\s+/).slice(0, 6).join(' '), kind: 'texte libre', text: t, key: 't:' + Date.now() }); S.free = ''; p.draw(); }, 'acc', 25);
}

function basketView(c, p, y) {
  const W = p.W, H = p.H, items = basket.items, bottom = H - 110;
  if (!items.length) {
    c.font = `400 ${TS(26)}px ${FONT}`; c.fillStyle = C.mute; wrap(c, 'Le panier est vide. Va dans « Trouver des sources » pour y mettre tes documents, des articles, des données ou des notes.', W - 80).forEach((t, k) => c.fillText(t, 40, y + 40 + k * 36));
  } else {
    p.label('Appuie sur une source pour l’inclure ou l’exclure du prochain cours.', 40, y + 24, 22); y += 40;
    const per = Math.max(1, Math.floor((bottom - 70 - y) / 90)), pages = Math.ceil(items.length / per), pg = Math.min(p.scroll.bk || 0, pages - 1); p.scroll.bk = pg;
    items.slice(pg * per, pg * per + per).forEach((it, i) => {
      const yy = y + i * 90; p.btn(30, yy, W - 60 - 130, 80, `${it.on ? '✓' : '○'}  ${it.name}\n${it.kind} · ${sizeOf(it)}${it.ds ? ` · ${it.ds.rows.length} lignes` : ''}`, () => { toggleItem(it.id); p.draw(); }, it.on ? 'on' : null, 22, { align: 'left' });
      p.btn(W - 30 - 116, yy, 116, 80, '✕', () => { removeItem(it.id); p.draw(); }, 'ghost', 26);
    });
    if (pages > 1) { p.row(30, bottom - 62, 420, 54, [['◀', () => { p.scroll.bk = Math.max(0, pg - 1); p.draw(); }], [`${pg + 1}/${pages}`, () => {}], ['▶', () => { p.scroll.bk = Math.min(pages - 1, pg + 1); p.draw(); }]], 10, 22); }
  }
  p.row(30, H - 100, W - 60, 76, [['+ Ajouter des sources', () => { S.tab = 'sources'; p.draw(); }], [S.confirmClear ? 'Confirmer : tout retirer ?' : 'Vider le panier', () => { if (!S.confirmClear) { S.confirmClear = true; p.draw(); return; } clearBasket(); S.confirmClear = false; p.draw(); }, 'bad', { disabled: !items.length }], ['Plan et création ▶', () => { S.tab = 'plan'; p.draw(); }, 'acc']], 14, 23);
}

function planView(c, p, y0) {
  const W = p.W, H = p.H, X = 30, LW = 560, n = activeItems().length; let y = y0;
  const courses = allCourses(), di = courses.findIndex(x => x.id === S.dest), dc = courses[di];
  p.label('Destination', X + 6, y + 24, 22, C.ink, 700); y += 38;
  p.row(X, y, LW, 58, [['Nouveau cours', () => { S.dest = 'new'; p.draw(); }, S.dest === 'new' ? 'on' : null], ['Cours existant', () => { if (S.dest === 'new') S.dest = cs.course.id; p.draw(); }, S.dest !== 'new' ? 'on' : null]], 10, 22); y += 68;
  if (S.dest !== 'new') {
    const cyc = k => { const i = ((di < 0 ? 0 : di) + k + courses.length) % courses.length; S.dest = courses[i].id; p.draw(); };
    p.btn(X, y, 70, 64, '◀', () => cyc(-1), null, 24); p.btn(X + LW - 70, y, 70, 64, '▶', () => cyc(1), null, 24);
    p.btn(X + 80, y, LW - 160, 64, dc ? dc.title : '?', () => cyc(1), 'ghost', 21); y += 76;
    if (dc?.builtin) { p.label('Cours intégré : une copie enrichie sera créée.', X + 6, y + 18, 19); y += 30; }
  } else {
    p.field(X, y, LW, 60, { key: 'studiotopic', get: () => S.topic, set: v => { S.topic = v; }, placeholder: 'Sujet (facultatif si le panier suffit)' }, 22); y += 72;
  }
  p.label('Niveau', X + 6, y + 22, 21); y += 32;
  p.row(X, y, LW, 54, LEVELS.map(l => [l, () => { S.level = l; p.draw(); }, S.level === l ? 'on' : null]), 8, 19); y += 66;
  if (S.dest === 'new') { p.btn(X, y, LW, 56, (S.web ? '✓ ' : '○ ') + 'Compléter par une recherche Internet', () => { S.web = !S.web; p.draw(); }, S.web ? 'on' : null, 21, { align: 'left', disabled: !claude.limits?.webSearch }); y += 68; }
  p.btn(X, y, LW, 72, S.making && !S.plan ? 'Claude lit le panier…' : (S.plan ? 'Proposer un autre plan' : 'Claude propose un plan'), proposePlan, S.plan ? null : 'acc', 24, { disabled: S.making || !claude.available || (!n && !S.topic.trim()) }); y += 84;
  p.btn(X, y, LW, 60, 'Créer sans Claude (cours de lecture)', createRaw, 'ghost', 21, { disabled: S.making || !activeItems().some(x => x.text) || S.dest !== 'new' });

  // colonne de droite : plan proposé
  const RX = X + LW + 30, RW = W - RX - 30; let ry = y0;
  if (!S.plan) {
    const t = !claude.available ? "Claude n'est pas disponible ici : ajoute ta clé API dans le Menu (hors du casque). Sans Claude, « Créer sans Claude » transforme ton panier en cours de lecture."
      : `Panier : ${n} source(s) choisie(s).\n\n« Claude propose un plan » : Claude lit tes sources, te dit s'il vaut mieux créer un nouveau cours ou compléter un de tes cours, et propose les parties. Tu gardes celles que tu veux, puis tu crées.\n\nTu peux aussi créer directement, sans plan.`;
    c.font = `400 ${TS(24)}px ${FONT}`; c.fillStyle = C.mute; wrap(c, t, RW - 10).forEach((s, k) => c.fillText(s, RX, ry + 30 + k * 34));
  } else {
    const pl = S.plan; c.fillStyle = C.ink; c.font = `700 30px ${FONT}`; wrap(c, pl.title, RW).slice(0, 2).forEach((s, k) => c.fillText(s, RX, ry + 32 + k * 38)); ry += Math.min(2, wrap(c, pl.title, RW).length) * 38 + 12;
    c.font = `400 ${TS(21)}px ${FONT}`; c.fillStyle = C.mute; const wl = wrap(c, pl.why + (pl.target !== 'new' ? ` (conseil : enrichir « ${courses.find(x => x.id === pl.target)?.title || ''} »)` : ''), RW).slice(0, 3); wl.forEach((s, k) => c.fillText(s, RX, ry + 20 + k * 28)); ry += wl.length * 28 + 14;
    const maxY = H - 210, ph = Math.min(78, Math.max(56, (maxY - ry) / Math.max(1, pl.parts.length) - 8));
    pl.parts.forEach((x, i) => { const yy = ry + i * (ph + 8); if (yy + ph > maxY) return; p.btn(RX, yy, RW, ph, `${x.on ? '✓' : '○'}  ${i + 1}. ${x.title}${ph >= 70 && x.summary ? '\n' + x.summary : ''}`, () => { x.on = !x.on; p.draw(); }, x.on ? 'on' : null, ph >= 70 ? 20 : 21, { align: 'left' }); });
    if (pl.missing) { c.font = `400 19px ${FONT}`; c.fillStyle = C.warn; c.fillText(ellipsis(c, 'À compléter : ' + pl.missing, RW), RX, maxY + 22); }
  }
  const label = S.making && S.status ? 'Création…' : S.dest === 'new' ? 'Créer le cours' : `Ajouter à « ${(dc?.title || '').slice(0, 30)} »`;
  p.btn(RX, H - 176, RW, 80, label, create, 'acc', 26, { disabled: S.making || !claude.available || (!n && !S.topic.trim()) });
  if (S.status) { c.font = `600 21px ${FONT}`; c.fillStyle = C.ice; wrap(c, S.status, W - 80).slice(0, 2).forEach((t, k) => c.fillText(t, 40, H - 58 + k * 27)); }
  else { c.font = `400 20px ${FONT}`; c.fillStyle = C.mute; c.fillText(claude.available ? `${claude.label()} · un plan prend environ 20 s, un cours environ 1 minute.` : 'Sans Claude : seule la création « cours de lecture » est possible.', 40, H - 50); }
}

app.on('basket', draw); app.on('course', draw); app.on('claude', draw); app.on('data', draw); app.on('project', draw);
export function openStudio(tab) { if (tab) S.tab = tab; wm.open('studio', { front: true }); }
