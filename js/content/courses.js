// Bibliothèque de cours, progression, création de cours avec Claude
import { store } from '../core/store.js';
import { app } from '../core/app.js';
import { claude, parseJSON } from '../core/claude.js';
import { BUILTIN } from './builtin-courses.js';

// mêmes clés que la première version, pour garder les cours et la progression
export let library = store.get('vrs.library', {}) || {};
export const allCourses = () => [...BUILTIN, ...Object.values(library)];
const fresh = () => ({ sec: 0, scroll: 0, score: 0, answered: 0, done: [], picked: null, revealed: false, queue: null, review: [], qscroll: 0, planPage: 0 });
const withExtra = (c, s) => c.builtin && s.extra ? { ...c, quiz: [...c.quiz, ...s.extra] } : c;

export const cs = { course: null, st: null };

export function progressOf(c) { const s = store.get('vrs.st.' + c.id, null); return s ? { done: (s.done || []).length, total: c.sections.length, answered: s.answered || 0, score: s.score || 0 } : { done: 0, total: c.sections.length, answered: 0, score: 0 }; }
export function saveState() { store.set('vrs.st.' + cs.course.id, cs.st); store.set('vrs.current', cs.course.id); }
export function saveLibrary() { if (!store.set('vrs.library', library)) app.toast('Mémoire pleine : supprime un cours ou des données.'); }

export function useCourse(id, silent) {
  const c = allCourses().find(c => c.id === id) || BUILTIN[0];
  cs.st = Object.assign(fresh(), store.get('vrs.st.' + c.id, {}) || {});
  cs.course = withExtra(c, cs.st);
  saveState();
  if (app.project && app.project.courseId !== c.id) { app.project.courseId = c.id; app.emit('dirty'); }
  if (!silent) app.emit('course');
}
useCourse(store.get('vrs.current', BUILTIN[0].id), true);

export function queue() {
  const { course, st } = cs;
  if (!st.queue || !st.queue.length) {
    const idx = course.quiz.map((_, i) => i);
    st.queue = [...idx.filter(i => course.quiz[i].missed), ...idx.filter(i => !course.quiz[i].missed)];
  }
  st.queue = st.queue.filter(i => i < course.quiz.length);
  return st.queue;
}
export function goSection(i) {
  const { course, st } = cs; if (i < 0 || i >= course.sections.length) return;
  st.sec = i; st.scroll = 0; st.planPage = Math.floor(i / 6); saveState(); app.emit('section');
}
export function markDone(i) { if (!cs.st.done.includes(i)) cs.st.done.push(i); saveState(); }
export function nextQuestion() {
  const st = cs.st, qq = queue(); const cur = qq.shift();
  if (st.review.includes(cur)) { st.review = st.review.filter(x => x !== cur); qq.splice(Math.min(3, qq.length), 0, cur); }
  if (!qq.length) st.queue = null; st.picked = null; st.revealed = false; st.qscroll = 0; saveState(); app.emit('quiz');
}
export function answer(i) {
  const st = cs.st, idx = queue()[0], q = cs.course.quiz[idx];
  st.picked = i; st.answered++; st.qscroll = 0;
  if (q.type === 'open') { if (i === 1) st.score++; else st.review.push(idx); }
  else if (i === q.answer) st.score++; else st.review.push(idx);
  saveState(); app.emit('quiz');
}
export function resetProgress() { cs.st = Object.assign(fresh(), { extra: cs.st.extra }); saveState(); app.emit('course'); }

export function addCourse(c) { c.id = 'c' + Date.now(); library[c.id] = c; saveLibrary(); useCourse(c.id); return c; }
export function deleteCourse(id) { if (!library[id]) return; delete library[id]; saveLibrary(); store.del('vrs.st.' + id); if (cs.course.id === id) useCourse(BUILTIN[0].id); else app.emit('course'); }
export function addQuestions(qs) {
  const { course, st } = cs; const start = course.quiz.length;
  course.quiz.push(...qs);
  if (!course.builtin) { library[course.id] = course; saveLibrary(); } else st.extra = (st.extra || []).concat(qs);
  queue().splice(0, 0, ...qs.map((_, i) => start + i)); st.picked = null; st.revealed = false; st.qscroll = 0; saveState(); app.emit('quiz');
}

/* ---------- Création de cours avec Claude ---------- */
export const SCENE_SPEC = `Un objet de scène est {"shape":"sphere"|"box"|"cylinder"|"cone"|"torus","pos":[x,y,z],"size":nombre 0.05-1,"dims":[largeur,hauteur,profondeur] facultatif pour box,"color":"#rrggbb","label":texte court ou "","rot":[degX,degY,degZ] facultatif}
ou {"shape":"arrow","from":[x,y,z],"to":[x,y,z],"color":"#rrggbb","label":string}. Coordonnées entre -1 et 1, y vers le haut. Pour une courbe ou une loi, utilise des barres (box avec dims). La scène illustre concrètement la partie (schéma 3D simple, objets étiquetés). Écris les formules en Unicode (², ≤, √, λ, ∫…), jamais en LaTeX.`;
const SCHEMA = n => `Réponds UNIQUEMENT avec un objet JSON valide, sans texte autour, de la forme :
{"title":string,
 "sections":[{"title":string,"explanation":string (3 ou 4 paragraphes séparés par \\n, 600 à 1200 caractères),"keyPoints":[3 ou 4 phrases courtes],
   "scene":{"caption":string,"objects":[ 2 à 12 objets ]}}],
 "quiz":[ {"type":"mcq","section":index,"q":string,"choices":[4 chaînes courtes],"answer":index 0-3,"why":string courte}
        | {"type":"open","section":index,"q":string,"answerText":string courte} ]}
${SCENE_SPEC}
Fais ${n} (environ 2/3 QCM, 1/3 questions ouvertes), réparties sur toutes les parties. Tout en français, faits exacts.`;

