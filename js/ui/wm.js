// Gestionnaire de fenêtres : création à la demande, ouverture, placement, disposition sauvegardée
import * as THREE from '../../lib/three.module.js';
import { app } from '../core/app.js';
import { Win } from './win.js';
import { headPos, headDir } from '../three/scene.js';

const defs = {};
const v = new THREE.Vector3(), d = new THREE.Vector3(), hp = new THREE.Vector3();

// Disposition par défaut : arc autour de l'utilisateur (angle en degrés, distance, décalage vertical)
export const DEFAULT_OPEN = ['plan', 'explain', 'illus', 'quiz', 'assistant'];

export const wm = {
  wins: {},
  defs,
  register(id, def) { defs[id] = def; },
  get(id) {
    if (!this.wins[id]) {
      const def = defs[id]; if (!def) return null;
      const s = app.settings.uiScale || 1;
      const w = new Win(id, def); w.root.scale.setScalar(def.chrome === false ? 1 : s);
      this.wins[id] = w; def.init?.(w);
    }
    return this.wins[id];
  },
  isOpen(id) { return !!(this.wins[id] && this.wins[id].isOpen); },
  open(id, { front = false } = {}) {
    const w = this.get(id); if (!w) return null;
    if (!w.isOpen) {
      if (front || !w.placed) { if (defs[id].place && !front) this.placeDefault(id); else this.front(id); }
      w.root.visible = true; defs[id].onOpen?.(w); w.draw(); app.emit('wins'); app.emit('dirty');
    } else if (front) this.front(id);
    return w;
  },
  close(id) { const w = this.wins[id]; if (!w || !w.isOpen) return; w.root.visible = false; defs[id].onClose?.(w); if (app.focus && app.focus.win === w) app.input?.blur(); app.emit('wins'); app.emit('dirty'); },
  toggle(id) { this.isOpen(id) ? this.close(id) : this.open(id, { front: !defs[id].place }); },
  placeDefault(id) {
    const w = this.get(id), p = defs[id].place; if (!p) return this.front(id);
    const h = app.settings.height, a = p.ang * Math.PI / 180, dist = p.dist * (app.settings.dist || 1);
    w.root.position.set(Math.sin(a) * dist, h + (p.dy || 0), -Math.cos(a) * dist);
    v.set(0, h + (p.dy || 0) + (p.look || 0), 0); app.world.localToWorld(v); w.root.lookAt(v);
    if (p.tilt) w.root.rotateX(p.tilt);
    w.placed = true;
  },
  // Place la fenêtre devant le regard
  front(id, dist = 1.4) {
    const w = this.get(id); headPos(hp); headDir(d);
    d.y = Math.max(-0.45, Math.min(0.35, d.y)); d.normalize();
    const lift = app.inXR() ? 0 : 0.1;
    const R = dist * (app.settings.dist || 1) * Math.max(1, w.root.scale.x * 0.9);
    // cherche une place libre autour du regard (0°, ±28°, ±56°…)
    const others = Object.values(this.wins).filter(o => o !== w && o.isOpen && o.id !== 'dock').map(o => o.root.getWorldPosition(new THREE.Vector3()));
    for (const a of [0, 28, -28, 56, -56, 84, -84, 0]) {
      const dd = d.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a * Math.PI / 180);
      v.copy(hp).addScaledVector(dd, R);
      if (!others.some(o => o.distanceTo(v) < 0.75)) break;
    }
    v.y += lift;
    // le bas de la fenêtre doit rester au-dessus du dock (sinon les boutons du bas sont cachés)
    const hd = Math.hypot(v.x - hp.x, v.z - hp.z), half = w.h * w.root.scale.y * app.world.scale.y / 2;
    v.y = Math.max(v.y, hp.y - (app.inXR() ? 0.3 : 0.2) * hd + half);
    w.root.position.copy(app.world.worldToLocal(v.clone()));
    w.root.lookAt(hp); w.placed = true; app.emit('dirty');
  },
  serialize() {
    const o = {};
    for (const [id, w] of Object.entries(this.wins)) if (w.placed) o[id] = { o: w.isOpen, p: w.root.position.toArray().map(n => +n.toFixed(4)), q: w.root.quaternion.toArray().map(n => +n.toFixed(5)), s: +w.root.scale.x.toFixed(3) };
    return o;
  },
  restore(layout) {
    for (const w of Object.values(this.wins)) w.root.visible = false;
    if (!layout) { this.resetLayout(); return; }
    for (const [id, L] of Object.entries(layout)) {
      if (!defs[id] || defs[id].persist === false) continue; const w = this.get(id);
      w.root.position.fromArray(L.p); w.root.quaternion.fromArray(L.q); w.root.scale.setScalar(L.s || 1); w.placed = true;
      if (L.o) { w.root.visible = true; defs[id].onOpen?.(w); w.draw(); }
    }
    for (const id of Object.keys(defs)) if (defs[id].always) this.open(id);
    app.emit('wins');
  },
  resetLayout() {
    for (const w of Object.values(this.wins)) { if (!defs[w.id].always) w.root.visible = false; w.placed = false; w.root.scale.setScalar(defs[w.id].chrome === false ? 1 : (app.settings.uiScale || 1)); }
    for (const id of Object.keys(defs)) if (defs[id].always) { this.placeDefault(id); this.open(id); }
    for (const id of DEFAULT_OPEN) { this.placeDefault(id); this.open(id); }
    app.emit('wins'); app.emit('dirty');
  },
  // Monter / baisser toute l'interface
  shiftHeight(dy) { for (const w of Object.values(this.wins)) w.root.position.y += dy; app.emit('dirty'); },
  setScaleAll(s) { for (const w of Object.values(this.wins)) if (defs[w.id].chrome !== false) w.root.scale.setScalar(s); app.emit('dirty'); },
  redraw(ids) { for (const w of Object.values(this.wins)) if (!ids || ids.includes(w.id)) w.draw(); },
  flush() { let n = 0; for (const w of Object.values(this.wins)) if (w.dirty && w.isOpen && n < 5) { w.paint(); n++; } },
};
app.wm = wm;
