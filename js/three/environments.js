// Lieux de travail : tout est généré par le code (aucun fichier externe)
import * as THREE from '../../lib/three.module.js';
import { app, audio } from '../core/app.js';

export const PLACES = {
  bureau: { name: 'Bureau lumineux', desc: "Un bureau calme avec une grande baie vitrée sur la ville, une bibliothèque, un tableau blanc et une lampe." },
  clairiere: { name: 'Clairière en forêt', desc: "Une clairière ensoleillée entourée d'arbres, avec des fleurs, des rochers et du pollen qui flotte." },
  mer: { name: 'Bord de mer au couchant', desc: 'Une plage de sable face à la mer qui ondule, des palmiers et le soleil sur l’horizon.' },
  nuit: { name: 'Terrasse sous les étoiles', desc: 'Une terrasse d’observatoire la nuit : voie lactée, lune, étoiles filantes et télescope.' },
  studio: { name: 'Studio sobre', desc: 'Un espace sombre et neutre avec une grille au sol, pour se concentrer.' },
};

let cur = null;
const rnd = (a, b) => a + Math.random() * (b - a);
function canvasTex(w, h, draw, repeat) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } t.anisotropy = 8; return t; }
function sky(top, horizon, bottom, exp = 0.6) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, hor: { value: new THREE.Color(horizon) }, bot: { value: new THREE.Color(bottom) }, e: { value: exp } },
    vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 bot; uniform float e; varying vec3 vp; void main(){ float h = vp.y; vec3 c = h > 0.0 ? mix(hor, top, pow(h, e)) : mix(hor, bot, pow(-h, 0.5)); gl_FragColor = vec4(c, 1.0); }' });
  const s = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 16), m); s.renderOrder = -10; return s;
}
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
function instanced(geo, mat, items, set) { const im = new THREE.InstancedMesh(geo, mat, items); const M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(); for (let i = 0; i < items; i++) { set(i, p, q, s, c); M.compose(p, q, s); im.setMatrixAt(i, M); if (c.userSet) im.setColorAt(i, c); } return im; }

