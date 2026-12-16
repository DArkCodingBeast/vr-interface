// Sauvegarde locale (localStorage du navigateur)
export const store = {
  get(k, d = null) { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } },
  set(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); return true; }
    catch (e) { console.warn('Sauvegarde impossible', k, e); return false; }
  },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} },
};
export const uid = (p = 'x') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
