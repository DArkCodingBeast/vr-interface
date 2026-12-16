// Panier de sources pour créer ou enrichir un cours : partagé entre le Menu (hors casque) et le Studio (dans le casque)
import { store, uid } from '../core/store.js';
import { app } from '../core/app.js';

const KEY = 'vrw.basket', MAX_ITEM = 120000, MAX_SAVED = 600000;
export const basket = { items: (store.get(KEY, []) || []).filter(x => x && x.name) };

function save() {
  // les photos (fichiers) restent en mémoire ; le texte est gardé dans le navigateur dans la limite de la place
  let room = MAX_SAVED; const keep = [];
  for (const it of basket.items) { if (it.image) continue; const { ds, ...rest } = it; const t = rest.text.slice(0, Math.max(0, room)); room -= t.length; keep.push({ ...rest, text: t }); }
  store.set(KEY, keep); app.emit('basket');
}
export const activeItems = () => basket.items.filter(x => x.on);
export const sizeOf = it => it.image ? '1 photo' : `${Math.max(1, Math.round(it.text.length / 1000))} k caractères`;
export const inBasket = key => basket.items.some(x => x.key === key);

// it : {name, kind, text, image?, ds?, url?, key?}
export function addItem(it) {
  const key = it.key || (it.url ? 'u:' + it.url : 'n:' + it.kind + ':' + it.name);
  if (basket.items.some(x => x.key === key)) { app.toast(`Déjà dans le panier : ${it.name}`); return null; }
  const item = { id: uid('s'), key, on: true, added: Date.now(), name: String(it.name || 'Source').slice(0, 120), kind: it.kind || 'texte', text: String(it.text || '').slice(0, MAX_ITEM), url: it.url || '', image: it.image || null, ds: it.ds || null };
  basket.items.push(item); save(); app.toast(`Ajouté au panier : ${item.name}`); return item;
}
export function removeItem(id) { basket.items = basket.items.filter(x => x.id !== id); save(); }
export function toggleItem(id) { const it = basket.items.find(x => x.id === id); if (it) { it.on = !it.on; save(); } }
export function clearBasket() { basket.items = []; save(); }