/* ---------- Bureau ---------- */
function bureau(g, L) {
  app.scene.background = new THREE.Color('#d9d2c5'); app.scene.fog = null;
  L.hemi(new THREE.HemisphereLight('#fff6e8', '#8a7a66', 1.5)); L.dir('#fff1dd', 1.6, [-3, 5, -2]);
  const floorT = canvasTex(1024, 1024, (c, w, h) => { const cols = ['#9b6b43', '#8e6039', '#a7754b', '#946540']; for (let y = 0; y < h; y += 64) { let x = -(y * 7 % 300); while (x < w) { const len = 300 + Math.random() * 300; c.fillStyle = cols[(Math.random() * 4) | 0]; c.fillRect(x, y, len, 62); c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(x, y + 62, len, 2); c.fillRect(x + len - 2, y, 2, 64); for (let k = 0; k < 6; k++) { c.strokeStyle = 'rgba(60,35,15,0.15)'; c.beginPath(); c.moveTo(x, y + rnd(8, 56)); c.bezierCurveTo(x + len / 3, y + rnd(8, 56), x + 2 * len / 3, y + rnd(8, 56), x + len, y + rnd(8, 56)); c.stroke(); } x += len; } } }, [4, 4]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), std('#ffffff', { map: floorT, roughness: 0.6 })); floor.rotation.x = -Math.PI / 2; g.add(floor);
  const wallM = std('#efe8dc', { roughness: 0.95 });
  const wall = (w, h, p, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallM); m.position.set(...p); m.rotation.y = ry; g.add(m); return m; };
  wall(9, 0.9, [0, 0.45, -4.5], 0); wall(9, 0.3, [0, 3.05, -4.5], 0); // mur de la baie (bas et haut)
  wall(9, 3.2, [0, 1.6, 4.5], Math.PI); wall(9, 3.2, [-4.5, 1.6, 0], Math.PI / 2); wall(9, 3.2, [4.5, 1.6, 0], -Math.PI / 2);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), std('#f6f2ea')); ceil.rotation.x = Math.PI / 2; ceil.position.y = 3.2; g.add(ceil);
  // baie vitrée sur la ville
  const city = canvasTex(2048, 512, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7fb3e6'); gr.addColorStop(0.7, '#cfe3f3'); gr.addColorStop(1, '#f4e6d0'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    for (let k = 0; k < 9; k++) { c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.ellipse(rnd(0, w), rnd(30, 160), rnd(60, 160), rnd(14, 30), 0, 0, 7); c.fill(); }
    for (const [depth, col] of [[0, '#9fb3c4'], [1, '#7c91a6'], [2, '#5d7188']]) { let x = 0; while (x < w) { const bw = rnd(40, 120), bh = rnd(80, 260) + depth * 60; c.fillStyle = col; c.fillRect(x, h - bh, bw, bh); if (depth === 2) { c.fillStyle = 'rgba(255,240,200,0.55)'; for (let yy = h - bh + 12; yy < h - 10; yy += 18) for (let xx = x + 6; xx < x + bw - 8; xx += 14) if (Math.random() < 0.35) c.fillRect(xx, yy, 7, 9); } x += bw + rnd(2, 18); } }
  });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.3), new THREE.MeshBasicMaterial({ map: city, toneMapped: false })); win.position.set(0, 2.05, -4.52); g.add(win);
  const mull = std('#3c3a36', { roughness: 0.5 }); for (let k = -4; k <= 4; k += 1.5) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.3, 0.08), mull); b.position.set(k, 2.05, -4.45); g.add(b); }
  const sill = new THREE.Mesh(new THREE.BoxGeometry(9, 0.06, 0.3), mull); sill.position.set(0, 0.9, -4.38); g.add(sill);
  // bureau (meuble)
  const wood = std('#b98b5e', { roughness: 0.5 }), metal = std('#3a3a3a', { roughness: 0.4, metalness: 0.6 });
  const desk = new THREE.Group(); const top = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.04, 0.75), wood); top.position.y = 0.72; desk.add(top);
  for (const [x, z] of [[-0.8, -0.32], [0.8, -0.32], [-0.8, 0.32], [0.8, 0.32]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.7, 0.04), metal); l.position.set(x, 0.35, z); desk.add(l); }
  desk.position.set(0, 0, -0.75); g.add(desk);
  // lampe
  const lamp = new THREE.Group(); const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.02, 24), metal); lamp.add(lb);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.42, 8), metal); arm.position.set(0, 0.2, 0); arm.rotation.z = 0.25; lamp.add(arm);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.12, 24, 1, true), std('#2f9e6a', { side: THREE.DoubleSide })); shade.position.set(-0.08, 0.42, 0); shade.rotation.z = -0.6; lamp.add(shade);
  const bulb = new THREE.PointLight('#ffd9a0', 1.2, 2.5); bulb.position.set(-0.1, 0.36, 0); lamp.add(bulb);
  lamp.position.set(0.78, 0.74, -1.06); lamp.scale.setScalar(0.8); g.add(lamp);
  // bibliothèque
  const shelf = new THREE.Group(); const sw = std('#6b4a2f');
  const side = (x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.2, 0.35), sw); m.position.set(x, 1.1, 0); shelf.add(m); }; side(-1.2); side(1.2);
  for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.03, 0.35), sw); m.position.set(0, 0.05 + k * 0.52, 0); shelf.add(m); }
  const bookCols = ['#c2410c', '#2f9e6a', '#3a86ff', '#ffd166', '#8e6c8a', '#e9f4f1', '#264653', '#e76f51', '#a8dadc'];
  const books = []; for (let k = 0; k < 4; k++) { let x = -1.15; while (x < 1.1) { const w = rnd(0.025, 0.06), h = rnd(0.25, 0.42); books.push({ x: x + w / 2, y: 0.07 + k * 0.52 + h / 2, w, h, c: bookCols[(Math.random() * bookCols.length) | 0], tilt: Math.random() < 0.06 ? rnd(-0.25, 0.25) : 0 }); x += w + 0.004 + (Math.random() < 0.08 ? 0.12 : 0); } }
  shelf.add(instanced(new THREE.BoxGeometry(1, 1, 1), std('#ffffff', { roughness: 0.7 }), books.length, (i, p, q, s, c) => { const b = books[i]; p.set(b.x, b.y, 0.02); q.setFromEuler(new THREE.Euler(0, 0, b.tilt)); s.set(b.w, b.h, 0.24); c.set(b.c); c.userSet = true; }));
  shelf.position.set(4.3, 0, 0.8); shelf.rotation.y = -Math.PI / 2; g.add(shelf);
  // tableau blanc
  const wb = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.3, 0.03), std('#fbfbf8', { roughness: 0.3 })); wb.position.set(-4.45, 1.6, 0.3); wb.rotation.y = Math.PI / 2; g.add(wb);
  const wbT = canvasTex(1024, 560, (c, w, h) => { c.fillStyle = '#fbfbf8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2b59c3'; c.lineWidth = 6; c.font = '600 54px Inter, sans-serif'; c.fillStyle = '#2b59c3'; c.fillText('Idées', 40, 80); c.fillStyle = '#c2410c'; c.font = '400 40px Inter, sans-serif'; c.fillText('• P(a < X ≤ b) = F(b) − F(a)', 40, 170); c.fillText('• E[X] = Σ P(Aᵢ)', 40, 240); c.fillStyle = '#2f9e6a'; c.fillText('• tester, vérifier, recommencer', 40, 310); c.beginPath(); c.moveTo(560, 460); c.bezierCurveTo(660, 260, 760, 260, 860, 460); c.stroke(); });
  const wbs = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.22), new THREE.MeshBasicMaterial({ map: wbT })); wbs.position.set(-4.42, 1.6, 0.3); wbs.rotation.y = Math.PI / 2; g.add(wbs);
  // plante et tapis
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.4, 20), std('#d6cfc4')); pot.position.set(-3.6, 0.2, -3.6); g.add(pot);
  const leafM = std('#3f8f4f', { roughness: 0.7 }); for (let k = 0; k < 14; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), leafM); l.scale.set(0.5, 1.8, 0.25); l.position.set(-3.6 + rnd(-0.25, 0.25), 0.75 + rnd(0, 0.6), -3.6 + rnd(-0.25, 0.25)); l.rotation.set(rnd(-0.6, 0.6), rnd(0, 6), rnd(-0.6, 0.6)); g.add(l); }
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.8, 48), std('#7d9a8f', { roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.005, -0.3); g.add(rug);
  for (const x of [-2, 2]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.03, 0.4), new THREE.MeshBasicMaterial({ color: '#fffaf0' })); p.position.set(x, 3.18, 0); g.add(p); }
  return { ambience: 'room' };
}

