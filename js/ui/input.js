// Entrées : souris, manettes et mains (WebXR). Viser, cliquer, saisir, déplacer, étirer, défiler, tourner.
import * as THREE from '../../lib/three.module.js';
import { app, beep } from '../core/app.js';
import { headPos } from '../three/scene.js';

const ray = new THREE.Raycaster();
const tmpM = new THREE.Matrix4(), tmpV = new THREE.Vector3(), hp = new THREE.Vector3(), UPV = new THREE.Vector3(0, 1, 0);
const pointers = {};
let look = { yaw: 0, pitch: 0 }, mouseDrag = null;
app.grabbables = []; // objets 3D saisissables : root.userData.hit = maillage de collision

function makePointer(id, kind) {
  return { id, kind, origin: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1), mat: new THREE.Matrix4(), hit: null, press: null, grab: null, resize: null, active: kind === 'mouse', lastScroll: 0, snapReady: true };
}

function targets() {
  const t = [];
  for (const w of Object.values(app.wm.wins)) if (w.root.visible) t.push(w.mesh);
  for (const g of app.grabbables) if (g.userData.hit && visible(g)) t.push(g.userData.hit);
  return t;
}
function visible(o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }

function pick(P) {
  ray.set(P.origin, P.dir); ray.far = 30;
  const h = ray.intersectObjects(targets(), false)[0]; if (!h) return null;
  const win = h.object.userData.win;
  if (win) return { win, idx: win.hit(h.uv), point: h.point, distance: h.distance };
  return { obj: h.object.userData.root, point: h.point, distance: h.distance };
}

function setHover(P, h) {
  const prev = P.hit; P.hit = h;
  const pw = prev && prev.win, nw = h && h.win;
  if (pw && (pw !== nw)) pw.setHot(P.id, -1);
  if (nw) nw.setHot(P.id, h.idx);
  if (prev && prev.obj && (!h || prev.obj !== h.obj)) prev.obj.userData.onHover?.(false);
  if (h && h.obj && (!prev || prev.obj !== h.obj)) h.obj.userData.onHover?.(true);
}

/* ---------- Saisir / relâcher ---------- */
function startGrab(P, obj, o = {}) {
  const other = Object.values(pointers).find(q => q !== P && q.grab && q.grab.obj === obj && !q.grab.second);
  if (other && P.kind !== 'mouse') { P.grab = { obj, second: true, partner: other, d0: Math.max(0.05, P.origin.distanceTo(other.origin)), s0: obj.scale.x }; beep(880, 0.04); return; }
  obj.updateMatrixWorld(true);
  P.grab = { obj, face: !!o.face, rel: P.mat.clone().invert().multiply(obj.matrixWorld) };
  obj.userData.onGrab?.(); beep(520, 0.04);
}
function endGrab(P) {
  const g = P.grab; if (!g) return; P.grab = null;
  if (g.second) { g.partner.grab && rebase(g.partner); }
  else {
    const sec = Object.values(pointers).find(q => q.grab && q.grab.second && q.grab.partner === P);
    if (sec) { sec.grab = { obj: g.obj, face: g.face }; rebase(sec); }
    else g.obj.userData.onRelease?.();
  }
  app.emit('dirty');
}
function rebase(P) { P.grab.obj.updateMatrixWorld(true); P.grab.rel = P.mat.clone().invert().multiply(P.grab.obj.matrixWorld); }