function cleanSections(secs) {
  return secs.map(s => ({ title: String(s.title || ''), explanation: String(s.explanation || ''), keyPoints: (s.keyPoints || []).map(String).slice(0, 5),
    scene: { caption: String(s.scene?.caption || ''), objects: Array.isArray(s.scene?.objects) ? s.scene.objects.slice(0, 60) : [] } }));
}
export function validCourse(c) {
  if (!c || !Array.isArray(c.sections) || !c.sections.length) throw new Error('cours vide');
  c.title = String(c.title || 'Cours'); c.sections = cleanSections(c.sections);
  c.quiz = (c.quiz || []).filter(q => q && q.q && (q.type === 'open' ? q.answerText : Array.isArray(q.choices) && q.choices.length > 1))
    .map(q => ({ ...q, section: Math.min(Math.max(+q.section || 0, 0), c.sections.length - 1) }));
  if (!c.quiz.length) c.quiz = [{ type: 'open', section: 0, q: 'Résume la première partie avec tes mots.', answerText: c.sections[0].keyPoints.join(' · ') }];
  return c;
}

// sources : [{name, kind, text}] ; images : [File]
export async function generateCourse({ topic = '', level = 'Université', notes = '', sources = [], images = [], web = false, onStatus = () => {} }) {
  if (!topic && !notes && !sources.length && !images.length) throw new Error('Donne au moins un sujet, un document, une photo ou du texte.');
  if (web && !topic) throw new Error("Pour chercher sur Internet, écris le sujet : seul le sujet est envoyé à la recherche.");
  let found = [], research = '';
  if (web) {
    onStatus('Claude cherche sur Internet…');
    const r = await claude.ask(`Recherche sur Internet des informations fiables pour préparer un cours de niveau ${level} sur : ${topic}.
Rédige en français une synthèse de 800 à 1500 mots : notions clés dans l'ordre d'apprentissage, définitions, formules (en Unicode, pas en LaTeX), méthodes, exemples chiffrés, erreurs fréquentes. Indique entre crochets la source de chaque partie.`,
      { web: true, onText: ({ text }) => onStatus(`Claude cherche sur Internet… ${text.length} caractères`) });
    research = r.text; found = r.sources.filter(x => /^https?:\/\//.test(x.url)).slice(0, 12).map(x => ({ title: x.title.slice(0, 120), url: x.url }));
  }
  let budget = 110000; const part = (label, t) => { const c = t.slice(0, Math.max(0, budget)); budget -= c.length; return c ? `\n=== ${label} ===\n${c}\n` : ''; };
  const material = (notes ? part("Texte de l'étudiant", notes) : '') + sources.map(d => part(`Document « ${d.name} » (${d.kind})`, d.text)).join('') + (research ? part('Recherche Internet', research) : '');
  const p = `Tu crées un cours de révision pour un étudiant qui révise dans un casque de réalité virtuelle. Niveau : ${level}.
${topic ? `Sujet : ${topic}\n` : 'Déduis le sujet des sources.\n'}${material ? `SOURCES (sers-t'en comme matière première ; reste fidèle aux notations et aux méthodes du cours de l'étudiant) :\n${material}\n` : ''}${images.length ? 'Les images jointes sont des photos de pages de cours ou de notes de l\'étudiant : lis-les et utilise-les comme source.\n' : ''}
Règles : n'invente rien qui contredise les sources. Ne recopie PAS les questions des sources : crée des exercices nouveaux qui entraînent les mêmes méthodes, avec d'autres valeurs ou situations. Si une liste de POINTS FAIBLES est fournie, consacre-leur plus d'explications et d'exercices. Si les sources ne couvrent pas tout, complète avec des connaissances sûres.
${SCHEMA('4 à 8 parties et 12 à 18 questions')}`;
  onStatus('Claude prépare le cours…');
  const opt = { tier: 'complex', onText: ({ text }) => onStatus(`Claude écrit le cours… ${text.length} caractères reçus`) };
  if (images.length && claude.limits?.images) opt.images = images.slice(0, claude.limits.images.maxCount);
  const r = await claude.ask(p, opt);
  const c = validCourse(parseJSON(r.text));
  c.sources = [...sources.map(d => ({ title: d.name })), ...(images.length ? [{ title: `${images.length} photo(s) de cours` }] : []), ...found];
  return addCourse(c);
}
