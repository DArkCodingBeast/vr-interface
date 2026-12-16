// Démarrage de l'espace de travail VR
import { app } from './core/app.js';
import './core/voice.js';
import { store, uid } from './core/store.js';
import { claude, claudeError } from './core/claude.js';
import { harnessBlocks, harnessQuestions, harnessTeaching, md2txt } from './core/text.js';
import { parseCSV, parseJSONData } from './core/data.js';
import { openInitialProject, importProject, saveProject } from './core/projects.js';
import { initScene } from './three/scene.js';
import { initInput } from './ui/input.js';
import { wm } from './ui/wm.js';
import { initPlaces, setPlace, PLACES, startAmbience } from './three/environments.js';
import { initIllustration } from './three/illustration.js';
import { syncCharts, clearCharts } from './three/charts.js';
import { cs, useCourse, generateCourse } from './content/courses.js';
import './windows/notes.js';
import './windows/web.js';
import './windows/data.js';
import './windows/charts.js';
import './windows/course.js';
import './windows/system.js';

const $ = id => document.getElementById(id);

initScene($('gl'));
initInput();
initPlaces();
initIllustration();
app.onFrame(() => wm.flush());

function loadProjectIntoSpace() {
  const p = app.project;
  if (p.courseId && p.courseId !== cs.course.id) useCourse(p.courseId); else if (!p.courseId) { p.courseId = cs.course.id; }
  setPlace(p.env || app.settings.env);
  clearCharts(); syncCharts();
  wm.restore(p.layout);
  wm.redraw(); $('projName').textContent = p.name; fillPlaces();
}
app.project = openInitialProject();
loadProjectIntoSpace();
app.on('project', loadProjectIntoSpace);
app.on('projects', () => { $('projName').textContent = app.project.name; });
app.on('course', () => { if (app.project.courseId !== cs.course.id) { app.project.courseId = cs.course.id; app.emit('dirty'); } wm.redraw(); });

/* ---------- Menu (hors casque) ---------- */
function setPos(stand) {
  $('seated').setAttribute('aria-pressed', !stand); $('standing').setAttribute('aria-pressed', stand);
  const target = stand ? 1.6 : 1.2, dy = target - app.settings.height; app.settings.standing = stand;
  if (Math.abs(dy) > 0.001) { app.settings.height = target; wm.shiftHeight(dy); } app.saveSettings();
}
$('seated').onclick = () => setPos(false); $('standing').onclick = () => setPos(true);
$('seated').setAttribute('aria-pressed', !app.settings.standing); $('standing').setAttribute('aria-pressed', !!app.settings.standing);
function fillPlaces() {
  const box = $('placeList'); box.textContent = '';
  for (const [k, pl] of Object.entries(PLACES)) { const b = document.createElement('button'); b.type = 'button'; b.textContent = pl.name; b.title = pl.desc; b.setAttribute('aria-pressed', app.settings.env === k); b.onclick = () => { setPlace(k); app.project.env = k; app.emit('dirty'); fillPlaces(); }; box.appendChild(b); }
}
app.on('place', fillPlaces);
$('menuBtn').onclick = () => { $('lobby').hidden = false; };
$('flat').onclick = () => { $('lobby').hidden = true; app.audioOK = true; startAmbience(); wm.redraw(); };