function applyGrab(P) {
  const g = P.grab; if (!g || g.second) return;
  const obj = g.obj; const M = tmpM.copy(P.mat).multiply(g.rel);
  obj.parent.updateMatrixWorld(true);
  const local = obj.parent.matrixWorld.clone().invert().multiply(M);
  const s = obj.scale.x; local.decompose(obj.position, obj.quaternion, obj.scale); obj.scale.setScalar(s);
  if (g.face) obj.lookAt(headPos(hp));
  const sec = Object.values(pointers).find(q => q.grab && q.grab.second && q.grab.partner === P);
  if (sec) { const d = sec.origin.distanceTo(P.origin); setScale(obj, sec.grab.s0 * d / sec.grab.d0); }
}
function setScale(obj, s) { const lim = obj.userData.scaleLimits || [0.3, 3.5]; obj.scale.setScalar(Math.min(lim[1], Math.max(lim[0], s))); obj.userData.onScale?.(obj.scale.x); }
function push(P, dz) { const g = P.grab; if (!g || g.second) return; const cur = -g.rel.elements[14]; if (cur + dz < 0.15 || cur + dz > 12) return; g.rel.premultiply(tmpM.makeTranslation(0, 0, -dz)); }

/* ---------- Redimensionner une fenêtre ---------- */
function startResize(P, win, point) {
  const n = new THREE.Vector3(0, 0, 1).applyQuaternion(win.root.getWorldQuaternion(new THREE.Quaternion()));
  const c = win.root.getWorldPosition(new THREE.Vector3());
  P.resize = { win, plane: new THREE.Plane().setFromNormalAndCoplanarPoint(n, c), c, d0: Math.max(0.05, point.distanceTo(c)), s0: win.root.scale.x };
}
function applyResize(P) {
  const r = P.resize; ray.set(P.origin, P.dir); const p = ray.ray.intersectPlane(r.plane, tmpV); if (!p) return;
  r.win.root.scale.setScalar(Math.min(3, Math.max(0.35, r.s0 * p.distanceTo(r.c) / r.d0)));
}

/* ---------- Appui / relâchement ---------- */
function down(P) {
  const h = pick(P); setHover(P, h);
  if (!h) return false;
  if (h.win) {
    const r = h.win.regions[h.idx];
    if (!r) return P.kind === 'mouse' ? false : (startGrabHold(P, h), true);
    if (r.kind === 'move') startGrab(P, h.win.root, { face: true });
    else if (r.kind === 'resize') startResize(P, h.win, h.point);
    else P.press = { win: h.win, idx: h.idx };
    return true;
  }
  if (h.obj) { startGrab(P, h.obj, { face: !!h.obj.userData.face }); return true; }
  return false;
}
// Sur le fond d'une fenêtre, garder la gâchette 0,4 s saisit la fenêtre
function startGrabHold(P, h) { P.hold = { win: h.win, t: performance.now() }; }
function up(P) {
  P.hold = null;
  if (P.grab) endGrab(P);
  if (P.resize) { P.resize = null; app.emit('dirty'); }
  if (P.press) {
    const h = pick(P); const pr = P.press; P.press = null;
    if (h && h.win === pr.win && h.idx === pr.idx) {
      const r = pr.win.regions[pr.idx];
      if (r && r.kind === 'btn' && r.fn) { beep(); r.fn(P); pr.win.draw(); }
      else if (r && r.kind === 'field') { beep(760); focusField(r.field); }
    }
  }
}

