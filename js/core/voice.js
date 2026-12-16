// Dictée vocale : parler pour écrire dans n'importe quel champ de texte.
// Utilise la reconnaissance vocale du navigateur (Chrome, Edge…). Ponctuation et commandes dites en français.
import { app, beep } from './app.js';

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, want = false, lastChunk = '', restartAt = 0;

export const voice = {
  supported: !!SR || 'ontouchstart' in window || /OculusBrowser|Quest/i.test(navigator.userAgent),
  native: !!SR,   // false : on passe par le clavier du système (dictée du Quest)
  active: false,
  interim: '',
  toggle() { this.active ? this.stop() : this.start(); },
  start() {
    if (!app.focus) app.focusNote?.(); // sans champ choisi, on écrit dans la note ouverte
    if (!app.focus) { app.toast('Vise d’abord un champ de texte.'); return false; }
    if (this.active) return true;
    if (!SR) return systemKeyboard(app.focus, true);
    want = true; this.active = true; this.interim = ''; lastChunk = '';
    open(); beep(880, 0.05); app.toast('Dictée : parle, le texte s’écrit. « à la ligne », « virgule », « point »… · « efface ça » · « arrête la dictée »');
    redraw(); return true;
  },
  stop() {
    if (this.sysKbd) { ta?.blur(); return; }
    want = false; this.active = false; this.interim = '';
    if (rec) { try { rec.stop(); } catch (e) {} }
    beep(520, 0.05); redraw();
  },
};
app.voice = voice;
voice.sysKbdOK = () => systemKeyboardAvailable();
voice.sysKeyboard = f => systemKeyboard(f, false);

/* ---------- Clavier du système (Quest) : son bouton micro fait la dictée ---------- */
// Le navigateur du Quest n'a pas la reconnaissance vocale du web, mais son clavier a un micro.
// On ouvre ce clavier sur un champ HTML caché et on recopie ce qui s'y écrit dans le champ visé.
let ta = null;
export function systemKeyboardAvailable() {
  const ses = app.renderer?.xr?.getSession?.();
  return ses ? !!ses.isSystemKeyboardSupported : ('ontouchstart' in window || /OculusBrowser|Quest/i.test(navigator.userAgent));
}
export function systemKeyboard(f = app.focus, dictation = false) {
  if (!f) return false;
  const ses = app.renderer?.xr?.getSession?.();
  if (ses && !ses.isSystemKeyboardSupported) { app.toast('Le clavier du casque n’est pas disponible ici (navigateur du Quest à jour nécessaire).'); return false; }
  if (!ses && !systemKeyboardAvailable()) { app.toast("La dictée vocale n'existe pas dans ce navigateur. Utilise Chrome ou Edge, ou le navigateur du Quest (micro de son clavier)."); return false; }
  if (!ta) {
    ta = document.createElement('textarea'); ta.setAttribute('autocomplete', 'off'); ta.setAttribute('autocapitalize', 'sentences');
    ta.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;border:0;padding:0;resize:none;z-index:-1';
    document.body.appendChild(ta);
  }
  const base = String(f.get() ?? ''); let lastVal = '';
  ta.value = ''; voice.active = true; voice.sysKbd = true; voice.interim = '';
  const apply = () => {
    let t = ta.value; if (t === lastVal) return; lastVal = t;
    if (!f.multiline) t = t.replace(/\n+/g, ' ');
    const sep = base && t && !/[\s(«]$/.test(base) && !/^[\s,.;:?!)»…]/.test(t) ? ' ' : '';
    f.set(base + sep + t); f.win?.draw(); app.wm.wins.keyboard?.draw();
  };
  ta.oninput = apply;
  ta.onkeydown = e => { if (e.key === 'Enter' && !f.multiline) { e.preventDefault(); apply(); ta.blur(); app.input.enter(); } };
  ta.onblur = () => { apply(); ta.oninput = ta.onblur = ta.onkeydown = null; voice.active = false; voice.sysKbd = false; redraw(); };
  ta.focus();
  app.toast(dictation ? 'Clavier du casque ouvert : appuie sur son micro 🎤 et parle. « Terminé » pour revenir.' : 'Clavier du casque ouvert. « Terminé » pour revenir.');
  redraw(); return true;
}

