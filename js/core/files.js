// Lecture des fichiers et des liens (PDF, texte, Markdown, CSV, JSON, photos) pour en faire des sources de cours
import { harnessBlocks, harnessQuestions, harnessTeaching, md2txt } from './text.js';
import { parseCSV, parseJSONData, numericCols, colValues, stats } from './data.js';

const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
const loadScript = src => new Promise((res, rej) => { const e = document.createElement('script'); e.src = src; e.onload = res; e.onerror = () => rej(new Error('chargement impossible (connexion Internet ?)')); document.head.appendChild(e); });

export async function pdfText(data) {
  if (!window.pdfjsLib) { await loadScript(PDFJS + 'pdf.min.js'); window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; }
  const pdf = await window.pdfjsLib.getDocument({ data: new Uint8Array(data) }).promise; let out = '';
  for (let i = 1; i <= Math.min(pdf.numPages, 150); i++) { const tc = await (await pdf.getPage(i)).getTextContent(); out += `\n[page ${i}]\n` + tc.items.map(t => t.str + (t.hasEOL ? '\n' : ' ')).join(''); }
  if (out.replace(/\[page \d+\]/g, '').trim().length < 50) throw new Error('aucun texte trouvé (PDF scanné ? ajoute plutôt des photos des pages)');
  return out;
}

export function harnessMaterial(md) {
  const b = harnessBlocks(md); const qs = harnessQuestions(b); const lessons = harnessTeaching(b);
  if (!qs.length && !lessons.length) return null;
  const weak = qs.filter(q => q.missed).map(q => `- ${q.q.replace(/\s+/g, ' ').slice(0, 200)} (bonne réponse : ${q.choices[q.answer]})`);
  return `Leçons d'un professeur particulier :\n${lessons.map(l => '## ' + l.title + '\n' + md2txt(l.text)).join('\n\n')}\n\nPOINTS FAIBLES de l'étudiant (questions ratées) :\n${weak.join('\n')}`;
}

// Résumé lisible d'un jeu de données (pour que Claude s'en serve dans un cours)
export function datasetText(ds) {
  const num = numericCols(ds);
  const st = num.slice(0, 12).map(i => { const s = stats(colValues(ds, i)); return s ? `- ${ds.cols[i]} : n=${s.n}, moyenne ${+s.mean.toPrecision(4)}, écart-type ${+s.sd.toPrecision(4)}, min ${s.min}, médiane ${s.median}, max ${s.max}` : ''; }).filter(Boolean);
  const head = [ds.cols.join(' | '), ...ds.rows.slice(0, 25).map(r => r.join(' | '))].join('\n');
  return `Jeu de données « ${ds.name} » : ${ds.rows.length} lignes, colonnes : ${ds.cols.join(', ')}.\n${st.length ? 'Statistiques :\n' + st.join('\n') + '\n' : ''}Premières lignes :\n${head}`;
}

const IMG = /^image\/(jpeg|png|webp|gif)$/;
const htmlText = html => {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const main = doc.querySelector('article, main, [role=main]') || doc.body; main.querySelectorAll('nav, header, footer, aside, script, style, form, noscript').forEach(e => e.remove());
  const t = [...main.querySelectorAll('h1, h2, h3, h4, p, li, blockquote, pre, td')].map(e => (/^H/.test(e.tagName) ? '## ' : '') + e.textContent.replace(/\s+/g, ' ').trim()).filter(s => s.length > 1).join('\n');
  return { title: (doc.title || '').trim(), text: t || main.textContent.replace(/\s+/g, ' ').trim() };
};

