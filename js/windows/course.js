// Fenêtres du cours : Plan, Explication, Illustration, Exercices, Assistant
import { app } from '../core/app.js';
import { md2txt } from '../core/text.js';
import { claude, parseJSON, claudeError } from '../core/claude.js';
import { cs, queue, goSection, markDone, nextQuestion, answer, addQuestions, saveLibrary, library, SCENE_SPEC, saveState } from '../content/courses.js';
import { C, FONT, TS, rich, wrap } from '../ui/win.js';
import { illus, buildObjects, placeIllustration } from '../three/illustration.js';
import { appendToNote } from './notes.js';
import { webContext } from './web.js';
import { dataContext } from './data.js';

const { wm } = app;

/* ---------- Plan ---------- */
wm.register('plan', { title: 'Plan du cours', w: 0.9, h: 1.1, place: { ang: -76, dist: 2 }, render(c, p) {
  const { course, st } = cs; let y = p.heading(course.title, 'Cours ouvert') + 18;
  const PER = 7, pages = Math.ceil(course.sections.length / PER); st.planPage = Math.min(st.planPage || 0, pages - 1); const from = st.planPage * PER;
  course.sections.slice(from, from + PER).forEach((s, k) => { const i = from + k, done = st.done.includes(i);
    p.btn(36, y, p.W - 72, 70, (done ? '✓  ' : `${i + 1}.  `) + s.title, () => goSection(i), i === st.sec ? 'on' : null, 24, { align: 'left' }); y += 78; });
  if (pages > 1) p.row(36, y + 2, p.W - 72, 60, [['◀ Précédentes', () => { st.planPage = Math.max(0, st.planPage - 1); p.draw(); }], [`Suivantes ▶ (${st.planPage + 1}/${pages})`, () => { st.planPage = (st.planPage + 1) % pages; p.draw(); }]]);
  const pct = Math.round(100 * st.score / Math.max(1, st.answered)), by = p.H - 190;
  p.label(`${st.done.length}/${course.sections.length} parties vues · ${st.answered} réponses · ${pct} % justes`, 40, by - 30, 23);
  c.beginPath(); c.roundRect(40, by - 16, p.W - 80, 12, 6); c.fillStyle = C.btn; c.fill();
  c.beginPath(); c.roundRect(40, by - 16, Math.max(12, (p.W - 80) * st.done.length / course.sections.length), 12, 6); c.fillStyle = C.acc; c.fill();
  p.row(36, by + 10, p.W - 72, 70, [['Changer de cours', () => wm.open('library', { front: true })], ['Fiche → Notes', () => { const s = course.sections[st.sec]; appendToNote(`${course.title} · ${s.title}`, s.keyPoints.map(k => '• ' + k).join('\n')); }]], 14, 23);
  p.row(36, by + 92, p.W - 72, 64, [['Exercices', () => wm.open('quiz')], ['Illustration', () => wm.open('illus')], ['Assistant', () => wm.open('assistant')]], 12, 22);
} });

