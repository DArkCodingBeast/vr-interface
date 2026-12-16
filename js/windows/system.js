// Dock, clavier virtuel, bibliothèque de cours, réglages, lieux, projets, outils, aide
import * as THREE from '../../lib/three.module.js';
import { app, beep, download, safeName, DEFAULT_SETTINGS } from '../core/app.js';
import { claude, claudeError } from '../core/claude.js';
import { evaluate, fmt } from '../core/mathparse.js';
import { projectList, loadProject, switchProject, newProject, duplicateProject, deleteProject, exportProject, saveProject } from '../core/projects.js';
import { cs, allCourses, useCourse, deleteCourse, progressOf, generateCourse, resetProgress } from '../content/courses.js';
import { C, FONT, HFONT, THEMES, setTheme, ellipsis, wrap } from '../ui/win.js';
import { PLACES, setPlace, currentPlace, applyLight, startAmbience, setAmbienceVolume } from '../three/environments.js';
import { headPos, headDir } from '../three/scene.js';
import { appendToNote, currentNote } from './notes.js';
import { webContext } from './web.js';

const { wm } = app;
const S = app.settings; const saveS = () => app.saveSettings();

/* ---------- Dock (barre d'outils sous le regard) ---------- */
const DOCK1 = [['studio', '＋ Nouveau cours'], ['plan', 'Plan'], ['explain', 'Explication'], ['illus', 'Illustration'], ['quiz', 'Exercices'], ['assistant', 'Assistant'], ['library', 'Cours'], ['web', 'Web'], ['data', 'Données'], ['charts', 'Graphiques'], ['notes', 'Notes']];
const DOCK2 = [['projects', 'Projets'], ['tools', 'Outils'], ['places', 'Lieux'], ['settings', 'Réglages'], ['help', 'Aide']];
wm.register('dock', { title: 'Dock', w: 1.62, h: 0.31, chrome: false, closable: false, always: true, place: { ang: 0, dist: 0.62, dy: -0.42, look: 0.42 }, render(c, p) {
  const gap = 10, bw = (p.W - 40 - gap * (DOCK1.length - 1)) / DOCK1.length;
  DOCK1.forEach(([id, l], i) => p.btn(20 + i * (bw + gap), 16, bw, 84, l, () => wm.toggle(id), wm.isOpen(id) ? 'on' : (id === 'studio' ? 'acc' : null), 18));
  const b2 = (p.W - 40 - gap * 9) / 10;
  DOCK2.forEach(([id, l], i) => p.btn(20 + i * (b2 + gap), 110, b2, 72, l, () => wm.toggle(id), wm.isOpen(id) ? 'on' : null, 21));
  const extra = [['Recentrer', () => app.input.recenter()], ['▲ Monter', () => moveUI(0.08)], ['▼ Baisser', () => moveUI(-0.08)], ['Ranger', () => wm.resetLayout()], [app.inXR() ? 'Quitter VR' : 'Menu', () => { if (app.inXR()) app.renderer.xr.getSession()?.end(); else document.getElementById('lobby').hidden = false; }, 'bad']];
  extra.forEach(([l, fn, st], i) => p.btn(20 + (5 + i) * (b2 + gap), 110, b2, 72, l, fn, st || 'ghost', 21));
  // ligne d'état
  const t = app.toasts.filter(x => x.until > performance.now()).pop();
  const now = new Date(); const clock = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  c.font = `600 22px ${FONT}`; c.fillStyle = C.mute; c.fillText(`${clock}  ·  ${ellipsis(c, app.project?.name || '', 300)}`, 24, 226);
  const tm = timerLabel(); if (tm) { c.fillStyle = T.phase === 'pause' ? C.good : C.acc; c.fillText(tm, 24, 262); }
  if (app.voice.active) { c.fillStyle = C.acc; c.font = `700 22px ${FONT}`; c.fillText('● Dictée en cours', 24, tm ? 298 : 262); }
  if (t) { c.fillStyle = C.ice; c.font = `600 22px ${FONT}`; const ls = wrap(c, t.msg, p.W - 520).slice(0, 2); ls.forEach((s, k) => c.fillText(s, 480, 226 + k * 32)); }
  else { c.fillStyle = C.mute; c.font = `400 20px ${FONT}`; c.fillText(app.inXR() ? 'Gâchette ou pincement : cliquer · garder sur une barre de titre : déplacer · deux mains : étirer' : 'Glisser : regarder · barre de titre : déplacer · coin : taille · molette : défiler', 480, 240); }
} });
function moveUI(dy) { S.height = Math.min(2.2, Math.max(0.5, S.height + dy)); saveS(); wm.shiftHeight(dy); }
setInterval(() => { if (wm.isOpen('dock')) wm.wins.dock.draw(); if (app.focus) app.focus.win.draw(); }, 1000);
app.on('toast', () => wm.wins.dock?.draw());
app.on('wins', () => wm.wins.dock?.draw());