(async () => {
  if (!navigator.xr) { $('xrNote').textContent = "Ce navigateur n'a pas la VR (WebXR). Sur le Quest 3, ouvre cette page dans le navigateur du casque ; ici, utilise « Voir à l'écran »."; $('enterVR').disabled = true; return; }
  let ok = false; try { ok = await navigator.xr.isSessionSupported('immersive-vr'); } catch (e) { ok = false; }
  if (!ok) { $('enterVR').disabled = true; $('xrNote').textContent = "La VR immersive n'est pas disponible ici. Sur le Quest, la page doit être servie en https (ce sera réglé plus tard) ; ici, utilise « Voir à l'écran »."; }
  else $('xrNote').textContent = 'Casque détecté : appuie sur « Entrer en VR ».';
})();
$('enterVR').onclick = async () => {
  try {
    const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] });
    app.renderer.xr.setReferenceSpaceType('local-floor'); await app.renderer.xr.setSession(s); $('lobby').hidden = true; app.audioOK = true; startAmbience();
    s.addEventListener('end', () => { app.space.rotation.set(0, 0, 0); app.space.position.set(0, 0, 0); app.rig.position.set(0, 0, 0); app.rig.rotation.set(0, 0, 0); $('lobby').hidden = false; wm.redraw(); });
    setTimeout(() => { app.input.recenter(); wm.redraw(); }, 700);
  } catch (e) { $('xrNote').textContent = "Impossible d'entrer en VR : " + (e.message || e); }
};

/* ---------- Claude : état et clé API ---------- */
function claudeStatus() {
  $('claudeNote').textContent = claude.mode === 'claudeai' ? 'Claude est prêt, avec ton compte claude.ai. La première demande te demandera ton accord : fais-la ici, avant d’entrer dans le casque.'
    : claude.mode === 'apikey' ? 'Claude est prêt, avec ta clé API (enregistrée dans ce navigateur).' : "Claude n'est pas disponible : ajoute ta clé API ci-dessous, ou ouvre l'appli depuis claude.ai. Le reste de l'appli marche sans.";
  $('gen').disabled = !claude.available; $('delKey').disabled = !claude.hasKey();
  const lim = claude.limits; $('imgRow').hidden = !lim?.images; if (lim?.images) $('imgs').accept = lim.images.mediaTypes.join(',');
  $('web').disabled = !lim?.webSearch;
}
app.on('claude', claudeStatus); claude.ready.then(claudeStatus);
$('saveKey').onclick = async () => { const k = $('apiKey').value.trim(); if (!/^sk-ant-/.test(k)) { $('claudeNote').textContent = 'Cette clé ne ressemble pas à une clé Anthropic (elle commence par sk-ant-).'; return; } await claude.setKey(k); $('apiKey').value = ''; };
$('delKey').onclick = () => claude.setKey('');

/* ---------- Création de cours depuis le menu ---------- */
let docs = [];
const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
const loadScript = src => new Promise((res, rej) => { const e = document.createElement('script'); e.src = src; e.onload = res; e.onerror = () => rej(new Error('chargement impossible (connexion Internet ?)')); document.head.appendChild(e); });
async function pdfText(file) {
  if (!window.pdfjsLib) { await loadScript(PDFJS + 'pdf.min.js'); window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; }
  const pdf = await window.pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise; let out = '';
  for (let i = 1; i <= Math.min(pdf.numPages, 150); i++) { const tc = await (await pdf.getPage(i)).getTextContent(); out += `\n[page ${i}]\n` + tc.items.map(t => t.str + (t.hasEOL ? '\n' : ' ')).join(''); }
  return out;
}
function harnessMaterial(md) {
  const b = harnessBlocks(md); const qs = harnessQuestions(b); const lessons = harnessTeaching(b);
  if (!qs.length && !lessons.length) return null;
  const weak = qs.filter(q => q.missed).map(q => `- ${q.q.replace(/\s+/g, ' ').slice(0, 200)} (bonne réponse : ${q.choices[q.answer]})`);
  return `Leçons d'un professeur particulier :\n${lessons.map(l => '## ' + l.title + '\n' + md2txt(l.text)).join('\n\n')}\n\nPOINTS FAIBLES de l'étudiant (questions ratées) :\n${weak.join('\n')}`;
}
function showDocs() { $('clearDocs').hidden = !docs.length; $('docList').textContent = docs.length ? 'Sources ajoutées : ' + docs.map(d => `${d.name} (${d.kind}, ${Math.max(1, Math.round(d.text.length / 1000))} k caractères)`).join(' · ') : ''; }
$('clearDocs').onclick = () => { docs = []; showDocs(); };
$('docs').onchange = async () => {
  const files = [...$('docs').files]; $('docs').value = '';
  for (const f of files) {
    $('status').textContent = `Lecture de ${f.name}…`;
    try {
      if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') { const t = await pdfText(f); if (t.replace(/\[page \d+\]/g, '').trim().length < 50) throw new Error('aucun texte trouvé (PDF scanné ? ajoute plutôt des photos des pages)'); docs.push({ name: f.name, kind: 'PDF', text: t }); }
      else { const t = await f.text(); const h = harnessMaterial(t); docs.push(h ? { name: f.name, kind: 'session Harness', text: h } : { name: f.name, kind: 'texte', text: t }); }
      $('status').textContent = '';
    } catch (e) { $('status').textContent = `${f.name} : ${e.message || 'lecture impossible'}`; }
  }
  showDocs();
};
$('gen').onclick = async () => {
  $('gen').disabled = true;
  try {
    const c = await generateCourse({ topic: $('topic').value.trim(), level: $('level').value, notes: $('notes').value.trim(), sources: docs, images: [...$('imgs').files], web: $('web').checked && !$('web').disabled, onStatus: t => { $('status').textContent = t; } });
    $('status').textContent = `Prêt : « ${c.title} », ${c.sections.length} parties, ${c.quiz.length} questions.`;
  } catch (e) { $('status').textContent = 'Échec : ' + claudeError(e); }
  $('gen').disabled = !claude.available;
};