/* ---------- Explication ---------- */
let speaking = false;
function speak(text) {
  if (!('speechSynthesis' in window)) return app.toast("La lecture à voix haute n'est pas disponible dans ce navigateur.");
  if (speaking) { speechSynthesis.cancel(); speaking = false; return; }
  const u = new SpeechSynthesisUtterance(text); u.lang = 'fr-FR'; u.rate = 1; u.onend = () => { speaking = false; wm.get('explain').draw(); };
  speechSynthesis.speak(u); speaking = true;
}
wm.register('explain', { title: 'Explication', w: 1.2, h: 1.1, place: { ang: -38, dist: 2 }, scrollKey: 'main', render(c, p) {
  const { course, st } = cs; const s = course.sections[st.sec];
  let y = p.heading(s.title, `Partie ${st.sec + 1}/${course.sections.length}`) + 14;
  const items = [{ t: s.explanation, font: `400 ${TS(29)}px ${FONT}`, color: C.ink, lh: TS(41) }];
  if (s.keyPoints.length) { items.push({ t: ' ', font: `400 16px ${FONT}`, color: C.ink }, { t: 'À retenir', font: `700 ${TS(29)}px ${FONT}`, color: C.acc }); s.keyPoints.forEach(k => items.push({ t: '•  ' + k, font: `600 ${TS(28)}px ${FONT}`, color: C.ice, lh: TS(39) })); }
  p.scroll.main = st.scroll; p.scrollText(rich(c, items, p.W - 110), 44, y, p.H - 200, 'main'); st.scroll = p.scroll.main;
  p.row(30, p.H - 186, p.W - 60, 64, [['▲', () => p.scrollBy(-5)], ['▼', () => p.scrollBy(5)], [speaking ? '■ Stop' : 'Lire à voix haute', () => speak(s.title + '. ' + s.explanation + ' À retenir : ' + s.keyPoints.join('. ')), speaking ? 'on' : null], ['→ Notes', () => appendToNote(s.title, s.explanation + '\n\nÀ retenir :\n' + s.keyPoints.map(k => '• ' + k).join('\n'))]], 12, 22);
  p.row(30, p.H - 110, p.W - 60, 78, [['◀ Partie', () => goSection(st.sec - 1), null, { disabled: st.sec === 0 }], ['Demander à l’assistant', () => { wm.open('assistant'); }], ['Partie ▶', () => { markDone(st.sec); goSection(Math.min(st.sec + 1, course.sections.length - 1)); }, 'acc']], 14, 25);
}, onScroll(d, p) { cs.st.scroll = Math.max(0, (cs.st.scroll || 0) + d); p.scroll.main = cs.st.scroll; p.draw(); saveState(); } });

/* ---------- Illustration ---------- */
let regen = false;
wm.register('illus', { title: 'Illustration 3D', w: 1.2, h: 1.1, place: { ang: 0, dist: 2.3 }, render(c, p) {
  const s = cs.course.sections[cs.st.sec];
  if (!s.scene.objects.length) { c.fillStyle = C.mute; c.font = `400 26px ${FONT}`; wrap(c, "Pas d'illustration pour cette partie. Tu peux en faire créer une par Claude ci-dessous.", p.W - 96).forEach((t, i) => c.fillText(t, 48, 150 + i * 36)); }
  else if (illus.detached) { c.fillStyle = C.mute; c.font = `400 26px ${FONT}`; wrap(c, "L'illustration est détachée : elle reste où tu l'as posée. Saisis-la pour la déplacer, écarte les deux mains pour l'agrandir.", p.W - 96).forEach((t, i) => c.fillText(t, 48, 150 + i * 36)); }
  c.fillStyle = C.ink; c.font = `600 27px ${FONT}`; wrap(c, s.scene.caption || s.title, p.W - 96).slice(0, 2).forEach((t, i) => c.fillText(t, 48, p.H - 270 + i * 36));
  p.row(30, p.H - 196, p.W - 60, 68, [['↺', () => { illus.group.rotation.y -= 0.5; }], [app.settings.spin ? 'Pause' : 'Rotation', () => { app.settings.spin = !app.settings.spin; app.saveSettings(); p.draw(); }], ['↻', () => { illus.group.rotation.y += 0.5; }], ['− Petit', () => app.input.setScale(illus.holder, illus.holder.scale.x * 0.8)], ['+ Grand', () => app.input.setScale(illus.holder, illus.holder.scale.x * 1.25)]], 10, 23);
  p.row(30, p.H - 116, p.W - 60, 76, [[illus.detached ? 'Rattacher à la fenêtre' : 'Détacher', () => { illus.detached = !illus.detached; p.draw(); }], [regen ? 'Claude dessine…' : 'Nouvelle illustration (Claude)', regenScene, null, { disabled: regen || !claude.available }]], 14, 23);
}, onOpen() { illus.holder.visible = true; }, onClose() { if (!illus.detached) illus.holder.visible = false; } });

async function regenScene() {
  const s = cs.course.sections[cs.st.sec]; regen = true; wm.get('illus').draw();
  try {
    const r = await claude.ask(`Partie de cours : "${s.title}"\n${s.explanation}\nInvente une illustration 3D différente et plus parlante pour cette partie. ${SCENE_SPEC}\nRéponds UNIQUEMENT en JSON : {"caption":string,"objects":[2 à 14 objets]}`);
    const sc = parseJSON(r.text); if (!Array.isArray(sc.objects) || !sc.objects.length) throw new Error('illustration vide');
    s.scene = { caption: String(sc.caption || ''), objects: sc.objects.slice(0, 60) };
    if (!cs.course.builtin) { library[cs.course.id] = cs.course; saveLibrary(); }
    buildObjects(illus.group, s.scene.objects); app.toast('Nouvelle illustration prête.');
  } catch (e) { app.toast('Illustration : ' + claudeError(e)); }
  regen = false; wm.get('illus').draw();
}
app.onFrame(() => {
  if (!illus.holder) return; const w = wm.wins.illus;
  if (illus.detached) { illus.holder.visible = true; return; }
  illus.holder.visible = !!(w && w.isOpen); if (w && w.isOpen) placeIllustration(w);
});
app.on('illusGrab', () => {});

