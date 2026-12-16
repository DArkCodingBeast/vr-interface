// Accès à Claude : soit via claude.ai (page ouverte depuis un artefact), soit avec ta propre clé API Anthropic.
import { store } from './store.js';
import { app } from './app.js';

const MODEL = 'claude-opus-5-5';
let sampleFn = null, sdkClient = null, sdkCtor = null;

export const claude = {
  mode: null,          // 'claudeai' | 'apikey' | null
  limits: null,
  ready: null,
  get available() { return !!this.mode; },
  hasKey() { return !!store.get('vrw.apikey', ''); },
  async setKey(key) {
    key = String(key || '').trim();
    if (key) store.set('vrw.apikey', key); else store.del('vrw.apikey');
    sdkClient = null; await init(); app.emit('claude');
  },
  label() { return this.mode === 'claudeai' ? 'Claude (compte claude.ai)' : this.mode === 'apikey' ? 'Claude (ta clé API)' : 'Claude indisponible'; },

  // Demande un texte à Claude. opts : {onText({text}), tier:'default'|'complex', web:boolean, images:[File]}
  async ask(prompt, opts = {}) {
    await this.ready;
    if (this.mode === 'claudeai') {
      const o = { modelTier: opts.tier === 'complex' ? 'complex' : 'default' };
      if (opts.onText) o.onText = opts.onText;
      if (opts.web) o.webSearch = true;
      if (opts.images && opts.images.length) o.images = opts.images;
      const r = await sampleFn(prompt, o);
      return { text: r.text || '', sources: (r.sources || []).map(s => ({ title: String(s.title || s.url || ''), url: String(s.url || '') })) };
    }
    if (this.mode === 'apikey') return askAPI(prompt, opts);
    const e = new Error("Claude n'est pas disponible : ouvre l'appli depuis claude.ai, ou ajoute ta clé API dans le Menu.");
    e.code = 'unavailable'; throw e;
  },
};

async function fileToBlock(f) {
  const b64 = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(f); });
  return { type: 'image', source: { type: 'base64', media_type: f.type || 'image/jpeg', data: b64 } };
}

async function askAPI(prompt, opts) {
  if (!sdkClient) {
    if (!sdkCtor) sdkCtor = (await import('../../lib/anthropic-sdk.js')).default;
    sdkClient = new sdkCtor({ apiKey: store.get('vrw.apikey', ''), dangerouslyAllowBrowser: true });
  }
  const content = [];
  for (const f of (opts.images || []).slice(0, 20)) content.push(await fileToBlock(f));
  content.push({ type: 'text', text: prompt });
  const messages = [{ role: 'user', content }];
  const params = {
    model: MODEL,
    max_tokens: opts.tier === 'complex' ? 32000 : 8000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: opts.tier === 'complex' ? 'medium' : 'low' },
    messages,
  };
  if (opts.web) params.tools = [{ type: 'web_search_20260318', name: 'web_search', max_uses: 6 }];
  let text = '', sources = [];
  for (let turn = 0; turn < 4; turn++) {
    let before = text;
    const stream = sdkClient.beta.messages.stream(params);
    stream.on('text', (_d, snap) => { if (opts.onText) opts.onText({ text: before + snap }); });
    let msg;
    try { msg = await stream.finalMessage(); }
    catch (e) {
      const st = e && e.status;
      const err = new Error(st === 401 ? 'clé API refusée (vérifie-la dans le Menu)' : st === 429 ? 'trop de demandes, réessaie dans un moment' : (e.message || 'erreur réseau'));
      err.code = st === 429 ? 'rate_limited' : st === 401 ? 'not_granted' : 'api'; throw err;
    }
    for (const b of msg.content) {
      if (b.type === 'text') text += b.text;
      if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) b.content.forEach(r => r.url && sources.push({ title: r.title || r.url, url: r.url }));
    }
    if (msg.stop_reason === 'refusal') { const e = new Error('Claude a refusé cette demande.'); e.code = 'refusal'; throw e; }
    if (msg.stop_reason === 'pause_turn') { messages.push({ role: 'assistant', content: msg.content }); continue; }
    break;
  }
  const seen = new Set(); sources = sources.filter(s => !seen.has(s.url) && seen.add(s.url));
  return { text, sources };
}

async function init() {
  claude.mode = null; claude.limits = null;
  if (window.claude && window.claude.use) {
    try { sampleFn = await window.claude.use('sample'); } catch (e) { sampleFn = null; }
    if (sampleFn) { claude.mode = 'claudeai'; claude.limits = await sampleFn.limits?.().catch(() => null) || null; return; }
  }
  if (store.get('vrw.apikey', '')) { claude.mode = 'apikey'; claude.limits = { images: { maxCount: 20, mediaTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] }, webSearch: true }; }
}
claude.ready = init().then(() => app.emit('claude'));

export function parseJSON(t) { const a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a < 0 || b < a) throw new Error('réponse illisible'); return JSON.parse(t.slice(a, b + 1)); }
export function claudeError(e) {
  return e.code === 'rate_limited' ? 'trop de demandes, réessaie dans un moment.' : e.code === 'prompt_too_large' ? 'trop de texte : enlève un document.'
    : e.code === 'not_granted' ? (claude.mode === 'apikey' ? 'clé API refusée.' : "Claude n'a pas reçu ton accord : fais une première demande depuis le Menu, hors du casque.")
    : (e.message || 'réponse illisible, réessaie.');
}
