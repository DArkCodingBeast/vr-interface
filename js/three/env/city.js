// Immeubles lointains (vus par la fenêtre du bureau, ou depuis le toit-terrasse la nuit)
import { THREE, paint, noiseFill, rnd, rand, pick, G, M, builder } from './kit.js';

export function facadeTex(night) {
  const cols = 12, rows = 8;
  const draw = (emit) => paint(1024, 1024, (c, w, h) => {
    const cw = w / cols, rh = h / rows;
    c.fillStyle = emit ? '#000' : (night ? '#3a3c44' : '#d8d2c6'); c.fillRect(0, 0, w, h);
    if (!emit) noiseFill(c, w, h, { alpha: 0.25, op: 'multiply', s: 61 });
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const x = k * cw + cw * 0.18, y = r * rh + rh * 0.22, ww = cw * 0.64, hh = rh * 0.58;
      if (emit) { if (rand() < 0.38) { const warm = rand() < 0.75; c.fillStyle = warm ? `hsl(${rnd(30, 45)},${rnd(60, 90)}%,${rnd(55, 75)}%)` : `hsl(${rnd(190, 220)},40%,${rnd(60, 80)}%)`; c.fillRect(x, y, ww, hh); if (rand() < 0.4) { c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(x + ww * rnd(0.2, 0.6), y, ww * 0.25, hh); } } }
      else { const g = c.createLinearGradient(x, y, x, y + hh); if (night) { g.addColorStop(0, '#15171d'); g.addColorStop(1, '#22252c'); } else { g.addColorStop(0, '#9fb6c9'); g.addColorStop(1, '#55697c'); } c.fillStyle = g; c.fillRect(x, y, ww, hh); c.fillStyle = night ? '#2a2c33' : '#bfb8aa'; c.fillRect(x - 3, y + hh, ww + 6, 5); }
    }
  });
  const map = draw(false); return night ? { map, emissiveMap: draw(true) } : { map };
}
// Bâtiments répartis dans un secteur angulaire (radians, 0 = devant soit -z)
export function city(group, { count = 60, rMin = 40, rMax = 120, a0 = -1.2, a1 = 1.2, y0 = 0, hMin = 10, hMax = 45, night = false, tints } = {}) {
  const t = facadeTex(night), B = builder();
  const mat = M({ ...t, uv: 1 / 24, roughness: 0.7, ...(night ? { emissive: '#ffd9a0', emissiveIntensity: 1.4 } : {}) });
  const roof = M({ color: night ? '#1a1b20' : '#8a8580', roughness: 0.9 });
  tints ||= night ? ['#ffffff', '#d8d8e0', '#c8c0b8'] : ['#ffffff', '#efe2cf', '#d9dde2', '#e8d0c0', '#c9c2b6', '#f2ece2'];
  for (let i = 0; i < count; i++) {
    const a = rnd(a0, a1), r = rnd(rMin, rMax), x = Math.sin(a) * r, z = -Math.cos(a) * r;
    const w = rnd(10, 22), d = rnd(10, 20), h = rnd(hMin, hMax) * (r < rMin * 1.3 ? 0.7 : 1);
    const ry = -a + rnd(-0.15, 0.15);
    B.add(G.box(w, h, d), mat, [x, y0 + h / 2, z], [0, ry, 0], null, pick(tints));
    B.add(G.box(w + 0.6, 0.8, d + 0.6), roof, [x, y0 + h + 0.4, z], [0, ry, 0]);
    if (rand() < 0.4) B.add(G.box(rnd(2, 4), rnd(2, 3), rnd(2, 4)), roof, [x + rnd(-3, 3), y0 + h + 1.5, z + rnd(-3, 3)], [0, ry, 0]);
  }
  B.build(group, { cast: false });
}