/* ---------- Exercices ---------- */
wm.register('quiz', { title: 'Exercices', w: 1.2, h: 1.1, place: { ang: 38, dist: 2 }, render(c, p) {
  const { course, st } = cs; const qq = queue(), idx = qq[0], q = course.quiz[idx];
  const W = p.W, maxW = W - 110;
  if (!q) { p.heading('Aucune question', 'Exercices'); return; }
  const tag = q.type === 'open' ? 'Question ouverte' : 'QCM';
  let y = p.heading(`Score : ${st.score}/${st.answered}`, `${tag} · partie ${q.section + 1} · ${qq.length} en attente` + (q.missed ? ' · raté dans Harness' : ''), q.missed ? C.acc : null) + 14;
  const bottom = p.H - 124, answered = st.picked !== null;
  if (q.type !== 'open' && !answered) {
    let fs = 30, ql, heights;
    for (fs of [30, 28, 26, 24, 22, 20]) { c.font = `600 ${fs}px ${FONT}`; ql = wrap(c, q.q, maxW); c.font = `600 ${fs - 2}px ${FONT}`;
      heights = q.choices.map((ch, i) => Math.max(70, wrap(c, `${'ABCDEFGH'[i]}.  ${ch}`, W - 80 - 36).slice(0, 3).length * (fs - 2) * 1.15 + 28));
      if (ql.length * fs * 1.35 + 16 + heights.reduce((a, b) => a + b + 12, 0) <= bottom - y) break; }
    c.font = `600 ${fs}px ${FONT}`; c.fillStyle = C.ink; ql.forEach((t, i) => c.fillText(t, 48, y + fs + i * fs * 1.35)); y += ql.length * fs * 1.35 + 22;
    q.choices.forEach((ch, i) => { if (y + heights[i] > bottom) return; p.btn(40, y, W - 80, heights[i], `${'ABCDEFGH'[i]}.  ${ch}`, () => answer(i), null, fs - 2, { align: 'left' }); y += heights[i] + 12; });
  } else if (q.type !== 'open') {
    const ok = st.picked === q.answer, L = 'ABCDEFGH';
    const items = [{ t: q.q, font: `600 26px ${FONT}`, color: C.mute, lh: 35 }, { t: ' ', font: `400 14px ${FONT}`, color: C.ink },
      { t: (ok ? '✓ Juste : ' : '✗ Ta réponse : ') + L[st.picked] + '.  ' + q.choices[st.picked], font: `700 28px ${FONT}`, color: ok ? C.good : C.warn }];
    if (!ok) items.push({ t: 'Bonne réponse : ' + L[q.answer] + '.  ' + q.choices[q.answer], font: `700 28px ${FONT}`, color: C.good });
    if (q.why) items.push({ t: ' ', font: `400 14px ${FONT}`, color: C.ink }, { t: q.why, font: `400 ${TS(27)}px ${FONT}`, color: C.ink, lh: TS(38) });
    p.scroll.q = st.qscroll; p.scrollText(rich(c, items, maxW), 48, y, bottom - 6, 'q'); st.qscroll = p.scroll.q;
  } else {
    const items = [{ t: q.q, font: `600 ${TS(29)}px ${FONT}`, color: C.ink, lh: TS(40) }];
    if (!st.revealed) items.push({ t: ' ', font: `400 14px ${FONT}`, color: C.ink }, { t: 'Réponds dans ta tête, à voix haute ou dans tes notes, puis vérifie.', font: `400 25px ${FONT}`, color: C.mute });
    else items.push({ t: ' ', font: `400 14px ${FONT}`, color: C.ink }, { t: q.answerText, font: `400 ${TS(28)}px ${FONT}`, color: C.ice, lh: TS(39) });
    const reserve = (st.revealed && !answered) || !st.revealed ? 104 : 0;
    p.scroll.q = st.qscroll; p.scrollText(rich(c, items, maxW), 48, y, bottom - reserve, 'q'); st.qscroll = p.scroll.q;
    const yb = bottom - reserve + 10;
    if (!st.revealed) p.btn(40, yb, W - 80, 84, 'Voir la réponse', () => { st.revealed = true; saveState(); p.draw(); }, 'acc');
    else if (!answered) p.row(40, yb, W - 80, 84, [['Je savais', () => answer(1), 'ok'], ['À revoir', () => answer(0), 'bad']], 20, 28);
  }
  const by = p.H - 108;
  p.row(30, by, p.W - 60, 76, [['▲', () => p.scrollBy(-4)], ['▼', () => p.scrollBy(4)], ['Voir la partie', () => { goSection(q.section); wm.open('explain'); }], ['→ Notes', () => appendToNote('Question', q.q + '\n→ ' + (q.type === 'open' ? q.answerText : q.choices[q.answer]) + (q.why ? '\n' + q.why : ''))], ['Suivante ▶', nextQuestion, 'acc']], 10, 23);
}, onScroll(d, p) { cs.st.qscroll = Math.max(0, (cs.st.qscroll || 0) + d); p.draw(); } });

