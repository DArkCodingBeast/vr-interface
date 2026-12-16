// Studio feutré : béton ciré, lames de chêne, lumière douce et plantes, pour se concentrer
import { THREE, rnd, rand, pick, G, M, builder, woodTex, plasterTex, fabricTex, paint, skyTexture, skyDome, blobMat, glowSprite, noiseFill } from './kit.js';
import { sideTable, framed, bookRow, mug, notebook, notebookTex, deskLamp, armchair, rugTex, wallClock, keyboardTex } from './props.js';
import { plantMats, pot, monsteraPlant, snakePlant, ficusPlant, trailingPlant, succulent } from './flora.js';

export function studio(ctx) {
  const { group: g } = ctx;
  const X0 = -3.8, X1 = 3.8, Z0 = -3.6, Z1 = 3.4, H = 3.2;
  // crépuscule derrière la verrière de droite
  g.add(skyDome(skyTexture({ zenith: '#1a2140', horizon: '#c9795a', ground: '#1a1a20', sun: [1, 0.02, 0.3], sunColor: '#ffb070', glow: 0.7, glowPow: 5, clouds: 0.35, cloudColor: '#d08a70', cloudShade: '#3a3050', hexp: 0.5 })));
  ctx.hemi('#c8d0e0', '#6a5a4a', 0.9);
  ctx.sun('#ffcf9a', 2.2, [1, 0.35, 0.25], { size: 6, map: 2048 });

  const B = builder();
  /* ---------- Matériaux ---------- */
  const cf = plasterTex({ w: 1024, base: '#7d7b77', amt: 0.2, s: 81, speck: 2500, stains: 8 });
  const floorM = M({ map: cf.map, bumpMap: cf.bump, bumpScale: 0.5, roughness: 0.32, metalness: 0.05, uv: 0.25 });
  const wp = plasterTex({ base: '#44484a', s: 82, amt: 0.1 });
  const wallM = M({ map: wp.map, bumpMap: wp.bump, bumpScale: 0.8, roughness: 0.95, uv: 0.4 });
  const oak = woodTex({ base: '#a87e55', planks: 1, gaps: false, knots: false, staggered: false, s: 83 });
  const oakM = M({ map: oak.map, bumpMap: oak.bump, bumpScale: 0.4, roughness: 0.5, uv: 0.7 });
  const feltM = M({ color: '#1e2122', roughness: 1 });
  const blackOak = M({ map: woodTex({ base: '#2b2622', planks: 1, gaps: false, knots: false, staggered: false, s: 84 }).map, roughness: 0.45, uv: 0.7 });
  const steel = M({ color: '#18191b', roughness: 0.4, metalness: 0.7 });
  const brass = M({ color: '#c9a25a', roughness: 0.3, metalness: 0.9 });
  const ledM = new THREE.MeshBasicMaterial({ color: '#ffd7a0' });
  const fabric = M({ map: fabricTex({ base: '#c9bfb0' }), roughness: 1, uv: 3 });
  const PM = plantMats();

  /* ---------- Pièce ---------- */
  B.box(X1 - X0, 0.1, Z1 - Z0, floorM, [0, -0.05, (Z0 + Z1) / 2]);
  B.box(X1 - X0, 0.1, Z1 - Z0, M({ color: '#2a2c2e', roughness: 0.95 }), [0, H + 0.05, (Z0 + Z1) / 2]);
  B.box(X1 - X0, H, 0.2, wallM, [0, H / 2, Z0 - 0.1]); B.box(X1 - X0, H, 0.2, wallM, [0, H / 2, Z1 + 0.1]); B.box(0.2, H, Z1 - Z0, wallM, [X0 - 0.1, H / 2, (Z0 + Z1) / 2]);
  // verrière à droite (x = X1) : ouverture z ∈ [-2.6, 1.8], y ∈ [0.5, 2.8]
  const oz0 = -2.6, oz1 = 1.8, oy0 = 0.5, oy1 = 2.8;
  B.box(0.2, oy0, Z1 - Z0, wallM, [X1 + 0.1, oy0 / 2, (Z0 + Z1) / 2]); B.box(0.2, H - oy1, Z1 - Z0, wallM, [X1 + 0.1, (H + oy1) / 2, (Z0 + Z1) / 2]);
  B.box(0.2, oy1 - oy0, oz0 - Z0, wallM, [X1 + 0.1, (oy0 + oy1) / 2, (Z0 + oz0) / 2]); B.box(0.2, oy1 - oy0, Z1 - oz1, wallM, [X1 + 0.1, (oy0 + oy1) / 2, (Z1 + oz1) / 2]);
  for (let k = 0; k <= 4; k++) B.box(0.06, oy1 - oy0, 0.05, steel, [X1 + 0.05, (oy0 + oy1) / 2, oz0 + k * (oz1 - oz0) / 4]);
  for (const y of [oy0, 1.9, oy1]) B.box(0.06, 0.05, oz1 - oz0, steel, [X1 + 0.05, y, (oz0 + oz1) / 2]);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(oz1 - oz0, oy1 - oy0), new THREE.MeshStandardMaterial({ color: '#c8d4dc', roughness: 0.05, transparent: true, opacity: 0.08, depthWrite: false })); glass.position.set(X1 + 0.04, (oy0 + oy1) / 2, (oz0 + oz1) / 2); glass.rotation.y = -Math.PI / 2; g.add(glass);
  // dehors : toits lointains et quelques arbres sombres
  const out = paint(1024, 256, (c, w, h) => { let x = 0; while (x < w) { const bw = rnd(30, 90), bh = rnd(40, 160); c.fillStyle = '#1c1a22'; c.fillRect(x, h - bh, bw, bh); c.fillStyle = 'rgba(255,200,130,0.7)'; for (let yy = h - bh + 8; yy < h - 6; yy += 14) for (let xx = x + 5; xx < x + bw - 6; xx += 11) if (rand() < 0.2) c.fillRect(xx, yy, 5, 7); x += bw + rnd(0, 10); } for (let k = 0; k < 20; k++) { c.fillStyle = '#121418'; c.beginPath(); c.ellipse(rnd(0, w), h - rnd(10, 40), rnd(20, 45), rnd(25, 50), 0, 0, 7); c.fill(); } });
  const outM = new THREE.Mesh(new THREE.PlaneGeometry(90, 22), new THREE.MeshBasicMaterial({ map: out, transparent: true, alphaTest: 0.1 })); outM.position.set(60, 2, -5); outM.rotation.y = -Math.PI / 2; g.add(outM);

  // mur du devant : lames de chêne sur feutre, bandeaux LED
  B.box(X1 - X0 - 0.2, 2.6, 0.03, feltM, [0, 1.6, Z0 + 0.015]);
  for (let x = X0 + 0.15; x < X1 - 0.12; x += 0.075) B.box(0.035, 2.6, 0.035, oakM, [x, 1.6, Z0 + 0.045]);
  B.box(X1 - X0 - 0.2, 0.02, 0.02, ledM, [0, 0.29, Z0 + 0.08]); B.box(X1 - X0 - 0.2, 0.02, 0.02, ledM, [0, 2.91, Z0 + 0.08]);
  const ledGlow = (y) => { for (let k = 0; k < 7; k++) { const s = glowSprite('#ffb870', 1.1, 0.25); s.position.set(X0 + 0.6 + k * 1.1, y, Z0 + 0.12); g.add(s); } };
  ledGlow(0.3); ledGlow(2.9);
  // plafond : rails lumineux
  for (const x of [-1.6, 0, 1.6]) { B.box(0.06, 0.03, 5.6, steel, [x, H - 0.015, -0.1]); B.box(0.04, 0.012, 5.5, M({ color: '#fff4e0', emissive: '#ffe2b8', emissiveIntensity: 2.2 }), [x, H - 0.034, -0.1]); }
  // plinthes
  B.box(X1 - X0, 0.08, 0.015, M({ color: '#1e2022' }), [0, 0.04, Z1 - 0.008]); B.box(0.015, 0.08, Z1 - Z0, M({ color: '#1e2022' }), [X0 + 0.008, 0.04, (Z0 + Z1) / 2]);

  /* ---------- Bureau ---------- */
  const D = B.at([0, 0, -1.25]);
  D.rbox(1.9, 0.03, 0.78, 0.006, blackOak, [0, 0.735, 0]);
  for (const s of [-1, 1]) { D.box(0.03, 0.72, 0.6, steel, [s * 0.9, 0.36, 0]); }
  D.rbox(1.0, 0.004, 0.38, 0.002, M({ color: '#3a3330', roughness: 0.9 }), [0, 0.752, 0.1]); // sous-main en cuir
  const kb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.016, 0.13), [steel, steel, new THREE.MeshStandardMaterial({ map: keyboardTex(), roughness: 0.6 }), steel, steel, steel]); kb.position.set(0, 0.763, -1.03); kb.castShadow = true; g.add(kb);
  D.rbox(0.06, 0.02, 0.1, 0.01, steel, [0.33, 0.763, 0.2]);
  notebook(D, M({ color: '#a87e55', roughness: 0.7 }), new THREE.MeshStandardMaterial({ map: notebookTex(), roughness: 0.9 }), [-0.45, 0.752, 0.05], 0.1);
  mug(D, M({ color: '#1e2022', roughness: 0.4 }), [0.48, 0.75, -0.1]);
  const bulbM = new THREE.MeshStandardMaterial({ color: '#fff4dc', emissive: '#ffd9a0', emissiveIntensity: 3 });
  const sh = sideTable(B, blackOak, steel, [1.2, 0, 0.2]);
  const bp = deskLamp(B, brass, M({ color: '#1a1a1a', roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide }), bulbM, [1.25, sh, 0.28], -0.93);
  ctx.point('#ffc98a', 1.8, 2.6, bp.toArray());
  pot(B, M({ color: '#d8d2c6', roughness: 0.7 }), PM.soil, 0.055, 0.08, [1.08, sh, 0.08]); succulent(B, M({ color: '#7fae7a' }), [1.08, sh + 0.075, 0.08], 1.5);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.6), M({ map: rugTex('berbere', '#4a4844', '#8a8278'), roughness: 1 })); rug.rotation.set(-Math.PI / 2, 0, Math.PI / 2); rug.position.set(0, 0.004, -0.8); rug.receiveShadow = true; g.add(rug);

  /* ---------- Mur de gauche : étagères flottantes, cadres ---------- */
  const L = B.at([X0, 0, 0], [0, Math.PI / 2, 0]); // x le long du mur (vers -z), +z vers la pièce
  for (const [y, x0, x1] of [[1.2, -1.6, 0.4], [1.65, -0.9, 1.3], [2.1, -1.6, 0.4]]) {
    L.box(x1 - x0, 0.035, 0.26, oakM, [(x0 + x1) / 2, y, 0.13]); L.box(x1 - x0 - 0.04, 0.01, 0.01, ledM, [(x0 + x1) / 2, y - 0.022, 0.24]);
    const r = rand();
    if (y === 1.2) { bookRow(L, x0 + 0.05, x0 + 0.9, y + 0.018, 0.12, { maxH: 0.26, minH: 0.18, colors: ['#e8e0cc', '#2a2a2a', '#8a7a6a', '#c9a27a', '#4a4a4a'] }); L.add(G.cyl(0.07, 0.06, 0.16, 20), M({ color: '#e8e2d6', roughness: 0.5 }), [x1 - 0.4, y + 0.1, 0.13]); L.add(G.sph(0.06, 16, 12), M({ color: '#2a2a2a', roughness: 0.3 }), [x1 - 0.2, y + 0.078, 0.13]); }
    if (y === 1.65) { pot(L, M({ color: '#e8e2d6', roughness: 0.6 }), PM.soil, 0.08, 0.13, [x0 + 0.3, y + 0.018, 0.13]); trailingPlant(L, PM, [x0 + 0.3, y + 0.16, 0.15], 6, 0.6); bookRow(L, x0 + 0.6, x1 - 0.1, y + 0.018, 0.12, { maxH: 0.28, minH: 0.2, colors: ['#e8e0cc', '#2a2a2a', '#8a7a6a', '#c9a27a', '#4a4a4a', '#5a6a5a'] }); }
    if (y === 2.1) { for (let k = 0; k < 3; k++) L.add(G.cyl(0.05 + k * 0.01, 0.04, 0.12 + k * 0.08, 20), M({ color: pick(['#c9bfb0', '#3a3a3a', '#a87e55']), roughness: 0.5 }), [x0 + 0.3 + k * 0.25, y + 0.08 + k * 0.04, 0.13]); pot(L, M({ color: '#2a2a2a', roughness: 0.6 }), PM.soil, 0.07, 0.11, [x1 - 0.3, y + 0.018, 0.13]); snakePlant(L, PM, [x1 - 0.3, y + 0.13, 0.13], 0.5); }
  }
  framed(B, g, M({ color: '#1a1a1a', roughness: 0.5 }), 'minimal', 0.6, 0.85, [X0 + 0.03, 1.55, 2.2], Math.PI / 2);
  framed(B, g, M({ color: '#a87e55', roughness: 0.5 }), 'bauhaus', 0.45, 0.6, [X0 + 0.03, 1.65, -2.7], Math.PI / 2);
  ctx.onUpdate(wallClock(g, [X0 + 0.02, 2.45, 2.2], Math.PI / 2, 0.15, '#1e2022', '#c9a25a'));

  /* ---------- Coin lecture et plantes ---------- */
  armchair(B, M({ map: fabricTex({ base: '#6a4a3a' }), roughness: 0.6, uv: 3 }), blackOak, [2.6, 0, 2.3], -2.4, '#ffffff');
  B.add(G.cyl(0.2, 0.2, 0.025, 32), blackOak, [1.75, 0.52, 2.85]); B.add(G.cyl(0.015, 0.015, 0.5, 8), steel, [1.75, 0.26, 2.85]); B.add(G.cyl(0.16, 0.18, 0.02, 24), steel, [1.75, 0.01, 2.85]);
  mug(B, M({ color: '#e8e2d6', roughness: 0.4 }), [1.7, 0.53, 2.8]);
  B.add(G.cyl(0.15, 0.17, 0.03, 24), steel, [3.3, 0.015, 3.0]); B.add(G.cyl(0.01, 0.01, 1.5, 8), brass, [3.3, 0.75, 3.0]); B.add(G.cyl(0.16, 0.2, 0.3, 24, true), M({ color: '#e8e0d0', roughness: 0.9, side: THREE.DoubleSide, emissive: '#ffcf90', emissiveIntensity: 0.5 }), [3.3, 1.6, 3.0]);
  ctx.point('#ffcf90', 1.2, 4, [3.3, 1.55, 3.0]);
  pot(B, M({ color: '#2a2a2a', roughness: 0.6 }), PM.soil, 0.24, 0.45, [3.3, 0, -3.1]); ficusPlant(B, PM, [3.3, 0.43, -3.1], 2.0);
  pot(B, M({ color: '#c9bfb0', roughness: 0.7 }), PM.soil, 0.22, 0.38, [-3.3, 0, -3.1]); monsteraPlant(B, PM, [-3.3, 0.36, -3.1], 1.2);
  pot(B, M({ color: '#2a2a2a', roughness: 0.6 }), PM.soil, 0.16, 0.35, [-3.3, 0, 3.0]); snakePlant(B, PM, [-3.3, 0.33, 3.0], 1.2);
  // banquette basse sous la verrière
  B.rbox(0.5, 0.4, 3.0, 0.02, blackOak, [X1 - 0.3, 0.2, -0.4]); B.rbox(0.46, 0.1, 2.9, 0.04, fabric, [X1 - 0.3, 0.45, -0.4], null, '#8a8278');
  for (const [z, c] of [[-1.5, '#a87e55'], [-1.1, '#3a3a3a']]) B.rbox(0.14, 0.4, 0.42, 0.06, fabric, [X1 - 0.12, 0.68, z], [0, 0, 0.15], c);
  for (let k = 0; k < 3; k++) { const t = rnd(0.025, 0.04); B.add(G.box(0.24, t, 0.17), M({ color: pick(['#e8e0cc', '#2a2a2a', '#c9a27a']), roughness: 0.7 }), [X1 - 0.3, 0.5 + k * 0.035 + t / 2, 0.6], [0, rnd(-0.3, 0.3), 0]); }

  B.add(G.plane(2.2, 1.1), blobMat(), [0, 0.003, -1.25], [-Math.PI / 2, 0, 0]);
  B.build(g);
  return { ambience: 'room', exposure: 1.45 };
}
