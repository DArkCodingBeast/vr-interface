// Démarrage de l'espace de travail VR
import { app } from './core/app.js';
import './core/voice.js';
import { store, uid } from './core/store.js';
import { claude, claudeError } from './core/claude.js';
import { readFile } from './core/files.js';
import { basket, activeItems, addItem, clearBasket, sizeOf } from './content/basket.js';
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
import './windows/studio.js';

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
// Les documents ajoutés ici vont dans le panier du Studio (le même que dans le casque)
function showDocs() {
  const it = basket.items; $('clearDocs').hidden = !it.length;
  $('docList').textContent = it.length ? `Panier du Studio (${activeItems().length}/${it.length} choisies) : ` + it.map(d => `${d.on ? '' : '(exclue) '}${d.name} (${d.kind}, ${sizeOf(d)})`).join(' · ') : '';
}
app.on('basket', showDocs); showDocs();
$('clearDocs').onclick = () => clearBasket();
$('docs').onchange = async () => {
  const files = [...$('docs').files]; $('docs').value = '';
  for (const f of files) {
    $('status').textContent = `Lecture de ${f.name}…`;
    try { const src = await readFile(f); if (src.ds) { app.project.datasets.push(src.ds); app.emit('data'); saveProject(); } addItem(src); $('status').textContent = ''; }
    catch (e) { $('status').textContent = `${f.name} : ${e.message || 'lecture impossible'}`; }
  }
};
$('gen').onclick = async () => {
  $('gen').disabled = true;
  try {
    const items = activeItems();
    const c = await generateCourse({ topic: $('topic').value.trim(), level: $('level').value, notes: $('notes').value.trim(), sources: items.filter(x => !x.image), images: [...$('imgs').files, ...items.filter(x => x.image).map(x => x.image)], web: $('web').checked && !$('web').disabled, onStatus: t => { $('status').textContent = t; } });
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
