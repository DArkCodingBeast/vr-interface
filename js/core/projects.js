// Projets : chaque projet garde ses fenêtres, données, graphiques, notes, favoris et son lieu
import { store, uid } from './store.js';
import { app } from './app.js';

const INDEX = 'vrw.projects', CUR = 'vrw.currentProject';
export const projectList = () => store.get(INDEX, []);

export function blankProject(name = 'Mon projet') {
  return { id: uid('p'), name, created: Date.now(), updated: Date.now(), courseId: null, layout: null, datasets: [], charts: [], notes: [], bookmarks: [], env: null, selDs: null, selChart: null, selNote: null };
}
function normalize(p) { const b = blankProject(p.name || 'Projet'); return { ...b, ...p, datasets: p.datasets || [], charts: p.charts || [], notes: p.notes || [], bookmarks: p.bookmarks || [] }; }

export function saveProject(p = app.project) {
  if (!p) return; p.updated = Date.now();
  const ok = store.set('vrw.p.' + p.id, p);
  const list = projectList().filter(x => x.id !== p.id); list.unshift({ id: p.id, name: p.name, updated: p.updated });
  store.set(INDEX, list); store.set(CUR, p.id);
  if (!ok) app.toast('Mémoire du navigateur pleine : supprime des jeux de données ou exporte le projet.', 6000);
  return ok;
}
export function loadProject(id) { const p = store.get('vrw.p.' + id, null); return p ? normalize(p) : null; }

export function openInitialProject() {
  let p = loadProject(store.get(CUR, '')) || (projectList()[0] && loadProject(projectList()[0].id));
  if (!p) { p = blankProject('Mon premier projet'); p.notes.push({ id: uid('n'), title: 'Bienvenue', text: "Bienvenue dans ton espace de travail VR.\nCrée des notes ici avec le clavier virtuel. Les boutons « → Notes » de l'assistant, du lecteur web et de la calculatrice ajoutent du texte à la note ouverte.", updated: Date.now() }); p.selNote = p.notes[0].id; saveProject(p); }
  return p;
}

export function switchProject(p) {
  if (app.project) { app.project.layout = app.wm?.serialize(); saveProject(app.project); }
  app.project = normalize(p); saveProject(app.project); app.emit('project');
}
export function newProject(name) { switchProject(blankProject(name || `Projet ${projectList().length + 1}`)); }
export function duplicateProject() {
  const p = JSON.parse(JSON.stringify(app.project)); p.layout = app.wm?.serialize(); p.id = uid('p'); p.name = p.name + ' (copie)'; p.created = Date.now(); switchProject(p);
}
export function deleteProject(id) {
  store.del('vrw.p.' + id); store.set(INDEX, projectList().filter(x => x.id !== id));
  if (app.project && app.project.id === id) { const next = projectList()[0]; app.project = null; switchProject(next ? loadProject(next.id) : blankProject('Mon projet')); }
  else app.emit('projects');
}
export function exportProject() { const p = JSON.parse(JSON.stringify(app.project)); p.layout = app.wm?.serialize(); return JSON.stringify({ format: 'espace-vr-projet', version: 1, project: p }, null, 1); }
export function importProject(text) {
  const j = JSON.parse(text); const p = j.project || j; if (!p || !p.name) throw new Error("ce fichier n'est pas un projet");
  p.id = uid('p'); switchProject(p); return p;
}

let timer = null;
app.on('dirty', () => { clearTimeout(timer); timer = setTimeout(() => { if (app.project) { app.project.layout = app.wm?.serialize(); saveProject(); } }, 800); });
addEventListener('beforeunload', () => { if (app.project) { app.project.layout = app.wm?.serialize(); saveProject(); } });