function open() {
  rec = new SR(); rec.lang = app.settings.voiceLang || 'fr-FR'; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
  rec.onresult = e => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i], t = r[0].transcript;
      if (r.isFinal) handle(t); else interim += t;
    }
    voice.interim = interim.trim(); redraw();
  };
  rec.onerror = e => {
    if (e.error === 'no-speech' || e.error === 'aborted') return;
    const msg = { 'not-allowed': 'Le micro est refusé : autorise-le dans le navigateur (icône à gauche de l’adresse).', 'service-not-allowed': 'Le micro est refusé par le navigateur.', network: 'La dictée a besoin d’Internet (la reconnaissance se fait en ligne).', 'audio-capture': 'Aucun micro trouvé.', 'language-not-supported': 'Langue non prise en charge pour la dictée.' }[e.error] || 'Dictée : ' + e.error;
    app.toast(msg);
    if (e.error !== 'network') { want = false; voice.active = false; redraw(); }
  };
  rec.onend = () => {
    rec = null;
    // le navigateur coupe après un silence : on relance tant que la dictée est voulue
    if (want && app.focus && performance.now() - restartAt > 300) { restartAt = performance.now(); try { open(); return; } catch (e) {} }
    want = false; voice.active = false; voice.interim = ''; redraw();
  };
  rec.start();
}

/* ---------- texte reconnu → champ ---------- */
const PUNCT = [
  [/\s*\bpoint à la ligne\b\s*/gi, '.\n'], [/\s*\bnouveau paragraphe\b\s*/gi, '\n\n'], [/\s*\b(à la ligne|nouvelle ligne|retour à la ligne)\b\s*/gi, '\n'],
  [/\s*\bpoint d'interrogation\b/gi, ' ?'], [/\s*\bpoint d'exclamation\b/gi, ' !'], [/\s*\bpoints? de suspension\b/gi, '…'],
  [/\s*\bpoint[- ]virgule\b/gi, ' ;'], [/\s*\bdeux[- ]points\b/gi, ' :'], [/\s*\bvirgule\b/gi, ','],
  [/\s*\bouvre(z|r)? la parenthèse\b\s*/gi, ' ('], [/\s*\bferme(z|r)? la parenthèse\b/gi, ')'],
  [/\s*\bouvre(z|r)? les guillemets\b\s*/gi, ' « '], [/\s*\bferme(z|r)? les guillemets\b/gi, ' »'], [/\s*\btiret\b\s*/gi, ' – '],
];
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w ]/g, '').trim();

function handle(raw) {
  const f = app.focus; if (!f) { voice.stop(); return; }
  const said = raw.trim(); if (!said) return; const cmd = norm(said);
  // commandes dites seules
  if (/^(arrete|stop|arreter|fin de) (la )?dictee$|^stop dictee$/.test(cmd)) { voice.stop(); return; }
  if (/^(efface ca|efface la derniere phrase|annule ca|annuler)$/.test(cmd)) { const v = String(f.get() ?? ''); if (lastChunk && v.endsWith(lastChunk)) { f.set(v.slice(0, -lastChunk.length)); lastChunk = ''; } redraw(); return; }
  if (/^(efface le dernier mot|supprime le dernier mot)$/.test(cmd)) { app.input.backspace(true); redraw(); return; }
  if (/^(efface tout|tout effacer)$/.test(cmd)) { f.set(''); lastChunk = ''; redraw(); return; }
  if (/^(valider|valide|envoyer|envoie|lance la recherche)$/.test(cmd) && !f.multiline) { voice.stop(); app.input.enter(); return; }

  let t = ' ' + said + ' ';
  for (const [re, rep] of PUNCT) t = t.replace(re, rep);
  t = t.replace(/\s+point\s*$/i, '.').replace(/[ \t]+/g, ' ').replace(/ \n/g, '\n').replace(/\n /g, '\n').replace(/^ +| +$/g, '');
  t = t.replace(/([.?!…]\s+|\n)(\p{Ll})/gu, (m, a, b) => a + b.toUpperCase());
  if (!f.multiline) t = t.replace(/\n+/g, ' ');
  const v = String(f.get() ?? '');
  // majuscule en début de texte ou après une fin de phrase ; espace entre deux morceaux
  const startSentence = !v.trim() || /[.?!…]\s*$|\n\s*$/.test(v);
  if (startSentence && f.multiline !== false) t = t.charAt(0).toUpperCase() + t.slice(1);
  const needSpace = v && !/[\s(«]$/.test(v) && !/^[,.;:?!)»…\n]/.test(t);
  const chunk = (needSpace ? ' ' : '') + t;
  f.set(v + chunk); lastChunk = chunk; redraw();
}

function redraw() { app.focus?.win?.draw(); app.wm.wins.keyboard?.draw(); app.wm.wins.dock?.draw(); app.emit('voice'); }