/* ---------- Souris ---------- */
const ndc = new THREE.Vector2();
const mouse = pointers.mouse = makePointer('mouse', 'mouse');
function mouseRay(e) {
  const b = app.renderer.domElement.getBoundingClientRect();
  ndc.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1);
  ray.setFromCamera(ndc, app.camera);
  mouse.origin.copy(ray.ray.origin); mouse.dir.copy(ray.ray.direction);
  mouse.mat.lookAt(mouse.origin, tmpV.copy(mouse.origin).add(mouse.dir), UPV).setPosition(mouse.origin);
}
function initMouse(canvas) {
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    if (app.inXR()) return; mouseRay(e); canvas.setPointerCapture(e.pointerId);
    if (e.button === 2) { const h = pick(mouse); if (h && h.obj) mouse.rot = { obj: h.obj, x: e.clientX, y: e.clientY }; return; }
    if (!down(mouse)) mouseDrag = { x: e.clientX, y: e.clientY, yaw: look.yaw, pitch: look.pitch, moved: false };
  });
  canvas.addEventListener('pointermove', e => {
    if (app.inXR()) return; mouseRay(e);
    if (mouse.rot) { const r = mouse.rot; r.obj.rotateY((e.clientX - r.x) * 0.01); r.obj.rotateX((e.clientY - r.y) * 0.01); r.x = e.clientX; r.y = e.clientY; return; }
    if (mouseDrag) {
      const dx = e.clientX - mouseDrag.x, dy = e.clientY - mouseDrag.y; if (Math.abs(dx) + Math.abs(dy) > 5) mouseDrag.moved = true;
      if (mouseDrag.moved) { look.yaw = mouseDrag.yaw + dx * 0.005; look.pitch = Math.min(Math.max(mouseDrag.pitch + dy * 0.004, -1.3), 1.3); canvas.style.cursor = 'grabbing'; }
      return;
    }
    if (mouse.grab) applyGrab(mouse); else if (mouse.resize) applyResize(mouse);
    else { const h = pick(mouse); setHover(mouse, h); canvas.style.cursor = h && (h.obj || (h.win && h.idx >= 0)) ? (h.obj || ['move'].includes(h.win.regions[h.idx]?.kind) ? 'move' : h.win.regions[h.idx]?.kind === 'resize' ? 'nwse-resize' : 'pointer') : 'grab'; }
  });
  canvas.addEventListener('pointerup', e => {
    if (app.inXR()) return; mouseRay(e);
    if (mouse.rot) { mouse.rot = null; app.emit('dirty'); return; }
    if (mouseDrag) { mouseDrag = null; canvas.style.cursor = 'grab'; return; }
    up(mouse);
  });
  canvas.addEventListener('wheel', e => {
    e.preventDefault(); if (app.inXR()) return; mouseRay(e);
    const s = Math.sign(e.deltaY);
    if (mouse.grab) { push(mouse, -s * 0.12); applyGrab(mouse); return; }
    const h = pick(mouse);
    if (h && h.obj) { setScale(h.obj, h.obj.scale.x * (s > 0 ? 0.92 : 1.08)); app.emit('dirty'); return; }
    if (h && h.win && (e.ctrlKey || e.altKey)) { h.win.root.scale.setScalar(Math.min(3, Math.max(0.35, h.win.root.scale.x * (s > 0 ? 0.94 : 1.06)))); app.emit('dirty'); return; }
    if (h && h.win) h.win.scrollBy(s * 2);
  }, { passive: false });
}

/* ---------- Manettes et mains ---------- */
const handViz = [];
function initXR() {
  const r = app.renderer;
  [0, 1].forEach(n => {
    const c = r.xr.getController(n); app.rig.add(c);
    const P = pointers['c' + n] = makePointer('c' + n, 'xr'); P.ctrl = c; P.active = false;
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: app.settings.rayColor, transparent: true, opacity: 0.85 }));
    line.scale.z = 4; c.add(line); P.line = line;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.009, 12, 8), new THREE.MeshBasicMaterial({ color: '#ff7a59', depthTest: false })); dot.renderOrder = 10; dot.visible = false; app.scene.add(dot); P.dot = dot;
    c.addEventListener('connected', e => { P.src = e.data; P.active = true; P.hand = !!e.data.hand; line.visible = true; });
    c.addEventListener('disconnected', () => { P.src = null; P.active = false; dot.visible = false; setHover(P, null); if (P.grab) endGrab(P); });
    c.addEventListener('selectstart', () => { if (P.active) down(P); });
    c.addEventListener('selectend', () => { if (P.active) up(P); });
    c.addEventListener('squeezestart', () => { const h = pick(P); if (h && h.win) startGrab(P, h.win.root, { face: true }); else if (h && h.obj) startGrab(P, h.obj, { face: !!h.obj.userData.face }); });
    c.addEventListener('squeezeend', () => { if (P.grab) endGrab(P); });
    // poignée visible de la manette
    const grip = r.xr.getControllerGrip(n); app.rig.add(grip);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.11, 14), new THREE.MeshStandardMaterial({ color: '#2c4744', roughness: 0.5 }));
    body.rotation.x = -Math.PI / 2.6; grip.add(body); P.grip = grip;
    // main suivie : petites sphères aux articulations
    const hand = r.xr.getHand(n); app.rig.add(hand);
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: '#e9d3c4', roughness: 0.6 }), 25);
    im.frustumCulled = false; im.visible = false; app.rig.add(im); handViz.push({ hand, im, P });
  });
}
const S = new THREE.Vector3(), Q = new THREE.Quaternion(), Mi = new THREE.Matrix4();
function updateHands() {
  for (const h of handViz) {
    const joints = h.hand.joints ? Object.values(h.hand.joints) : [];
    const on = h.P.hand && joints.length > 0 && joints[0].visible;
    h.im.visible = on; if (h.P.grip) h.P.grip.visible = !h.P.hand;
    if (!on) continue;
    joints.slice(0, 25).forEach((j, i) => { const rad = (j.jointRadius || 0.008) * 0.9; Mi.compose(j.position, Q.identity(), S.setScalar(rad)); h.im.setMatrixAt(i, Mi); });
    h.im.instanceMatrix.needsUpdate = true;
  }
}