/* ---------- Imports ---------- */
$('dataFiles').onchange = async () => {
  const files = [...$('dataFiles').files]; $('dataFiles').value = ''; const done = [];
  for (const f of files) {
    try { const t = await f.text(); const name = f.name.replace(/\.(csv|tsv|txt|json)$/i, ''); const ds = /\.json$/i.test(f.name) ? parseJSONData(t, name) : parseCSV(t, name); app.project.datasets.push(ds); app.project.selDs = ds.id; done.push(`${f.name} (${ds.rows.length} lignes)`); }
    catch (e) { done.push(`${f.name} : ${e.message}`); }
  }
  app.emit('data'); saveProject(); $('importStatus').textContent = 'Données : ' + done.join(' · ');
};
$('noteFiles').onchange = async () => {
  const files = [...$('noteFiles').files]; $('noteFiles').value = '';
  for (const f of files) { const n = { id: uid('n'), title: f.name.replace(/\.(md|markdown|txt)$/i, ''), text: await f.text(), updated: Date.now() }; app.project.notes.unshift(n); app.project.selNote = n.id; }
  saveProject(); wm.wins.notes?.draw(); $('importStatus').textContent = `${files.length} note(s) importée(s).`;
};
$('projFile').onchange = async () => {
  const f = $('projFile').files[0]; $('projFile').value = ''; if (!f) return;
  try { const p = importProject(await f.text()); $('importStatus').textContent = `Projet « ${p.name} » importé et ouvert.`; } catch (e) { $('importStatus').textContent = 'Import du projet : ' + e.message; }
};

// polices chargées : redessiner les fenêtres
(document.fonts ? document.fonts.load('700 40px Sora').then(() => document.fonts.load('400 30px Inter')).catch(() => {}) : Promise.resolve()).finally(() => wm.redraw());
import { _test } from './ui/input.js';
import * as THREE from '../lib/three.module.js';
// Position à l'écran d'un bouton (pour les tests automatiques)
function screenOf(winId, label, nth = 0) {
  const w = wm.wins[winId]; if (!w) return null; w.paint(); const rs = w.regions.filter(r => label === undefined || r.label === label || r.kind === label || (typeof label === "string" && label.length > 6 && (r.label || "").startsWith(label))); const r = rs[nth]; if (!r) return null;
  const u = (r.x + r.w / 2) / w.W, v = 1 - (r.y + r.h / 2) / w.H; const p = new THREE.Vector3((u - 0.5) * w.w, (v - 0.5) * w.h, 0); w.mesh.localToWorld(p); p.project(app.camera);
  return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight };
}
window.__vr = { app, wm, _test, THREE, screenOf }; // pour les tests et le débogage