// Contenu brut (nom, type MIME, octets) -> source {name, kind, text, ds?, image?}
export async function readContent(name, type, buf) {
  type = (type || '').split(';')[0].trim().toLowerCase();
  const dec = () => new TextDecoder('utf-8').decode(buf);
  if (/\.pdf$/i.test(name) || type === 'application/pdf') return { name, kind: 'PDF', text: await pdfText(buf) };
  if (IMG.test(type) || /\.(jpe?g|png|webp|gif)$/i.test(name)) return { name, kind: 'photo', image: new File([buf], name.replace(/[?#].*$/, ''), { type: IMG.test(type) ? type : 'image/' + (name.match(/\.(\w+)$/)?.[1] || 'jpeg').replace('jpg', 'jpeg') }), text: '' };
  if (/\.(csv|tsv)$/i.test(name) || /csv|tab-separated/.test(type)) { const ds = parseCSV(dec(), name.replace(/\.\w+$/, '')); return { name, kind: 'données', ds, text: datasetText(ds) }; }
  if (/\.json$/i.test(name) || /json/.test(type)) { try { const ds = parseJSONData(dec(), name.replace(/\.\w+$/, '')); return { name, kind: 'données', ds, text: datasetText(ds) }; } catch (e) { return { name, kind: 'texte', text: dec() }; } }
  if (/html/.test(type) || /\.html?$/i.test(name)) { const h = htmlText(dec()); return { name: h.title || name, kind: 'page web', text: h.text }; }
  if (/^(application|audio|video)\//.test(type) && !/xml|javascript|text/.test(type) && !/\.(md|markdown|txt)$/i.test(name)) throw new Error(`format non pris en charge (${type}) : enregistre-le en PDF, texte ou CSV`);
  const t = dec(); if (/^\s*</.test(t) && /<(html|body|p|div)\b/i.test(t)) { const h = htmlText(t); return { name: h.title || name, kind: 'page web', text: h.text }; }
  const h = harnessMaterial(t); return h ? { name, kind: 'session Harness', text: h } : { name, kind: 'texte', text: t };
}
export async function readFile(f) { return readContent(f.name, f.type, await f.arrayBuffer()); }

// Liens de partage -> adresse de téléchargement direct quand c'est possible
export function directLink(u) {
  u = String(u || '').trim(); if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  let m;
  if ((m = u.match(/docs\.google\.com\/spreadsheets\/d\/([\w-]+)/))) { const gid = u.match(/[#&?]gid=(\d+)/); return { url: `https://docs.google.com/spreadsheets/d/${m[1]}/gviz/tq?tqx=out:csv${gid ? '&gid=' + gid[1] : ''}`, name: 'Google Sheets.csv', via: 'Google Sheets' }; }
  if ((m = u.match(/docs\.google\.com\/document\/d\/([\w-]+)/))) return { url: `https://docs.google.com/document/d/${m[1]}/export?format=txt`, name: 'Google Docs.txt', via: 'Google Docs' };
  if ((m = u.match(/docs\.google\.com\/presentation\/d\/([\w-]+)/))) return { url: `https://docs.google.com/presentation/d/${m[1]}/export/txt`, name: 'Google Slides.txt', via: 'Google Slides' };
  if ((m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=download&)?id=)([\w-]+)/))) return { url: `https://drive.google.com/uc?export=download&id=${m[1]}`, name: 'Google Drive', via: 'Google Drive' };
  if (/dropbox\.com\//.test(u)) return { url: u.replace(/^https?:\/\/(www\.)?dropbox\.com/, 'https://dl.dropboxusercontent.com').replace(/[?&]dl=0/, ''), name: decodeURIComponent(u.split('?')[0].split('/').pop() || 'Dropbox'), via: 'Dropbox' };
  if ((m = u.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/))) return { url: `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}`, name: decodeURIComponent(m[3].split('/').pop()), via: 'GitHub' };
  if ((m = u.match(/^https?:\/\/(\w+)\.(?:m\.)?wikipedia\.org\/wiki\/([^#?]+)/))) return { wiki: { lang: m[1], title: decodeURIComponent(m[2]).replace(/_/g, ' ') }, url: u, name: decodeURIComponent(m[2]).replace(/_/g, ' '), via: 'Wikipédia' };
  return { url: u, name: decodeURIComponent(u.split(/[?#]/)[0].replace(/\/$/, '').split('/').pop() || u), via: 'lien' };
}

// Télécharge un lien et le lit. Les sites qui refusent la lecture depuis une page web lèvent une erreur claire.
export async function readURL(u) {
  const d = directLink(u);
  let r; try { r = await fetch(d.url); } catch (e) { const err = new Error(`${d.via === 'lien' ? 'ce site' : d.via} refuse la lecture directe depuis une page web`); err.code = 'cors'; throw err; }
  if (!r.ok) throw new Error(r.status === 404 ? 'introuvable (404)' : r.status === 401 || r.status === 403 ? 'accès refusé : le fichier doit être partagé « à toute personne disposant du lien »' : 'réponse ' + r.status);
  const cd = r.headers.get('content-disposition') || ''; const fn = cd.match(/filename\*?=(?:UTF-8'')?"?([^";]+)/i);
  const name = fn ? decodeURIComponent(fn[1]) : d.name;
  const src = await readContent(name, r.headers.get('content-type') || '', await r.arrayBuffer());
  return { ...src, url: u, via: d.via };
}