/* ---------- Clairière ---------- */
function clairiere(g, L) {
  app.scene.background = new THREE.Color('#bcd9e8'); app.scene.fog = new THREE.Fog('#cfe1dc', 18, 85);
  L.hemi(new THREE.HemisphereLight('#e8f4ff', '#4a6b3a', 1.7)); L.dir('#fff3d6', 2.2, [6, 10, -4]);
  g.add(sky('#5f9fe0', '#d7ecf2', '#6d8c58', 0.7));
  const sun = new THREE.Mesh(new THREE.SphereGeometry(4, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff6d8', fog: false })); sun.position.set(60, 90, -80); g.add(sun);
  const grassT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#6f9a4d'; c.fillRect(0, 0, w, h); for (let k = 0; k < 9000; k++) { c.fillStyle = `hsl(${rnd(80, 110)},${rnd(35, 55)}%,${rnd(28, 46)}%)`; c.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), rnd(2, 7)); } }, [40, 40]);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(150, 64), std('#ffffff', { map: grassT, roughness: 1 })); ground.rotation.x = -Math.PI / 2; g.add(ground);
  const trees = []; for (let k = 0; k < 170; k++) { const a = rnd(0, Math.PI * 2), r = rnd(8, 55); trees.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, h: rnd(4, 9), w: rnd(0.8, 1.4) }); }
  g.add(instanced(new THREE.CylinderGeometry(0.12, 0.2, 1, 7), std('#6b4a2f'), trees.length, (i, p, q, s) => { const t = trees[i]; p.set(t.x, t.h * 0.2, t.z); q.identity(); s.set(t.w, t.h * 0.4, t.w); }));
  const fol = std('#ffffff', { roughness: 0.9 });
  g.add(instanced(new THREE.ConeGeometry(1.4, 1, 9), fol, trees.length, (i, p, q, s, c) => { const t = trees[i]; p.set(t.x, t.h * 0.55, t.z); q.identity(); s.set(t.w * 1.1, t.h * 0.75, t.w * 1.1); c.setHSL(rnd(0.26, 0.36), rnd(0.35, 0.55), rnd(0.2, 0.32)); c.userSet = true; }));
  g.add(instanced(new THREE.ConeGeometry(1.05, 1, 9), fol, trees.length, (i, p, q, s, c) => { const t = trees[i]; p.set(t.x, t.h * 0.85, t.z); q.identity(); s.set(t.w, t.h * 0.5, t.w); c.setHSL(rnd(0.27, 0.36), rnd(0.35, 0.55), rnd(0.24, 0.36)); c.userSet = true; }));
  const rocks = Array.from({ length: 40 }, () => { const a = rnd(0, 6.28), r = rnd(3.5, 30); return { x: Math.cos(a) * r, z: Math.sin(a) * r, s: rnd(0.2, 0.9) }; });
  g.add(instanced(new THREE.DodecahedronGeometry(1, 0), std('#8d8f88', { roughness: 0.95, flatShading: true }), rocks.length, (i, p, q, s) => { const r = rocks[i]; p.set(r.x, r.s * 0.3, r.z); q.setFromEuler(new THREE.Euler(rnd(0, 3), rnd(0, 3), 0)); s.set(r.s, r.s * 0.6, r.s * 0.9); }));
  const flowers = Array.from({ length: 260 }, () => { const a = rnd(0, 6.28), r = rnd(2.5, 14); return { x: Math.cos(a) * r, z: Math.sin(a) * r }; });
  const fc = ['#ffffff', '#ffd166', '#ff6fb5', '#c77dff', '#ff7a59'];
  g.add(instanced(new THREE.SphereGeometry(0.05, 6, 4), std('#ffffff', { roughness: 0.6 }), flowers.length, (i, p, q, s, c) => { const f = flowers[i]; p.set(f.x, rnd(0.12, 0.3), f.z); q.identity(); s.setScalar(rnd(0.7, 1.3)); c.set(fc[(Math.random() * fc.length) | 0]); c.userSet = true; }));
  const tufts = Array.from({ length: 500 }, () => { const a = rnd(0, 6.28), r = rnd(1.5, 18); return { x: Math.cos(a) * r, z: Math.sin(a) * r }; });
  g.add(instanced(new THREE.ConeGeometry(0.05, 1, 4), std('#5a8a3a'), tufts.length, (i, p, q, s) => { const t = tufts[i]; const h = rnd(0.15, 0.4); p.set(t.x, h / 2, t.z); q.setFromEuler(new THREE.Euler(rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3))); s.set(1, h, 1); }));
  // pollen
  const n = 400, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = rnd(-12, 12); pos[i * 3 + 1] = rnd(0.2, 4); pos[i * 3 + 2] = rnd(-12, 12); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pollen = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#fff8d0', size: 0.03, transparent: true, opacity: 0.8 })); g.add(pollen);
  return { ambience: 'wind', update: (dt, t) => { const a = geo.attributes.position; for (let i = 0; i < n; i++) { a.array[i * 3 + 1] += Math.sin(t * 0.7 + i) * 0.002; a.array[i * 3] += Math.cos(t * 0.3 + i * 1.7) * 0.002; } a.needsUpdate = true; } };
}