/* ---------- Assistant ---------- */
const A = { text: '', busy: false, question: '', ctx: 'cours', sources: [] };
const idle = () => (cs.course.sources && cs.course.sources.length ? 'Sources du cours :\n' + cs.course.sources.map(x => '•  ' + x.title).join('\n') + '\n\n' : '') +
  (claude.available ? `${claude.label()} est prêt. Choisis une action, ou pose ta question avec le clavier. Le contexte envoyé : la partie ouverte, l'article web ouvert ou le jeu de données choisi.` : "Claude n'est pas disponible ici. Ouvre l'appli depuis claude.ai, ou ajoute ta propre clé API dans le Menu (hors du casque).");
const CTX = { cours: 'la partie du cours', web: "l'article web ouvert", donnees: 'le jeu de données choisi', notes: 'la note ouverte' };
function context() {
  const s = cs.course.sections[cs.st.sec];
  if (A.ctx === 'web') { const w = webContext(); if (w) return `Article web « ${w.title} » :\n${w.text.slice(0, 20000)}`; }
  if (A.ctx === 'donnees') { const d = dataContext(); if (d) return d; }
  if (A.ctx === 'notes') { const n = app.project.notes.find(n => n.id === app.project.selNote); if (n) return `Note « ${n.title} » :\n${n.text.slice(0, 20000)}`; }
  return `Cours : ${cs.course.title}\nPartie : ${s.title}\n${s.explanation}`;
}
export async function assist(kind) {
  if (A.busy) return; const p = wm.open('assistant'); const s = cs.course.sections[cs.st.sec];
  const prompts = { simple: 'Réexplique cela plus simplement, avec une analogie de la vie courante. 120 mots maximum.', example: 'Donne un exemple concret et détaillé, avec un calcul pas à pas si c’est pertinent. 150 mots maximum.',
    summary: 'Fais une fiche de révision : 5 puces très courtes, les formules et pièges à retenir.', check: 'Vérifie ce que j’ai écrit dans ma note : relève les erreurs et corrige-les, puis note ce qui est juste. Sois précis et bref.',
    analyse: 'Analyse ces données : ce qu’elles montrent, les statistiques utiles, un graphique pertinent à faire, et une question à creuser. 180 mots maximum.' };
  A.busy = true; A.scroll = 0; p.scroll.main = 0; A.text = kind === 'quiz' ? 'Claude prépare 3 nouvelles questions…' : 'Claude réfléchit…'; p.draw();
  try {
    if (kind === 'quiz') {
      const t = (await claude.ask(`Partie de cours : "${s.title}"\n${s.explanation}\nCrée 3 nouvelles questions de révision (2 QCM, 1 ouverte) différentes de : ${cs.course.quiz.filter(q => q.section === cs.st.sec).map(q => q.q.slice(0, 120)).join(' | ')}\nFormules en Unicode, jamais en LaTeX. Réponds UNIQUEMENT en JSON : {"quiz":[{"type":"mcq","q":string,"choices":[4 chaînes],"answer":0-3,"why":string}|{"type":"open","q":string,"answerText":string}]}. En français.`)).text;
      const add = (parseJSON(t).quiz || []).filter(q => q && q.q).map(q => ({ ...q, section: cs.st.sec, extra: true }));
      addQuestions(add); A.text = `${add.length} nouvelles questions ajoutées en tête de la fenêtre Exercices.`; wm.open('quiz');
    } else {
      const ask = kind === 'free' ? A.question : prompts[kind];
      const r = await claude.ask(`Contexte (${CTX[A.ctx]}) :\n${context()}\n\nDemande de l'étudiant : ${ask}\nRéponds en français, texte brut sans markdown, formules en Unicode (², ≤, √, λ, ∫), jamais en LaTeX.`,
        { web: kind === 'free' && A.webSearch, onText: ({ text }) => { A.text = md2txt(text); p.draw(); } });
      A.text = md2txt(r.text); A.sources = r.sources || []; A.lastQ = kind === 'free' ? A.question : prompts[kind];
      if (A.sources.length) A.text += '\n\nSources :\n' + A.sources.slice(0, 6).map(s => '• ' + s.title).join('\n');
    }
  } catch (e) { A.text = 'Impossible de joindre Claude : ' + claudeError(e); }
  A.busy = false; p.draw();
}
wm.register('assistant', { title: 'Assistant Claude', w: 1.0, h: 1.15, place: { ang: 76, dist: 2 }, render(c, p) {
  if (!A.text) A.text = idle();
  let y = p.cy + 6;
  p.label('Contexte :', 40, y + 36, 22);
  const keys = Object.keys(CTX); const bw = (p.W - 200 - 30) / 4;
  keys.forEach((k, i) => p.btn(160 + i * (bw + 10), y, bw, 54, { cours: 'Cours', web: 'Web', donnees: 'Données', notes: 'Note' }[k], () => { A.ctx = k; p.draw(); }, A.ctx === k ? 'on' : null, 21));
  y += 70;
  p.scroll.main = A.scroll || 0; p.scrollText(rich(c, [{ t: A.text, font: `400 ${TS(26)}px ${FONT}`, color: A.busy ? C.mute : C.ink, lh: TS(36) }], p.W - 100), 44, y, p.H - 420, 'main'); A.scroll = p.scroll.main;
  let by = p.H - 404;
  p.field(36, by, p.W - 72 - 170, 64, { key: 'q', get: () => A.question, set: v => { A.question = v; }, submit: () => A.question.trim() && assist('free'), placeholder: 'Pose ta question (vise ici pour écrire)' }, 24);
  p.btn(p.W - 36 - 160, by, 160, 64, 'Envoyer', () => A.question.trim() && assist('free'), 'acc', 24, { disabled: A.busy || !claude.available });
  by += 76;
  p.row(36, by, p.W - 72, 62, [['Plus simple', () => assist('simple')], ['Un exemple', () => assist('example')], ['Fiche', () => assist('summary')]], 10, 22);
  by += 72;
  p.row(36, by, p.W - 72, 62, [['3 questions', () => assist('quiz')], ['Vérifier ma note', () => { A.ctx = 'notes'; assist('check'); }], ['Analyser données', () => { A.ctx = 'donnees'; assist('analyse'); }]], 10, 22);
  by += 72;
  p.row(36, by, p.W - 72, 62, [[A.webSearch ? 'Recherche web : oui' : 'Recherche web : non', () => { A.webSearch = !A.webSearch; p.draw(); }, A.webSearch ? 'on' : null], ['→ Notes', () => appendToNote(A.lastQ ? 'Claude : ' + A.lastQ.slice(0, 50) : 'Assistant', A.text)], ['▲', () => p.scrollBy(-4)], ['▼', () => p.scrollBy(4)]], 10, 21);
}, onScroll(d, p) { A.scroll = Math.max(0, (A.scroll || 0) + d); p.draw(); } });
app.on('course', () => { A.text = ''; wm.redraw(); });
app.on('askAbout', k => { A.ctx = k; A.text = ''; wm.open('assistant', { front: true }); });
app.on('claude', () => { A.text = ''; wm.redraw(); });
app.on('section', () => wm.redraw(['plan', 'explain', 'illus', 'quiz']));
app.on('quiz', () => wm.redraw(['plan', 'quiz']));
