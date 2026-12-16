// Lieux de travail : tout est généré par le code (aucun fichier externe).
// Rendu réaliste : textures peintes, ombres (calculées une seule fois), éclairage d'ambiance capturé
// dans le lieu lui-même (réflexions et lumière rebondie), tonalité « filmique ».
import * as THREE from '../../lib/three.module.js';
import { app, audio } from '../core/app.js';
import { seed, clearGeoCache } from './env/kit.js';
import { resetShared } from './env/props.js';
import { bureau } from './env/bureau.js';
import { clairiere } from './env/clairiere.js';
import { mer } from './env/mer.js';
import { nuit } from './env/nuit.js';
import { studio } from './env/studio.js';

export const PLACES = {
  bureau: { name: 'Bureau lumineux', desc: 'Un vrai bureau : parquet, mur de briques, affiches, bibliothèque, plantes et grande baie sur les arbres.' },
  clairiere: { name: 'Clairière en forêt', desc: 'Une terrasse en bois dans une clairière : grands arbres, herbe au vent, étang, cabane et fleurs.' },
  mer: { name: 'Bord de mer au couchant', desc: 'Une terrasse de plage au soleil couchant : vagues, palmiers, transat, parasol et cabane de surf.' },
  nuit: { name: 'Toit-terrasse sous les étoiles', desc: 'Un toit-terrasse la nuit : ville illuminée, guirlandes, oliviers, télescope et voie lactée.' },
  studio: { name: 'Studio feutré', desc: 'Un studio sombre et calme : béton ciré, bois, lumière douce et plantes, pour se concentrer.' },
};

const BUILDERS = { bureau, clairiere, mer, nuit, studio };
const SEEDS = { bureau: 11, clairiere: 23, mer: 37, nuit: 41, studio: 53 };
let cur = null, pmrem = null;

function disposeGroup(g) {
  const seen = new Set();
  g.traverse(o => {
    o.geometry?.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
      if (seen.has(m)) return; seen.add(m);
      for (const k of ['map', 'bumpMap', 'emissiveMap', 'alphaMap', 'roughnessMap', 'normalMap']) if (m[k] && !m[k].userData.keep) m[k].dispose();
      if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u.value && u.value.isTexture && !u.value.userData.keep) u.value.dispose();
      m.dispose();
    });
    if (o.isLight && o.shadow?.map) o.shadow.map.dispose();
  });
}

export function setPlace(key) {
  if (!BUILDERS[key]) key = 'bureau';
  const R = app.renderer;
  if (cur) { app.space.remove(cur.group); disposeGroup(cur.group); cur.envRT?.dispose(); app.scene.environment = null; }
  resetShared();
  const group = new THREE.Group(); group.name = 'place';
  const lights = [], updaters = [], time = { value: 0 };
  const ctx = {
    group, time,
    hemi(sky, ground, i) { const l = new THREE.HemisphereLight(sky, ground, i); lights.push(l); group.add(l); return l; },
    // soleil / lune : une seule lumière avec ombres
    sun(color, i, dir, { size = 12, map = 2048, center = [0, 0, 0], bias = -0.0004, far = 80 } = {}) {
      const d = new THREE.DirectionalLight(color, i), v = new THREE.Vector3(...dir).normalize();
      d.target.position.set(...center); d.position.copy(d.target.position).addScaledVector(v, far / 2);
      d.castShadow = true; d.shadow.mapSize.set(map, map); d.shadow.bias = bias; d.shadow.normalBias = 0.02;
      Object.assign(d.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.5, far });
      group.add(d, d.target); lights.push(d); return d;
    },
    point(color, i, dist, pos, decay = 2) { const l = new THREE.PointLight(color, i, dist, decay); l.position.set(...pos); group.add(l); lights.push(l); return l; },
    onUpdate(fn) { updaters.push(fn); },
    fog(c, near, far) { app.scene.fog = new THREE.Fog(c, near, far); },
  };
  seed(SEEDS[key]);
  app.scene.background = new THREE.Color('#000'); app.scene.fog = null;
  const r = BUILDERS[key](ctx) || {};
  clearGeoCache();
  cur = { key, group, lights, updaters, time, ...r };

  // Lumière d'ambiance capturée dans le lieu (à hauteur des yeux)
  pmrem ||= new THREE.PMREMGenerator(R);
  const tmp = new THREE.Scene(), holder = new THREE.Group(); holder.position.y = -(app.settings.height || 1.2);
  tmp.background = app.scene.background; tmp.add(holder); holder.add(group);
  R.shadowMap.needsUpdate = true;
  try { cur.envRT = pmrem.fromScene(tmp, 0.04, 0.05, 400); app.scene.environment = cur.envRT.texture; } catch (e) { console.warn('environnement', e); }
  holder.remove(group); app.space.add(group);
  R.shadowMap.needsUpdate = true; lastSpace.identity().elements[0] = NaN;

  applyLight();
  app.settings.env = key; app.saveSettings(); startAmbience(); app.emit('place');
}
// Luminosité réglable : exposition du rendu (n'affecte pas les fenêtres)
export function applyLight() { if (app.renderer) app.renderer.toneMappingExposure = (cur?.exposure || 1) * (app.settings.light || 1); }
export function currentPlace() { return cur && cur.key; }
const lastSpace = new THREE.Matrix4();
export function initPlaces() {
  const R = app.renderer;
  R.toneMapping = THREE.ACESFilmicToneMapping;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false;
  app.onFrame((dt, t) => {
    if (!cur) return;
    cur.time.value = t;
    for (const fn of cur.updaters) fn(dt, t);
    // les ombres ne sont recalculées que si l'espace a bougé (Recentrer, rotation)
    app.space.updateMatrixWorld();
    if (!lastSpace.equals(app.space.matrixWorld)) { lastSpace.copy(app.space.matrixWorld); R.shadowMap.needsUpdate = true; }
  });
}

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
