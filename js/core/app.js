// État partagé de l'application et petit bus d'événements
import { store } from './store.js';

export const DEFAULT_SETTINGS = {
  height: 1.2,          // hauteur des yeux (m) assis
  standing: false,
  dist: 1,              // multiplicateur de distance des fenêtres
  uiScale: 1,           // taille des nouvelles fenêtres
  textScale: 1,         // taille du texte de lecture
  theme: 'sarcelle',
  env: 'bureau',
  snap: 45,             // rotation par à-coups (0 = désactivée)
  spin: true, spinSpeed: 0.25,
  sound: true, ambience: true, ambienceVol: 0.5,
  light: 1,             // luminosité de l'environnement
  rayColor: '#cfe8e4',
  hand: 'droite',
  voiceLang: 'fr-FR',   // langue de la dictée vocale
};

const listeners = {};
export const app = {
  settings: { ...DEFAULT_SETTINGS, ...store.get('vrw.settings', {}) },
  saveSettings() { store.set('vrw.settings', this.settings); },
  on(evt, fn) { (listeners[evt] ||= []).push(fn); return fn; },
  emit(evt, data) { (listeners[evt] || []).forEach(fn => { try { fn(data); } catch (e) { console.error(evt, e); } }); },
  // Remplis par les autres modules
  THREE: null, renderer: null, scene: null, camera: null, world: null,
  project: null, wm: null, input: null,
  updaters: [],
  onFrame(fn) { this.updaters.push(fn); return fn; },
  focus: null,        // champ de texte actif
  toasts: [],
  toast(msg, ms = 3500) { this.toasts.push({ msg: String(msg), until: performance.now() + ms }); this.emit('toast'); },
  inXR() { return !!(this.renderer && this.renderer.xr.isPresenting); },
};

// Bip discret pour les clics (WebAudio, aucun fichier)
let actx = null;
export function audio() { if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } } if (actx.state === 'suspended') actx.resume(); return actx; }
export function beep(freq = 660, dur = 0.05, vol = 0.05) {
  if (!app.settings.sound) return; const a = audio(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain(); o.frequency.value = freq; o.type = 'sine';
  g.gain.setValueAtTime(vol, a.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
  o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + dur + 0.02);
}

// Téléchargement d'un fichier généré
export function download(name, content, type = 'text/plain') {
  const blob = content instanceof Blob ? content : new Blob([content], { type: type + ';charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  app.toast(`Téléchargé : ${name}`);
}
export const safeName = s => String(s || 'fichier').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 60) || 'fichier';