/* ---------- Bord de mer ---------- */
function mer(g, L) {
  app.scene.background = new THREE.Color('#f3a46b'); app.scene.fog = new THREE.Fog('#f0b78c', 30, 160);
  L.hemi(new THREE.HemisphereLight('#ffd2a8', '#5a4a6a', 1.4)); L.dir('#ffb070', 2.0, [-30, 12, -60]);
  g.add(sky('#2b3a74', '#f7a96b', '#f0b78c', 0.45));
  const sun = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshBasicMaterial({ color: '#ffe2a8', fog: false, toneMapped: false })); sun.position.set(-40, 9, -150); sun.lookAt(0, 1.2, 0); g.add(sun);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(400, 400, 1, 1), new THREE.ShaderMaterial({ fog: false, transparent: false,
    uniforms: { t: { value: 0 }, deep: { value: new THREE.Color('#1f3f6e') }, shallow: { value: new THREE.Color('#3d8fa6') }, glow: { value: new THREE.Color('#ffc38a') }, fogc: { value: new THREE.Color('#f0b78c') } },
    vertexShader: 'varying vec3 wp; void main(){ vec4 w = modelMatrix * vec4(position,1.0); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float t; uniform vec3 deep; uniform vec3 shallow; uniform vec3 glow; uniform vec3 fogc; varying vec3 wp;
      void main(){ float d = length(wp.xz); float w = sin(wp.x*0.9 + t*1.3)*0.5 + sin(wp.z*1.3 - t*1.7)*0.5 + sin((wp.x+wp.z)*2.7 + t*2.3)*0.25;
        vec3 c = mix(shallow, deep, clamp(d/60.0, 0.0, 1.0)); c += 0.06*w;
        float gl = exp(-pow((wp.x + 40.0*(-wp.z/150.0))*0.05, 2.0)) * smoothstep(5.0, 120.0, -wp.z); c = mix(c, glow, gl * (0.35 + 0.25*w));
        float f = smoothstep(30.0, 170.0, d); gl_FragColor = vec4(mix(c, fogc, f), 1.0); }` }));
  water.rotation.x = -Math.PI / 2; water.position.y = -0.02; g.add(water);
  const sandT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#e8cfa0'; c.fillRect(0, 0, w, h); for (let k = 0; k < 14000; k++) { c.fillStyle = `hsla(${rnd(30, 42)},${rnd(30, 50)}%,${rnd(62, 84)}%,0.8)`; c.fillRect(rnd(0, w), rnd(0, h), 2, 2); } }, [12, 12]);
  const sand = new THREE.Mesh(new THREE.CircleGeometry(16, 64), std('#ffffff', { map: sandT, roughness: 1 })); sand.rotation.x = -Math.PI / 2; sand.scale.set(1.6, 1, 1); sand.position.set(0, 0.01, 9); g.add(sand);
  const wet = new THREE.Mesh(new THREE.RingGeometry(15.5, 16.4, 64), new THREE.MeshBasicMaterial({ color: '#f4efe6', transparent: true, opacity: 0.55 })); wet.rotation.x = -Math.PI / 2; wet.scale.set(1.6, 1, 1); wet.position.set(0, 0.015, 9); g.add(wet);
  const palm = (x, z, h, lean) => {
    const p = new THREE.Group(); const trunkM = std('#8a6a4a'); let y = 0, px = 0;
    for (let k = 0; k < 10; k++) { const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.11 - k * 0.006, 0.13 - k * 0.006, h / 10, 8), trunkM); px += lean * k * 0.012; seg.position.set(px, y + h / 20, 0); seg.rotation.z = -lean * 0.12 * k / 10; p.add(seg); y += h / 10; }
    const leafM = std('#2f6b3a', { side: THREE.DoubleSide, roughness: 0.8 });
    for (let k = 0; k < 8; k++) { const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 2.2, 1, 4), leafM); const pa = leaf.geometry.attributes.position; for (let i = 0; i < pa.count; i++) { const v = pa.getY(i); pa.setZ(i, -0.25 * (v + 1.1) ** 2); } leaf.geometry.computeVertexNormals(); leaf.position.set(px, y, 0); leaf.rotation.set(-1.0, k * Math.PI / 4, 0, 'YXZ'); leaf.translateY(1.0); p.add(leaf); }
    p.position.set(x, 0, z); g.add(p);
  };
  palm(-5, 3, 5, 1.2); palm(6.5, 1.5, 6, -1); palm(-8, 7, 4.2, 0.6); palm(9, 6, 5.2, -0.4);
  for (const [x, z, s] of [[-60, -110, 18], [45, -130, 24], [90, -100, 12]]) { const isl = new THREE.Mesh(new THREE.SphereGeometry(s, 20, 10), std('#4a4560', { fog: true })); isl.scale.set(1, 0.22, 0.6); isl.position.set(x, -1, z); g.add(isl); }
  return { ambience: 'waves', update: (dt, t) => { water.material.uniforms.t.value = t; } };
}

/* ---------- Nuit étoilée ---------- */
function nuit(g, L) {
  app.scene.background = new THREE.Color('#05070f'); app.scene.fog = new THREE.Fog('#05070f', 40, 160);
  L.hemi(new THREE.HemisphereLight('#6f7fb8', '#0a0c14', 0.9)); L.dir('#b8c8ff', 0.7, [20, 30, -10]);
  g.add(sky('#03040a', '#141a33', '#05070f', 0.5));
  const N = 5000, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    let v; if (i < 1800) { const a = rnd(0, 6.28), b = rnd(-0.18, 0.18); v = new THREE.Vector3(Math.cos(a), b + 0.15, Math.sin(a)).applyAxisAngle(new THREE.Vector3(1, 0, 0.3).normalize(), 0.9); }
    else v = new THREE.Vector3(rnd(-1, 1), rnd(-0.1, 1), rnd(-1, 1));
    v.normalize().multiplyScalar(150); pos.set([v.x, v.y, v.z], i * 3);
    c.setHSL(i < 1800 ? rnd(0.62, 0.8) : rnd(0.55, 0.65), 0.4, rnd(0.5, 1)); col.set([c.r, c.g, c.b], i * 3);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, fog: false })); g.add(stars);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(5, 32, 16), new THREE.MeshBasicMaterial({ color: '#f2efe2', fog: false })); moon.position.set(50, 70, -100); g.add(moon);
  const hc = document.createElement('canvas'); hc.width = hc.height = 128; const hx = hc.getContext('2d'); const gr = hx.createRadialGradient(64, 64, 8, 64, 64, 64);
  gr.addColorStop(0, 'rgba(170,185,235,0.45)'); gr.addColorStop(0.35, 'rgba(140,160,220,0.14)'); gr.addColorStop(1, 'rgba(120,140,210,0)'); hx.fillStyle = gr; hx.fillRect(0, 0, 128, 128);
  const htex = new THREE.CanvasTexture(hc); htex.colorSpace = THREE.SRGBColorSpace;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: htex, transparent: true, fog: false, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(34); halo.position.copy(moon.position).multiplyScalar(1.02); g.add(halo);
  const deck = new THREE.Mesh(new THREE.CircleGeometry(7, 64), std('#1b2030', { roughness: 0.6, metalness: 0.2 })); deck.rotation.x = -Math.PI / 2; g.add(deck);
  for (const r of [2.5, 4.5, 6.8]) { const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.03, 96), new THREE.MeshBasicMaterial({ color: '#4d6bd8', transparent: true, opacity: 0.6 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.01; g.add(ring); }
  const land = new THREE.Mesh(new THREE.CircleGeometry(160, 64), std('#0b0e16', { roughness: 1 })); land.rotation.x = -Math.PI / 2; land.position.y = -0.4; g.add(land);
  for (let k = 0; k < 14; k++) { const a = k / 14 * 6.28 + rnd(-0.2, 0.2), r = rnd(60, 110); const hill = new THREE.Mesh(new THREE.SphereGeometry(rnd(15, 30), 16, 8), std('#0d111c')); hill.scale.y = rnd(0.15, 0.35); hill.position.set(Math.cos(a) * r, -2, Math.sin(a) * r); g.add(hill); }
  const tele = new THREE.Group(); const tm = std('#c8cede', { metalness: 0.6, roughness: 0.3 });
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 1.3, 20), tm); tube.rotation.z = 0.9; tube.position.y = 1.3; tele.add(tube);
  for (let k = 0; k < 3; k++) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.3, 6), std('#555c70')); const a = k * 2.09; leg.position.set(Math.cos(a) * 0.25, 0.62, Math.sin(a) * 0.25); leg.lookAt(0, 1.3, 0); leg.rotateX(Math.PI / 2); tele.add(leg); }
  tele.position.set(3.2, 0, 1.5); g.add(tele);
  const glow = new THREE.PointLight('#5a7bff', 0.8, 9); glow.position.set(0, 0.5, 0); g.add(glow);
  const streak = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.0, 12, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, fog: false, depthWrite: false })); streak.visible = false; g.add(streak); let next = 3, life = 0;
  return { ambience: 'night', update: (dt, t) => {
    stars.rotation.y = t * 0.003;
    if ((next -= dt) < 0) { next = rnd(5, 14); life = 1; streak.position.set(rnd(-60, 60), rnd(45, 80), rnd(-120, -60)); streak.rotation.set(0, 0, rnd(0.9, 1.4)); }
    streak.visible = life > 0; if (life > 0) { life -= dt * 1.4; streak.material.opacity = Math.max(0, life); streak.translateY(-dt * 90); }
  } };
}

/* ---------- Studio ---------- */
function studio(g, L) {
  app.scene.background = new THREE.Color('#0b1716'); app.scene.fog = new THREE.Fog('#0b1716', 6, 18);
  L.hemi(new THREE.HemisphereLight('#cfe8e4', '#0b1716', 1.6)); L.dir('#ffffff', 1.6, [1, 3, 2]);
  g.add(new THREE.GridHelper(30, 60, '#1f3b38', '#16302d'));
  return { ambience: null };
}

const BUILDERS = { bureau, clairiere, mer, nuit, studio };
export function setPlace(key) {
  if (!BUILDERS[key]) key = 'bureau';
  if (cur) { app.space.remove(cur.group); cur.group.traverse(o => { o.geometry?.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.map?.dispose(); m.dispose(); }); }); }
  const group = new THREE.Group(); group.name = 'place'; const lights = [];
  const L = { hemi: l => { l.userData.base = l.intensity; lights.push(l); group.add(l); }, dir: (c, i, p) => { const d = new THREE.DirectionalLight(c, i); d.position.set(...p); d.userData.base = i; lights.push(d); group.add(d); } };
  const r = BUILDERS[key](group, L) || {};
  cur = { key, group, lights, ...r }; app.space.add(group); applyLight();
  app.settings.env = key; app.saveSettings(); startAmbience(); app.emit('place');
}
export function applyLight() { if (cur) cur.lights.forEach(l => l.intensity = l.userData.base * (app.settings.light || 1)); }
export function currentPlace() { return cur && cur.key; }
export function initPlaces() { app.onFrame((dt, t) => cur && cur.update && cur.update(dt, t)); }

/* ---------- Sons d'ambiance (bruit filtré, sans fichier) ---------- */
let amb = null;
export function startAmbience() {
  stopAmbience(); if (!app.audioOK || !app.settings.ambience || !cur || !cur.ambience) return;
  const a = audio(); if (!a) return;
  const len = a.sampleRate * 4, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0); let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } // bruit brun
  const src = a.createBufferSource(); src.buffer = buf; src.loop = true;
  const filt = a.createBiquadFilter(), gain = a.createGain(), master = a.createGain(); master.gain.value = (app.settings.ambienceVol ?? 0.5) * 0.6;
  const lfo = a.createOscillator(), lfoG = a.createGain();
  const kind = cur.ambience;
  if (kind === 'waves') { filt.type = 'lowpass'; filt.frequency.value = 900; gain.gain.value = 0.5; lfo.frequency.value = 0.12; lfoG.gain.value = 0.45; }
  else if (kind === 'wind') { filt.type = 'bandpass'; filt.frequency.value = 500; filt.Q.value = 0.6; gain.gain.value = 0.35; lfo.frequency.value = 0.07; lfoG.gain.value = 0.25; }
  else if (kind === 'night') { filt.type = 'bandpass'; filt.frequency.value = 4400; filt.Q.value = 8; gain.gain.value = 0.25; lfo.frequency.value = 18; lfoG.gain.value = 0.25; }
  else { filt.type = 'lowpass'; filt.frequency.value = 280; gain.gain.value = 0.12; lfo.frequency.value = 0.05; lfoG.gain.value = 0.02; }
  lfo.connect(lfoG).connect(gain.gain); src.connect(filt).connect(gain).connect(master).connect(a.destination); src.start(); lfo.start();
  let chirp = null;
  if (kind === 'wind') chirp = setInterval(() => { if (Math.random() < 0.5) return; const o = a.createOscillator(), g = a.createGain(); const f = 2200 + Math.random() * 1800; o.frequency.setValueAtTime(f, a.currentTime); o.frequency.exponentialRampToValueAtTime(f * 1.4, a.currentTime + 0.08); g.gain.setValueAtTime(0.0001, a.currentTime); g.gain.exponentialRampToValueAtTime(0.03 * master.gain.value, a.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.12); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 0.15); }, 1700);
  amb = { src, lfo, master, chirp };
}
export function stopAmbience() { if (!amb) return; try { amb.src.stop(); amb.lfo.stop(); } catch (e) {} clearInterval(amb.chirp); amb = null; }
export function setAmbienceVolume(v) { if (amb) amb.master.gain.value = v * 0.6; }