function updateXR(dt) {
  for (const P of [pointers.c0, pointers.c1]) {
    if (!P || !P.active) { if (P) { P.line.visible = false; P.dot.visible = false; } continue; }
    P.ctrl.updateMatrixWorld(true);
    P.mat.copy(P.ctrl.matrixWorld); P.origin.setFromMatrixPosition(P.mat); P.dir.set(0, 0, -1).transformDirection(P.mat);
    if (P.grab) applyGrab(P); else if (P.resize) applyResize(P);
    const h = (P.grab || P.resize) ? null : pick(P);
    if (!P.grab && !P.resize) setHover(P, h);
    if (P.hold && performance.now() - P.hold.t > 400 && !P.grab) { startGrab(P, P.hold.win.root, { face: true }); P.hold = null; }
    P.line.visible = true; P.dot.visible = !!h; if (h) P.dot.position.copy(h.point);
    P.line.scale.z = h ? h.distance : (P.grab ? 0.3 : 3);
    const gp = P.src && P.src.gamepad; if (!gp) continue;
    // B / Y maintenu : parler pour écrire (talkie-walkie)
    const by = !!(gp.buttons[5] && gp.buttons[5].pressed);
    if (by && !P.talk) { P.talk = true; if (app.voice && !app.voice.active) P.talkStarted = app.voice.start(); }
    else if (!by && P.talk) { P.talk = false; if (P.talkStarted && app.voice?.active && !app.voice.sysKbd) setTimeout(() => app.voice.active && app.voice.stop(), 400); P.talkStarted = false; }
    if (gp.axes.length < 4) continue;
    const ax = gp.axes[2], ay = gp.axes[3], now = performance.now();
    if (P.grab && !P.grab.second) {
      if (Math.abs(ay) > 0.2) push(P, -ay * dt * 1.6);
      if (Math.abs(ax) > 0.3) setScale(P.grab.obj, P.grab.obj.scale.x * (1 + ax * dt * 0.9));
    } else if (h && h.win && Math.abs(ay) > 0.55) {
      if (now - P.lastScroll > 150) { h.win.scrollBy(ay > 0 ? 1 : -1); P.lastScroll = now; }
    } else if (Math.abs(ax) > 0.75 && P.snapReady && app.settings.snap) { snapTurn(ax > 0 ? -1 : 1); P.snapReady = false; }
    if (Math.abs(ax) < 0.3) P.snapReady = true;
  }
  updateHands();
}

function snapTurn(sign) {
  const a = sign * app.settings.snap * Math.PI / 180; headPos(hp);
  const rig = app.rig; rig.position.sub(hp); rig.position.applyAxisAngle(UPV, a); rig.position.add(hp); rig.rotateY(a);
  beep(400, 0.03);
}

