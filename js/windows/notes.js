// Notes du projet : écrire au clavier virtuel, recevoir des extraits, exporter
import { app, download, safeName } from '../core/app.js';
import { uid } from '../core/store.js';
import { C, FONT, TS, rich, ellipsis } from '../ui/win.js';

const { wm } = app;
let confirmDel = false, dict = null;

const P = () => app.project;
export const currentNote = () => P().notes.find(n => n.id === P().selNote) || null;
export function newNote(title = 'Nouvelle note', text = '') {
  const n = { id: uid('n'), title, text, updated: Date.now() }; P().notes.unshift(n); P().selNote = n.id; app.emit('dirty'); wm.wins.notes?.draw(); return n;
}
export function appendToNote(title, text) {
  let n = currentNote(); if (!n) n = newNote(title.slice(0, 60), '');
  n.text = (n.text ? n.text.replace(/\s+$/, '') + '\n\n' : '') + `▸ ${title}\n${String(text).trim()}`; n.updated = Date.now();
  app.emit('dirty'); wm.wins.notes?.draw(); app.toast(`Ajouté à la note « ${n.title} »`);
}
const md = notes => notes.map(n => `# ${n.title}\n\n${n.text}\n`).join('\n---\n\n');

function dictate(p) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return app.toast("La dictée n'est pas disponible dans ce navigateur.");
  if (dict) { dict.stop(); dict = null; p.draw(); return; }
  const n = currentNote() || newNote('Dictée'); dict = new SR(); dict.lang = 'fr-FR'; dict.continuous = true; dict.interimResults = false;
  dict.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) { n.text += (n.text && !/\s$/.test(n.text) ? ' ' : '') + e.results[i][0].transcript.trim(); } n.updated = Date.now(); app.emit('dirty'); p.draw(); };
  dict.onend = () => { dict = null; p.draw(); }; dict.onerror = e => { app.toast('Dictée : ' + e.error); };
  dict.start(); p.draw();
}

wm.register('notes', { title: 'Notes', w: 1.3, h: 1.1, scrollKey: 'nt', render(c, p) {
  const pr = P(), n = currentNote(); const LW = 360; let y = p.cy + 4;
  p.btn(30, y, LW, 60, '+ Nouvelle note', () => newNote(), 'acc', 24);
  p.list(30, y + 72, LW, p.H - 30, pr.notes.map(x => ({ id: x.id, label: x.title || '(sans titre)', fn: () => { pr.selNote = x.id; confirmDel = false; app.emit('dirty'); p.draw(); } })), { key: 'nl', rowH: 56, fs: 22, sel: pr.selNote });
  const X = LW + 54, W = p.W - X - 30;
  if (!n) { p.label('Aucune note ouverte. Crée une note à gauche.', X, y + 40, 24); return; }
  p.field(X, y, W, 60, { key: 'title', get: () => n.title, set: v => { n.title = v.slice(0, 80); n.updated = Date.now(); app.emit('dirty'); }, placeholder: 'Titre' }, 26);
  y += 74;
  const bottom = p.H - 170; const focused = app.focus && app.focus.win === p && app.focus.key === 'text';
  const f = { key: 'text', multiline: true, keep: true, get: () => n.text, set: v => { n.text = v; n.updated = Date.now(); app.emit('dirty'); }, placeholder: 'Écris ici…' };
  if (focused) p.field(X, y, W, bottom - y, f, TS(25));
  else {
    c.beginPath(); c.roundRect(X, y, W, bottom - y, 12); c.fillStyle = C.field; c.fill(); c.strokeStyle = C.line; c.lineWidth = 2; c.stroke();
    p.region(X, y, W, bottom - y, { kind: 'field', field: { ...f, win: p } });
    if (!n.text) p.label('Vise ici et appuie pour écrire (ou tape au clavier de l’ordinateur)…', X + 16, y + 40, 23);
    p.scrollText(rich(c, [{ t: n.text, font: `400 ${TS(25)}px ${FONT}`, color: C.ink, lh: TS(35) }], W - 40), X + 16, y + 10, bottom - 10, 'nt', W - 30);
  }
  p.row(X, bottom + 12, W, 62, [['▲', () => p.scrollBy(-4, 'nt')], ['▼', () => p.scrollBy(4, 'nt')], [dict ? '■ Stop dictée' : 'Dicter', () => dictate(p), dict ? 'on' : null], [confirmDel ? 'Confirmer ?' : 'Supprimer', () => {
    if (!confirmDel) { confirmDel = true; p.draw(); setTimeout(() => { confirmDel = false; p.draw(); }, 4000); return; }
    pr.notes = pr.notes.filter(x => x.id !== n.id); pr.selNote = pr.notes[0]?.id || null; confirmDel = false; app.emit('dirty'); p.draw(); }, 'bad']], 10, 22);
  p.row(X, bottom + 84, W, 62, [['Exporter cette note (.md)', () => download(safeName(n.title) + '.md', md([n]), 'text/markdown')], ['Exporter toutes (.md)', () => download(safeName(pr.name) + ' - notes.md', md(pr.notes), 'text/markdown')]], 10, 21);
} });
app.on('project', () => wm.wins.notes?.draw());