/* ---------- Clavier virtuel ---------- */
const K = { shift: false, sym: false, caps: false };
const ROWS = {
  abc: [['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '⌫'], ['a', 'z', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '⏎'], ['q', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'm', 'ù'], ['⇧', 'w', 'x', 'c', 'v', 'b', 'n', ',', '.', "'", '-'], ['123', 'é', 'è', 'à', 'ç', ' ', '?', '!', '@', '/', ':']],
  sym: [['(', ')', '[', ']', '{', '}', '<', '>', '=', '+', '⌫'], ['*', '/', '^', '%', '²', '³', '√', '≤', '≥', '≠', '⏎'], ['π', 'λ', 'μ', 'σ', 'Σ', '∫', '∞', '≈', '±', '×', '÷'], ['α', 'β', 'θ', 'Φ', 'ê', 'ô', 'î', 'û', '"', ';', '_'], ['abc', '#', '&', '€', '$', ' ', '~', '|', '\\', '·', '→']],
};
wm.register('keyboard', { title: 'Clavier', w: 1.32, h: 0.66, persist: false, render(c, p) {
  const f = app.focus; let y = p.cy;
  c.beginPath(); c.roundRect(30, y, p.W - 60, 64, 12); c.fillStyle = C.field; c.fill();
  c.font = `400 26px ${FONT}`; c.fillStyle = f ? C.ink : C.mute;
  const vc = app.voice; let t = f ? String(f.get() ?? '').replace(/\n/g, ' ⏎ ') + (vc.active && vc.interim ? ' ' + vc.interim + '…' : '') + '|' : 'Aucun champ choisi : vise un champ de texte et appuie.';
  while (c.measureText(t).width > p.W - 100 && t.length > 1) t = t.slice(1); c.fillText(t, 46, y + 42);
  y += 78; const rows = ROWS[K.sym ? 'sym' : 'abc'], gap = 8, kw = (p.W - 60 - gap * 10) / 11, kh = 66;
  rows.forEach((r, ri) => r.forEach((k, ki) => {
    const x = 30 + ki * (kw + gap), yy = y + ri * (kh + gap);
    let label = k === ' ' ? 'espace' : (K.shift || K.caps) && k.length === 1 ? k.toUpperCase() : k;
    const style = k === '⏎' ? 'acc' : k === '⌫' ? 'bad' : (k === '⇧' && (K.shift || K.caps)) ? 'on' : ['⇧', '123', 'abc'].includes(k) ? 'ghost' : null;
    p.btn(x, yy, kw, kh, label, () => press(k), style, k.length > 2 ? 20 : 28);
  }));
  y += 5 * (kh + gap) + 4;
  p.row(30, y, p.W - 60, 54, [[vc.active ? '■ J’écoute… (stop)' : '🎤 Parler', () => vc.toggle(), vc.active ? 'acc' : 'ok'], ['Effacer le mot', () => app.input.backspace(true)], ['Tout effacer', () => { if (f) { f.set(''); f.win.draw(); p.draw(); } }], ...(app.inXR() && app.voice.sysKbdOK?.() ? [['Clavier du casque', () => app.voice.sysKeyboard(f), null]] : []), ['Coller', async () => { try { const tx = await navigator.clipboard.readText(); app.input.typeText(tx); } catch (e) { app.toast('Le presse-papiers est inaccessible ici.'); } p.draw(); }], ['Terminé', () => app.input.blur(), 'ok']], 10, 21);
}, onOpen(w) {
  const hp = headPos(), d = headDir(); d.y = 0; d.normalize();
  const pos = hp.clone().addScaledVector(d, app.inXR() ? 0.6 : 0.95); pos.y = hp.y - (app.inXR() ? 0.42 : 0.12); w.root.position.copy(app.world.worldToLocal(pos)); w.root.lookAt(hp); w.root.scale.setScalar(0.85);
} });
function press(k) {
  const f = app.focus; const w = wm.wins.keyboard;
  if (k === '⇧') { if (K.shift) { K.caps = !K.caps; K.shift = false; } else K.shift = true; }
  else if (k === '123' || k === 'abc') K.sym = !K.sym;
  else if (k === '⌫') app.input.backspace();
  else if (k === '⏎') { if (f && f.multiline) app.input.typeText('\n'); else app.input.enter(); }
  else { app.input.typeText((K.shift || K.caps) ? k.toUpperCase() : k); K.shift = false; }
  w.draw();
}
app.on('focus', () => { wm.wins.keyboard?.draw(); if (!app.focus && app.voice.active) app.voice.stop(); });

/* ---------- Bibliothèque de cours ---------- */
const L = { topic: '', level: 'Université', web: false, useNote: false, useWeb: false, busy: false, status: '', confirm: null };
const LEVELS = ['Débutant', 'Lycée', 'Université', 'Expert'];
wm.register('library', { title: 'Bibliothèque de cours', w: 1.25, h: 1.15, render(c, p) {
  let y = p.cy; const half = p.W / 2 - 40;
  p.label('Tes cours', 36, y + 28, 26, C.ink, 700);
  const items = allCourses().map(x => { const g = progressOf(x); return { id: x.id, label: `${x.title}${x.builtin ? '' : ' (créé)'}\n${g.done}/${g.total} parties · ${g.answered} réponses`, fn: () => { useCourse(x.id); L.confirm = null; p.draw(); } }; });
  p.list(30, y + 44, half, p.H - 120, items, { key: 'courses', rowH: 86, fs: 21, sel: cs.course.id });
  p.row(30, p.H - 104, half, 60, [[L.confirm === cs.course.id ? 'Confirmer ?' : 'Supprimer ce cours', () => { if (L.confirm !== cs.course.id) { L.confirm = cs.course.id; p.draw(); return; } deleteCourse(cs.course.id); L.confirm = null; p.draw(); }, 'bad', { disabled: !!cs.course.builtin }], ['Remise à zéro', () => { resetProgress(); app.toast('Progression remise à zéro'); }]], 10, 20);
  const X = p.W / 2 + 10, W = half; y = p.cy;
  p.label('Créer un cours avec Claude', X, y + 28, 26, C.ink, 700); y += 44;
  p.field(X, y, W, 62, { key: 'topic', get: () => L.topic, set: v => { L.topic = v; }, placeholder: 'Sujet (ex. la photosynthèse)' }, 24); y += 76;
  p.label('Niveau', X, y + 22, 21); y += 32;
  p.row(X, y, W, 52, LEVELS.map(l => [l, () => { L.level = l; p.draw(); }, L.level === l ? 'on' : null]), 8, 19); y += 64;
  const w0 = webContext(), n0 = currentNote();
  p.btn(X, y, W, 54, (L.web ? '✓ ' : '') + 'Chercher aussi sur Internet', () => { L.web = !L.web; p.draw(); }, L.web ? 'on' : null, 21, { align: 'left' }); y += 62;
  p.btn(X, y, W, 54, (L.useNote ? '✓ ' : '') + 'Utiliser ma note' + (n0 ? ` « ${n0.title.slice(0, 22)} »` : ''), () => { L.useNote = !L.useNote; p.draw(); }, L.useNote ? 'on' : null, 21, { disabled: !n0, align: 'left' }); y += 62;
  p.btn(X, y, W, 54, (L.useWeb ? '✓ ' : '') + "Utiliser l'article web" + (w0 ? ` « ${w0.title.slice(0, 20)} »` : ''), () => { L.useWeb = !L.useWeb; p.draw(); }, L.useWeb ? 'on' : null, 21, { disabled: !w0, align: 'left' }); y += 70;
  p.btn(X, y, W, 72, L.busy ? 'Création en cours…' : 'Créer le cours', makeCourse, 'acc', 25, { disabled: L.busy || !claude.available }); y += 84;
  p.label(L.status || (claude.available ? `${claude.label()} · environ 1 minute` : "Claude n'est pas disponible : ouvre l'appli depuis claude.ai ou ajoute ta clé API dans le Menu."), X, y + 24, 20, L.status ? C.ice : C.mute, 400, W);
  p.btn(X, p.H - 104, W, 60, 'Studio : fichiers, sites, liens, plan ▶', () => wm.open('studio', { front: true }), 'ghost', 21);
} });
async function makeCourse() {
  if (L.busy) return; L.busy = true; L.status = ''; wm.wins.library.draw();
  const sources = []; const n = currentNote(), w = webContext();
  if (L.useNote && n) sources.push({ name: 'Note : ' + n.title, kind: 'note', text: n.text });
  if (L.useWeb && w) sources.push({ name: w.title, kind: 'page web', text: w.text });
  try { const cr = await generateCourse({ topic: L.topic.trim(), level: L.level, sources, web: L.web, onStatus: s => { L.status = s; wm.wins.library?.draw(); } }); L.status = `Prêt : « ${cr.title} », ${cr.sections.length} parties, ${cr.quiz.length} questions.`; wm.open('plan'); }
  catch (e) { L.status = 'Échec : ' + claudeError(e); }
  L.busy = false; wm.wins.library.draw();
}
app.on('course', () => wm.wins.library?.draw());

/* ---------- Réglages ---------- */
function scaleDist(f) { S.dist = +(Math.min(2, Math.max(0.6, S.dist * f))).toFixed(3); saveS(); for (const w of Object.values(wm.wins)) { if (w.id === 'dock' || w.id === 'keyboard') continue; w.root.position.x *= f; w.root.position.z *= f; } app.emit('dirty'); }
wm.register('settings', { title: 'Réglages', w: 1.25, h: 1.2, render(c, p) {
  let y = p.cy; const X = 36, W = p.W - 72;
  const sec = t => { p.label(t, X, y + 26, 24, C.acc, 700); y += 38; };
  const line = (label, items, fs = 20) => { p.label(label, X, y + 34, 21, C.ink, 600); p.row(X + 300, y, W - 300, 50, items, 8, fs); y += 58; };
  sec('Position');
  line(`Posture · yeux à ${S.height.toFixed(2)} m`, [['Assis', () => { const d = 1.2 - S.height; S.standing = false; moveUI(d); p.draw(); }, !S.standing ? 'on' : null], ['Debout', () => { const d = 1.6 - S.height; S.standing = true; moveUI(d); p.draw(); }, S.standing ? 'on' : null], ['▲', () => { moveUI(0.05); p.draw(); }], ['▼', () => { moveUI(-0.05); p.draw(); }]]);
  line(`Distance des fenêtres · ×${S.dist.toFixed(2)}`, [['Plus près', () => { scaleDist(0.9); p.draw(); }], ['Plus loin', () => { scaleDist(1.1); p.draw(); }]]);
  line(`Taille des fenêtres · ×${S.uiScale.toFixed(2)}`, [['Plus petites', () => { S.uiScale = Math.max(0.5, +(S.uiScale - 0.1).toFixed(2)); saveS(); wm.setScaleAll(S.uiScale); p.draw(); }], ['Plus grandes', () => { S.uiScale = Math.min(2, +(S.uiScale + 0.1).toFixed(2)); saveS(); wm.setScaleAll(S.uiScale); p.draw(); }]]);
  line(`Taille du texte · ×${S.textScale.toFixed(2)}`, [['A−', () => { S.textScale = Math.max(0.7, +(S.textScale - 0.1).toFixed(2)); saveS(); wm.redraw(); }], ['A+', () => { S.textScale = Math.min(1.6, +(S.textScale + 0.1).toFixed(2)); saveS(); wm.redraw(); }]]);
  sec('Confort');
  line('Rotation au joystick', [0, 30, 45, 90].map(a => [a ? a + '°' : 'Non', () => { S.snap = a; saveS(); p.draw(); }, S.snap === a ? 'on' : null]));
  line('Sons', [[S.sound ? 'Clics : oui' : 'Clics : non', () => { S.sound = !S.sound; saveS(); p.draw(); }, S.sound ? 'on' : null], [S.ambience ? 'Ambiance : oui' : 'Ambiance : non', () => { S.ambience = !S.ambience; saveS(); startAmbience(); p.draw(); }, S.ambience ? 'on' : null]]);
  line('Illustration 3D', [[S.spin ? 'Rotation auto : oui' : 'Rotation auto : non', () => { S.spin = !S.spin; saveS(); p.draw(); }, S.spin ? 'on' : null], ['Plus lent', () => { S.spinSpeed = Math.max(0.05, S.spinSpeed - 0.1); saveS(); }], ['Plus vite', () => { S.spinSpeed = Math.min(1.5, S.spinSpeed + 0.1); saveS(); }]]);
  line('Clavier et dictée', [[S.vkbd ? 'Virtuel aussi hors VR' : 'Physique hors VR', () => { S.vkbd = !S.vkbd; saveS(); p.draw(); }, S.vkbd ? 'on' : null], ...[['fr-FR', 'Dictée : français'], ['en-US', 'English']].map(([l, n]) => [n, () => { S.voiceLang = l; saveS(); if (app.voice.active) { app.voice.stop(); app.voice.start(); } p.draw(); }, (S.voiceLang || 'fr-FR') === l ? 'on' : null])], 18);
  sec('Apparence');
  line('Thème des fenêtres', Object.entries(THEMES).map(([k, t]) => [t.name, () => { S.theme = k; saveS(); setTheme(k); wm.redraw(); }, S.theme === k ? 'on' : null]), 18);
  sec('Disposition');
  p.row(X, y, W, 56, [['Recentrer', () => app.input.recenter()], ['Disposition par défaut', () => wm.resetLayout()], ['Tout fermer', () => { for (const w of Object.values(wm.wins)) if (!wm.defs[w.id].always) wm.close(w.id); }], ['Réglages d’usine', () => { Object.assign(S, DEFAULT_SETTINGS, { env: S.env }); saveS(); setTheme(S.theme); wm.setScaleAll(1); wm.resetLayout(); wm.redraw(); }, 'bad']], 10, 20); y += 70;
  p.label(`Assistant : ${claude.label()}. La clé API se règle dans le Menu, hors du casque.`, X, y + 26, 20, C.mute, 400, W);
} });

/* ---------- Lieux ---------- */
wm.register('places', { title: 'Lieux', w: 1.1, h: 1.1, render(c, p) {
  let y = p.cy; const X = 36, W = p.W - 72;
  Object.entries(PLACES).forEach(([k, pl]) => { p.btn(X, y, W, 104, `${pl.name}\n${pl.desc}`, () => { setPlace(k); app.project.env = k; app.emit('dirty'); p.draw(); }, currentPlace() === k ? 'on' : null, 21, { align: 'left' }); y += 114; });
  y += 6;
  p.label(`Luminosité ×${S.light.toFixed(1)}`, X, y + 34, 22, C.ink); p.row(X + 300, y, W - 300, 52, [['−', () => { S.light = Math.max(0.3, +(S.light - 0.1).toFixed(1)); saveS(); applyLight(); p.draw(); }], ['+', () => { S.light = Math.min(2, +(S.light + 0.1).toFixed(1)); saveS(); applyLight(); p.draw(); }]], 10, 24); y += 62;
  p.label(`Son d'ambiance · volume ${Math.round(S.ambienceVol * 100)} %`, X, y + 34, 22, C.ink); p.row(X + 420, y, W - 420, 52, [[S.ambience ? 'Oui' : 'Non', () => { S.ambience = !S.ambience; saveS(); startAmbience(); p.draw(); }, S.ambience ? 'on' : null], ['−', () => { S.ambienceVol = Math.max(0, +(S.ambienceVol - 0.1).toFixed(1)); saveS(); setAmbienceVolume(S.ambienceVol); p.draw(); }], ['+', () => { S.ambienceVol = Math.min(1, +(S.ambienceVol + 0.1).toFixed(1)); saveS(); setAmbienceVolume(S.ambienceVol); p.draw(); }]], 8, 22);
} });
app.on('place', () => wm.wins.places?.draw());

/* ---------- Projets ---------- */
const PJ = { name: '', rename: '', confirm: null };
wm.register('projects', { title: 'Projets', w: 1.2, h: 1.1, render(c, p) {
  let y = p.cy; const pr = app.project, half = p.W / 2 - 40;
  p.label('Tes projets', 36, y + 28, 26, C.ink, 700);
  p.list(30, y + 44, half, p.H - 30, projectList().map(x => ({ id: x.id, label: `${x.name}\nmodifié ${new Date(x.updated).toLocaleDateString('fr-FR')} ${new Date(x.updated).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`, fn: () => { if (x.id !== pr.id) { const q = loadProject(x.id); if (q) switchProject(q); } p.draw(); } })), { key: 'pl', rowH: 80, fs: 21, sel: pr.id });
  const X = p.W / 2 + 10, W = half; y = p.cy;
  c.fillStyle = C.acc; c.font = `700 26px ${HFONT}`; c.fillText(ellipsis(c, pr.name, W), X, y + 28); y += 44;
  p.label(`${pr.datasets.length} jeux de données · ${pr.charts.length} graphiques`, X, y + 20, 21); p.label(`${pr.notes.length} notes · ${pr.bookmarks.length} favoris`, X, y + 50, 21); y += 70;
  p.label('Chaque projet garde ses fenêtres ouvertes et leur place, ses données, graphiques, notes, favoris, son lieu et son cours.', X, y + 20, 19, C.mute, 400, W); y += 70;
  p.field(X, y, W, 58, { key: 'rename', get: () => PJ.rename, set: v => { PJ.rename = v; }, submit: () => { if (PJ.rename.trim()) { pr.name = PJ.rename.trim(); PJ.rename = ''; saveProject(); app.emit('projects'); } }, placeholder: 'Nouveau nom du projet' }, 22); y += 66;
  p.btn(X, y, W, 54, 'Renommer', () => { if (PJ.rename.trim()) { pr.name = PJ.rename.trim(); PJ.rename = ''; saveProject(); p.draw(); wm.wins.dock?.draw(); } }, null, 21); y += 74;
  p.field(X, y, W, 58, { key: 'name', get: () => PJ.name, set: v => { PJ.name = v; }, submit: () => { newProject(PJ.name.trim()); PJ.name = ''; }, placeholder: 'Nom du nouveau projet' }, 22); y += 66;
  p.btn(X, y, W, 58, '+ Nouveau projet vide', () => { newProject(PJ.name.trim()); PJ.name = ''; }, 'acc', 22); y += 70;
  p.row(X, y, W, 56, [['Dupliquer', () => duplicateProject()], ['Exporter (.json)', () => download(safeName(pr.name) + '.vrprojet.json', exportProject(), 'application/json')]], 10, 20); y += 66;
  p.btn(X, y, W, 56, PJ.confirm === pr.id ? 'Confirmer la suppression ?' : 'Supprimer ce projet', () => { if (PJ.confirm !== pr.id) { PJ.confirm = pr.id; p.draw(); setTimeout(() => { PJ.confirm = null; p.draw(); }, 4000); return; } PJ.confirm = null; deleteProject(pr.id); }, 'bad', 20);
} });
app.on('projects', () => { wm.wins.projects?.draw(); wm.wins.dock?.draw(); });

/* ---------- Outils : calculatrice et minuterie ---------- */
const CA = { expr: '', hist: [], ans: 0, tab: 'calc', err: '' };
const T = { phase: 'travail', work: 25, rest: 5, left: 25 * 60, running: false, cycles: 0, last: 0 };
function timerLabel() { if (!T.running && T.left === T.work * 60) return ''; const m = Math.floor(T.left / 60), s = Math.floor(T.left % 60); return `${T.phase === 'pause' ? 'Pause' : 'Travail'} ${m}:${String(s).padStart(2, '0')}${T.running ? '' : ' (en pause)'}`; }
app.onFrame(() => {
  if (!T.running) return; const now = performance.now(); if (!T.last) T.last = now; T.left -= (now - T.last) / 1000; T.last = now;
  if (T.left <= 0) { if (T.phase === 'travail') { T.cycles++; T.phase = 'pause'; T.left = T.rest * 60; app.toast('Pause ! Lève les yeux, respire, bois un peu d’eau.', 8000); } else { T.phase = 'travail'; T.left = T.work * 60; app.toast('Reprise du travail.', 6000); } [0, 250, 500].forEach(d => setTimeout(() => beep(880, 0.15, 0.08), d)); }
  if (wm.isOpen('tools') && CA.tab === 'timer' && (now / 500 | 0) !== T.tick) { T.tick = now / 500 | 0; wm.wins.tools.draw(); }
});
function calc() { const e = CA.expr.trim(); if (!e) return; try { const v = evaluate(e, { ans: CA.ans, Ans: CA.ans }); CA.ans = v; CA.hist.unshift({ e, v }); CA.hist = CA.hist.slice(0, 30); CA.err = ''; CA.expr = ''; } catch (err) { CA.err = err.message; } wm.wins.tools.draw(); }
const PAD = [['7', '8', '9', '/', '(', ')', 'sqrt('], ['4', '5', '6', '*', '^', '!', 'ln('], ['1', '2', '3', '-', 'pi', 'e', 'phi('], ['0', '.', ';', '+', 'ans', 'C(', 'exp('], ['⌫', 'Effacer', '=']];
wm.register('tools', { title: 'Outils', w: 1.1, h: 1.15, render(c, p) {
  let y = p.cy; const X = 30, W = p.W - 60;
  p.row(X, y, W, 54, [['Calculatrice', () => { CA.tab = 'calc'; p.draw(); }, CA.tab === 'calc' ? 'on' : null], ['Minuterie (Pomodoro)', () => { CA.tab = 'timer'; p.draw(); }, CA.tab === 'timer' ? 'on' : null]], 10, 22); y += 70;
  if (CA.tab === 'calc') {
    p.field(X, y, W, 64, { key: 'expr', keep: true, get: () => CA.expr, set: v => { CA.expr = v; }, submit: calc, placeholder: 'ex. C(10;3) * 0.5^10   ·   phi(1.96)   ·   sqrt(200*35/12)' }, 26); y += 74;
    if (CA.err) { p.label('Erreur : ' + CA.err, X, y + 24, 21, C.warn); }
    else if (CA.hist[0]) { c.fillStyle = C.acc; c.font = `700 34px ${FONT}`; c.fillText('= ' + fmt(CA.hist[0].v, 10), X, y + 32); }
    y += 46;
    const kw = (W - 6 * 8) / 7;
    PAD.forEach((r, ri) => r.forEach((k, ki) => { const w = ri === 4 ? (k === '=' ? kw * 3 + 16 : kw * 2 + 8) : kw; const x = ri === 4 ? X + [0, 2, 4][ki] * (kw + 8) : X + ki * (kw + 8);
      p.btn(x, y + ri * 64, w, 56, k, () => { if (k === '=') calc(); else if (k === '⌫') CA.expr = CA.expr.slice(0, -1); else if (k === 'Effacer') CA.expr = ''; else CA.expr += k; p.draw(); }, k === '=' ? 'acc' : /^[0-9.]$/.test(k) ? null : 'ghost', k.length > 3 ? 19 : 25); }));
    y += 5 * 64 + 8;
    p.label('Historique (appuie pour réutiliser)', X, y + 22, 20); y += 32;
    CA.hist.slice(0, Math.max(1, Math.floor((p.H - 100 - y) / 52))).forEach((h, k) => p.btn(X, y + k * 52, W, 46, `${h.e}  =  ${fmt(h.v, 8)}`, () => { CA.expr = h.e; p.draw(); }, null, 20, { align: 'left' }));
    p.row(X, p.H - 84, W, 56, [['Résultats → Notes', () => appendToNote('Calculs', CA.hist.slice().reverse().map(h => `${h.e} = ${fmt(h.v, 10)}`).join('\n'))], ['Vider l’historique', () => { CA.hist = []; p.draw(); }]], 10, 20);
  } else {
    const m = Math.floor(Math.max(0, T.left) / 60), s = Math.floor(Math.max(0, T.left) % 60);
    c.fillStyle = T.phase === 'pause' ? C.good : C.acc; c.font = `700 150px ${HFONT}`; c.textAlign = 'center'; c.fillText(`${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`, p.W / 2, y + 170);
    c.font = `600 30px ${FONT}`; c.fillStyle = C.ink; c.fillText(T.phase === 'pause' ? 'Pause' : 'Travail', p.W / 2, y + 220); c.textAlign = 'left'; y += 250;
    p.row(X, y, W, 76, [[T.running ? 'Pause' : 'Démarrer', () => { T.running = !T.running; T.last = 0; p.draw(); }, 'acc'], ['Recommencer', () => { T.running = false; T.phase = 'travail'; T.left = T.work * 60; p.draw(); }], ['Passer', () => { T.left = 0.01; T.running = true; }]], 12, 25); y += 92;
    p.label('Rythme travail / pause', X, y + 26, 22, C.ink, 700); y += 40;
    p.row(X, y, W, 58, [[25, 5], [50, 10], [90, 15]].map(([a, b]) => [`${a} / ${b} min`, () => { T.work = a; T.rest = b; T.phase = 'travail'; T.left = a * 60; T.running = false; p.draw(); }, T.work === a && T.rest === b ? 'on' : null]), 10, 22); y += 68;
    p.row(X, y, W, 58, [['Travail − 5', () => { T.work = Math.max(5, T.work - 5); if (!T.running && T.phase === 'travail') T.left = T.work * 60; p.draw(); }], ['Travail + 5', () => { T.work = Math.min(180, T.work + 5); if (!T.running && T.phase === 'travail') T.left = T.work * 60; p.draw(); }], ['Pause − 1', () => { T.rest = Math.max(1, T.rest - 1); p.draw(); }], ['Pause + 1', () => { T.rest = Math.min(60, T.rest + 1); p.draw(); }]], 8, 20); y += 76;
    p.label(`Actuel : ${T.work} min de travail, ${T.rest} min de pause · ${T.cycles} séance(s) terminée(s) aujourd’hui`, X, y + 20, 20, C.mute, 400, W);
    p.label('Le temps restant s’affiche aussi dans le dock, même fenêtre fermée.', X, y + 54, 20, C.mute, 400, W);
  }
} });

/* ---------- Aide ---------- */
const HELP = [
  ['Les gestes', "• Viser : le rayon part de la manette ou de la main.\n• Cliquer : gâchette, ou pincer le pouce et l'index.\n• Déplacer une fenêtre : vise sa barre de titre (les petits points) et garde la gâchette ou le pincement, puis bouge la main. Avec une manette, le bouton de prise (sur le côté) saisit aussi une fenêtre par n'importe où.\n• Rapprocher ou éloigner ce que tu tiens : joystick haut/bas. L'agrandir : joystick gauche/droite.\n• Étirer : saisis le même objet avec les deux mains et écarte-les.\n• Redimensionner une fenêtre : tire son coin en bas à droite.\n• Défiler : joystick haut/bas en visant une fenêtre.\n• Tourner sur toi-même : joystick gauche/droite sans rien viser (réglable)."],
  ['Organiser ton espace', "• Le dock, sous ton regard, ouvre et ferme chaque fenêtre.\n• « Devant », dans la barre de titre, ramène une fenêtre devant toi.\n• « Recentrer » place tout l'espace devant toi, à la bonne hauteur ; « Ranger » remet la disposition par défaut.\n• Chaque projet retient ses fenêtres et leur place. Crée un projet par sujet ou par travail : Projets → Nouveau projet.\n• Lieux : choisis où tu travailles (bureau, forêt, plage, nuit étoilée, studio)."],
  ['Parler pour écrire', "• Chaque champ de texte a un bouton micro au bout : appuie dessus et parle, le texte s'écrit tout seul. Le clavier virtuel a aussi « 🎤 Parler ».\n• Raccourcis : maintiens le bouton B ou Y de la manette pendant que tu parles (comme un talkie-walkie). À l'ordinateur : touche F2.\n• Sans champ choisi, la dictée écrit dans la note ouverte.\n• Ponctuation à dire : « virgule », « point », « point d'interrogation », « deux points », « à la ligne », « nouveau paragraphe », « ouvre la parenthèse »…\n• Commandes : « efface ça » (dernier morceau), « efface le dernier mot », « efface tout », « valider » (lance une recherche ou envoie une question), « arrête la dictée ».\n• Dans le navigateur du Quest : le bouton micro ouvre le clavier du casque ; appuie sur son micro 🎤 et parle, puis « Terminé ». La ponctuation et les commandes vocales ci-dessus ne marchent alors pas (le Quest met lui-même la ponctuation).\n• Avec Chrome ou Edge sur l'ordinateur, la dictée est directe ; elle a besoin d'Internet et le navigateur demande l'accès au micro la première fois."],
  ['Apprendre', "• Cours : change de cours dans la Bibliothèque, ou crée-en un avec Claude à partir d'un sujet, de ta note ou d'une page web.\n• Plan, Explication, Illustration, Exercices : le cours ouvert. Saisis l'illustration 3D pour la regarder de près ; « Détacher » la laisse où tu la poses.\n• Assistant : pose une question au clavier, demande un exemple, une fiche, des questions, la vérification de ta note ou l'analyse d'un jeu de données.\n• Notes : écris au clavier virtuel ; les boutons « → Notes » y ajoutent des extraits. Exporte en Markdown."],
  ['Chercher et explorer', "• Lecteur web : Wikipédia (français et anglais), articles scientifiques (OpenAlex), adresses web, et recherche sur Internet par Claude.\n• Suis les liens d'un article, garde des favoris, envoie un extrait dans tes notes, crée un cours à partir de la page.\n• Les tableaux d'une page s'importent dans Données en un clic.\n• Un vrai navigateur ne peut pas s'afficher dans la VR immersive : « Ouvrir hors VR » ouvre la page dans le navigateur du casque."],
  ['Données et graphiques', "• Données : simule des lois (normale, exponentielle, binomiale, Poisson, dés, TCL…), importe des CSV/JSON (Menu ou URL) ou les tableaux du web.\n• Tableau, statistiques, aperçu, colonnes calculées par formule (ex. x^2, phi(x)).\n• Histogramme 3D, nuage 2D ou 3D, barres : le graphique apparaît à côté de toi. Saisis-le, tourne-le, étire-le à deux mains.\n• Graphiques : change le type, les colonnes, les classes, les couleurs, la courbe normale ou la droite de régression ; exporte en PNG.\n• Change les paramètres d'une simulation et « Mettre à jour » : le graphique se transforme."],
];
let helpPage = 0;
wm.register('help', { title: 'Aide', w: 1.15, h: 1.1, render(c, p) {
  let y = p.cy; p.row(30, y, p.W - 60, 56, HELP.map((h, i) => [h[0], () => { helpPage = i; p.draw(); }, helpPage === i ? 'on' : null]), 8, 18); y += 76;
  c.font = `400 25px ${FONT}`; c.fillStyle = C.ink; wrap(c, HELP[helpPage][1], p.W - 80).forEach((s, k) => c.fillText(s, 40, y + 30 + k * 36));
} });