/* ---------- Recentrer : l'interface et le lieu se placent devant toi ---------- */
export function recenter() {
  if (!app.inXR()) { look.yaw = 0; look.pitch = 0; app.space.rotation.set(0, 0, 0); app.space.position.set(0, 0, 0); return; }
  const cam = app.renderer.xr.getCamera(), pos = new THREE.Vector3(), f = new THREE.Vector3();
  cam.getWorldPosition(pos); cam.getWorldDirection(f);
  app.space.rotation.set(0, Math.atan2(-f.x, -f.z), 0); app.space.position.set(pos.x, 0, pos.z);
  const dh = pos.y - 0.05 - app.settings.height;
  if (Math.abs(dh) > 0.04) { app.settings.height = Math.min(2.1, Math.max(0.6, pos.y - 0.05)); app.saveSettings(); app.wm.shiftHeight(dh); app.emit('height'); }
}

/* ---------- Champs de texte et clavier ---------- */
export function focusField(f) { app.focus = f; app.emit('focus'); if (app.inXR() || app.settings.vkbd) app.wm.open('keyboard'); f.win.draw(); }
export function blur() { const f = app.focus; app.focus = null; if (f) f.win.draw(); app.wm.close('keyboard'); app.emit('focus'); }
export function typeText(t) { const f = app.focus; if (!f) return; f.set(String(f.get() ?? '') + t); f.win.draw(); }
export function backspace(word) { const f = app.focus; if (!f) return; let v = String(f.get() ?? ''); v = word ? v.replace(/\S*\s*$/, '') : v.slice(0, -1); f.set(v); f.win.draw(); }
export function enter() { const f = app.focus; if (!f) return; if (f.multiline) return typeText('\n'); f.submit?.(); if (!f.keep) blur(); }

function initKeys() {
  addEventListener('keydown', e => {
    if (!document.getElementById('lobby').hidden) return;
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; // clavier du système en cours
    if (e.key === 'F2') { e.preventDefault(); app.voice?.toggle(); return; }
    if (app.focus) {
      if (e.ctrlKey && e.key.toLowerCase() === 'v') return; // collage géré par l'événement paste
      if (e.key === 'Escape') blur();
      else if (e.key === 'Enter') { if (app.focus.multiline && !e.ctrlKey) typeText('\n'); else { app.focus.submit?.(); if (!app.focus?.keep) blur(); } }
      else if (e.key === 'Backspace') backspace(e.ctrlKey);
      else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) typeText(e.key);
      else return;
      e.preventDefault(); return;
    }
    if (e.key === 'ArrowLeft') look.yaw += 0.2; if (e.key === 'ArrowRight') look.yaw -= 0.2;
    if (e.key === 'ArrowUp') look.pitch = Math.max(-1.3, look.pitch - 0.15); if (e.key === 'ArrowDown') look.pitch = Math.min(1.3, look.pitch + 0.15);
  });
  addEventListener('paste', e => { if (app.focus && document.getElementById('lobby').hidden && !/^(INPUT|TEXTAREA)$/.test(e.target?.tagName)) { typeText(e.clipboardData.getData('text')); e.preventDefault(); } });
}

export function initInput() {
  initMouse(app.renderer.domElement); initXR(); initKeys();
  app.onFrame(dt => {
    if (!app.inXR()) { app.camera.position.set(0, app.settings.height, 0.35); app.camera.rotation.set(-look.pitch * 0.6, look.yaw, 0); if (mouse.grab) applyGrab(mouse); }
    else updateXR(dt);
  });
  app.input = { focusField, blur, typeText, backspace, enter, recenter, pointers, look, setScale };
}

// Pour les tests automatiques : simuler une manette
export const _test = { pointers, down, up, pick, startGrab, endGrab, applyGrab, makePointer, setHover };
