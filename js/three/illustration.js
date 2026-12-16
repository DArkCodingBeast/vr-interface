// Illustration 3D de la partie ouverte : objets décrits par le cours, saisissable et étirable
import * as THREE from '../../lib/three.module.js';
import { app } from '../core/app.js';
import { cs } from '../content/courses.js';
import { FONT, rr } from '../ui/win.js';

export function labelSprite(text, { size = 0.16, bg = 'rgba(11,23,22,0.85)', color = '#e9f4f1' } = {}) {
  const cv = document.createElement('canvas'), c = cv.getContext('2d'); c.font = `600 44px ${FONT}`;
  const w = Math.ceil(c.measureText(text).width) + 40; cv.width = w; cv.height = 72;
  c.font = `600 44px ${FONT}`; rr(c, 0, 0, w, 72, 20); c.fillStyle = bg; c.fill(); c.fillStyle = color; c.textBaseline = 'middle'; c.fillText(text, 20, 38);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, depthWrite: false, toneMapped: false })); s.scale.set(w / 72 * size, size, 1); s.renderOrder = 5; return s;
}
const num = (n, d) => Number.isFinite(+n) ? +n : d;
const v3 = a => new THREE.Vector3(...(Array.isArray(a) ? [0, 1, 2].map(i => num(a[i], 0)) : [0, 0, 0])).clampScalar(-1.5, 1.5);

export const illus = { holder: null, group: null, spin: true };

export function buildObjects(group, objects) {
  group.clear();
  for (const o of objects || []) {
    if (!o) continue;
    const col = new THREE.Color(/^#[0-9a-f]{6}$/i.test(o.color) ? o.color : '#cfe8e4');
    const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.55, metalness: 0.05, emissive: o.glow ? col : '#000', emissiveIntensity: o.glow ? 0.7 : 0 });
    let m, top = new THREE.Vector3();
    if (o.shape === 'arrow') {
      const a = v3(o.from), b = v3(o.to), d = b.clone().sub(a), L = d.length(); if (L < 0.01) continue; m = new THREE.Group();
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, L * 0.8, 12), mat); sh.position.y = L * 0.4;
      const hd = new THREE.Mesh(new THREE.ConeGeometry(0.07, L * 0.2, 16), mat); hd.position.y = L * 0.9; m.add(sh, hd);
      m.position.copy(a); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); top = a.clone().lerp(v3(o.to), 0.5).add(new THREE.Vector3(0, 0.15, 0));
    } else {
      const s = Math.min(Math.max(num(o.size, 0.2), 0.001), 1.6), r = s / 2;
      const D = Array.isArray(o.dims) ? [0, 1, 2].map(i => Math.min(Math.max(num(o.dims[i], s), 0.005), 2.2)) : null;
      const g = { sphere: () => new THREE.SphereGeometry(r, 40, 24), box: () => D ? new THREE.BoxGeometry(...D) : new THREE.BoxGeometry(s, s, s),
        cylinder: () => D ? new THREE.CylinderGeometry(D[0] / 2, D[0] / 2, D[1], 24) : new THREE.CylinderGeometry(r, r, s, 32),
        cone: () => new THREE.ConeGeometry(r, s, 32), torus: () => new THREE.TorusGeometry(r, Math.max(0.012, r * 0.04), 12, 96) }[o.shape] || (() => new THREE.SphereGeometry(r, 32, 16));
      m = new THREE.Mesh(g(), mat); m.position.copy(v3(o.pos));
      if (Array.isArray(o.rot)) m.rotation.set(...[0, 1, 2].map(i => num(o.rot[i], 0) * Math.PI / 180));
      const half = D ? D[1] / 2 : (o.shape === 'torus' ? 0 : r);
      top = m.position.clone().add(new THREE.Vector3(0, half + 0.14, 0));
      if (s < 0.01 && !D) { m.visible = false; top = m.position.clone(); }
    }
    group.add(m);
    if (o.label) { const sp = labelSprite(String(o.label).slice(0, 48)); sp.position.copy(top); group.add(sp); }
    if (o.glow) { const l = new THREE.PointLight(col, 1.2, 3); l.position.copy(m.position); group.add(l); }
  }
}

export function initIllustration() {
  const holder = new THREE.Group(); holder.name = 'illustration'; app.world.add(holder);
  const group = new THREE.Group(); group.scale.setScalar(0.32); holder.add(group);
  const hit = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshBasicMaterial({ visible: false }));
  hit.userData.root = holder; holder.add(hit); holder.userData.hit = hit; holder.userData.scaleLimits = [0.3, 6];
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.004, 8, 80), new THREE.MeshBasicMaterial({ color: '#ff7a59', transparent: true, opacity: 0.0, depthWrite: false })); ring.visible = false;
  ring.rotation.x = Math.PI / 2; ring.position.y = -0.3; holder.add(ring);
  holder.userData.onHover = on => { ring.visible = on; ring.material.opacity = 0.8; };
  holder.userData.onGrab = () => { ring.visible = true; ring.material.opacity = 1; illus.detached = true; app.wm.wins.illus?.draw(); };
  holder.userData.onRelease = () => { ring.visible = false; };
  app.grabbables.push(holder);
  Object.assign(illus, { holder, group });
  app.onFrame(dt => { if (app.settings.spin) group.rotation.y += dt * (app.settings.spinSpeed || 0.25); });
  rebuild();
  app.on('course', rebuild); app.on('section', rebuild);
}
export function rebuild() { const s = cs.course.sections[cs.st.sec]; buildObjects(illus.group, s && s.scene.objects); illus.group.rotation.set(0, 0, 0); }
export function placeIllustration(win) {
  // l'illustration flotte juste devant la fenêtre Illustration
  if (!win) return; const h = illus.holder;
  h.position.copy(win.root.position); h.quaternion.copy(win.root.quaternion); h.translateZ(0.35 * win.root.scale.x); h.translateY(0.12 * win.root.scale.x);
  h.scale.setScalar(win.root.scale.x);
}
