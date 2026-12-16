// Bureau lumineux : pièce complète avec baie vitrée sur les arbres et la ville
import { THREE, rnd, rand, pick, G, M, builder, woodTex, plasterTex, brickTex, fabricTex, barkTex, skyTexture, skyDome, blobMat, glowSprite, paint, instances, addWind } from './kit.js';
import { sideTable, framed, bookRow, mug, notebook, notebookTex, deskLamp, armchair, sofa, rugTex, wallClock, calendarTex, corkTex, keyboardTex, posterTex } from './props.js';
import { plantMats, pot, monsteraPlant, snakePlant, ficusPlant, trailingPlant, succulent, broadleafTemplate, broadLeafTex, leafMat } from './flora.js';
import { city } from './city.js';

export function bureau(ctx) {
  const { group: g } = ctx;
  const X0 = -4.5, X1 = 4.5, Z0 = -4.2, Z1 = 3.6, H = 3.1;
  const sunDir = [-0.35, 0.55, -1];
  // ciel et dehors
  const skyT = skyTexture({ zenith: '#4f86c6', horizon: '#d6e4ec', ground: '#7a8a6a', sun: sunDir, clouds: 0.45, glow: 0.5 });
  g.add(skyDome(skyT));
  ctx.hemi('#e6eef8', '#d6c8b4', 0.9);
  ctx.sun('#fff1db', 2.4, sunDir, { size: 7, map: 2048, center: [0, 0, -1] });

  const B = builder();
  /* ---------- Matériaux ---------- */
  const fl = woodTex({ base: '#a77a4f', planks: 10, s: 3 });
  const floorM = M({ map: fl.map, bumpMap: fl.bump, bumpScale: 1.5, roughness: 0.45, uv: 0.5 });
  const pl = plasterTex({ base: '#efe9df', s: 4 });
  const wallM = M({ map: pl.map, bumpMap: pl.bump, bumpScale: 0.6, roughness: 0.92, uv: 0.4 });
  const br = brickTex({ rows: 26, cols: 7 });
  const brickM = M({ map: br.map, bumpMap: br.bump, bumpScale: 3, roughness: 0.9, uv: 0.45 });
  const ceilM = M({ color: '#f5f2ec', roughness: 0.95 });
  const trimM = M({ color: '#f7f5f0', roughness: 0.5 });
  const steel = M({ color: '#1c1d1f', roughness: 0.45, metalness: 0.6 });
  const oak = woodTex({ base: '#b88a5a', planks: 1, gaps: false, knots: false, staggered: false, s: 5 });
  const oakM = M({ map: oak.map, bumpMap: oak.bump, bumpScale: 0.4, roughness: 0.42, uv: 0.7 });
  const wal = woodTex({ base: '#6b4630', planks: 1, gaps: false, knots: false, staggered: false, s: 7 });
  const walnutM = M({ map: wal.map, bumpMap: wal.bump, bumpScale: 0.4, roughness: 0.5, uv: 0.8 });
  const beamM = M({ map: woodTex({ base: '#8a6440', planks: 2, gaps: false, s: 9 }).map, roughness: 0.8, uv: 0.5 });
  const fabric = M({ map: fabricTex({ base: '#d9d4ca' }), roughness: 0.95, uv: 3 });
  const ceramic = M({ color: '#ffffff', roughness: 0.35 });
  const potM = M({ color: '#ffffff', roughness: 0.75 });
  const brass = M({ color: '#c9a25a', roughness: 0.3, metalness: 0.9 });
  const bulbM = new THREE.MeshStandardMaterial({ color: '#fff4dc', emissive: '#ffd9a0', emissiveIntensity: 3 });
  const glassM = new THREE.MeshStandardMaterial({ color: '#dfeaf0', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.1, depthWrite: false });
  const PM = plantMats();

  /* ---------- Pièce ---------- */
  B.box(X1 - X0, 0.1, Z1 - Z0, floorM, [0, -0.05, (Z0 + Z1) / 2]);
  B.box(X1 - X0, 0.1, Z1 - Z0, ceilM, [0, H + 0.05, (Z0 + Z1) / 2]);
  // mur de la baie (devant) : ouverture x ∈ [-3.3, 3.3], y ∈ [0.75, 2.75]
  const wx0 = -3.3, wx1 = 3.3, wy0 = 0.75, wy1 = 2.75;
  B.box(X1 - X0, wy0, 0.2, wallM, [0, wy0 / 2, Z0 - 0.1]); B.box(X1 - X0, H - wy1, 0.2, wallM, [0, (H + wy1) / 2, Z0 - 0.1]);
  B.box(wx0 - X0, wy1 - wy0, 0.2, wallM, [(X0 + wx0) / 2, (wy0 + wy1) / 2, Z0 - 0.1]); B.box(X1 - wx1, wy1 - wy0, 0.2, wallM, [(X1 + wx1) / 2, (wy0 + wy1) / 2, Z0 - 0.1]);
  B.box(0.2, H, Z1 - Z0, brickM, [X0 - 0.1, H / 2, (Z0 + Z1) / 2]); // briques à gauche
  B.box(0.2, H, Z1 - Z0, wallM, [X1 + 0.1, H / 2, (Z0 + Z1) / 2]);
  B.box(X1 - X0, H, 0.2, wallM, [0, H / 2, Z1 + 0.1]);
  // plinthes
  B.box(X1 - X0, 0.1, 0.02, trimM, [0, 0.05, Z1 - 0.01]); B.box(0.02, 0.1, Z1 - Z0, trimM, [X1 - 0.01, 0.05, (Z0 + Z1) / 2]);
  B.box(wx0 - X0, 0.1, 0.02, trimM, [(X0 + wx0) / 2, 0.05, Z0 + 0.01]); B.box(X1 - wx1, 0.1, 0.02, trimM, [(X1 + wx1) / 2, 0.05, Z0 + 0.01]); B.box(wx1 - wx0, 0.1, 0.02, trimM, [0, 0.05, Z0 + 0.01]);
  // poutres
  for (const z of [-2.6, -0.2, 2.2]) B.box(X1 - X0, 0.22, 0.18, beamM, [0, H - 0.11, z]);
  // verrière acier
  B.box(wx1 - wx0, 0.05, 0.3, oakM, [0, wy0 - 0.02, Z0 + 0.05]); // appui en chêne
  const fr = (w, h, p) => B.box(w, h, 0.06, steel, p);
  fr(wx1 - wx0 + 0.08, 0.06, [0, wy1, Z0 - 0.06]); fr(wx1 - wx0 + 0.08, 0.05, [0, wy0 + 0.02, Z0 - 0.06]); fr(wx1 - wx0, 0.035, [0, 2.05, Z0 - 0.06]);
  for (let k = 0; k <= 6; k++) fr(k % 6 ? 0.035 : 0.06, wy1 - wy0, [wx0 + k * (wx1 - wx0) / 6, (wy0 + wy1) / 2, Z0 - 0.06]);
  for (let k = 0; k < 12; k++) fr(0.015, 0.7, [wx0 + (k + 0.5) * (wx1 - wx0) / 12, 2.4, Z0 - 0.065]);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(wx1 - wx0, wy1 - wy0), glassM); glass.position.set(0, (wy0 + wy1) / 2, Z0 - 0.07); glass.renderOrder = 2; g.add(glass);
  // radiateur sous la fenêtre
  for (let k = 0; k < 22; k++) B.rbox(0.045, 0.55, 0.08, 0.015, trimM, [-1.1 + k * 0.1, 0.38, Z0 + 0.09]);
  B.add(G.cyl(0.015, 0.015, 2.3, 8), trimM, [0, 0.12, Z0 + 0.09], [0, 0, Math.PI / 2]);

  // rideaux de lin (plis)
  const curtain = (x) => { const geo = new THREE.PlaneGeometry(0.9, 2.95, 36, 1); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const xx = p.getX(i); p.setZ(i, Math.sin(xx * 34) * 0.035 + Math.sin(xx * 11) * 0.02); } geo.computeVertexNormals(); B.add(geo, fabric, [x, 1.55, Z0 + 0.16], null, null, '#ece4d4'); };
  curtain(wx0 - 0.25); curtain(wx1 + 0.25);
  B.add(G.cyl(0.014, 0.014, 7.6, 8), brass, [0, 3.02, Z0 + 0.16], [0, 0, Math.PI / 2]);

  /* ---------- Bureau de travail ---------- */
  const D = B.at([0, 0, -1.25]);
  D.rbox(1.8, 0.035, 0.76, 0.008, oakM, [0, 0.7425, 0]);
  for (const s of [-1, 1]) { D.box(0.035, 0.72, 0.035, steel, [s * 0.86, 0.36, -0.33]); D.box(0.035, 0.72, 0.035, steel, [s * 0.86, 0.36, 0.33]); D.box(0.035, 0.035, 0.66, steel, [s * 0.86, 0.06, 0]); D.box(0.035, 0.035, 0.66, steel, [s * 0.86, 0.705, 0]); }
  D.box(1.68, 0.035, 0.035, steel, [0, 0.705, -0.33]);
  // caisson à tiroirs
  D.rbox(0.42, 0.6, 0.6, 0.01, walnutM, [0.55, 0.32, -0.05]); for (const y of [0.18, 0.38, 0.55]) { D.box(0.4, 0.004, 0.005, steel, [0.55, y + 0.08, 0.25]); D.box(0.12, 0.012, 0.02, brass, [0.55, y, 0.26]); }
  // objets bas au centre (pour ne pas masquer les fenêtres)
  const kb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.018, 0.13), [steel, steel, new THREE.MeshStandardMaterial({ map: keyboardTex(), roughness: 0.6 }), steel, steel, steel]); kb.position.set(0, 0.77, -1.03); kb.rotation.x = 0.04; kb.castShadow = true; g.add(kb);
  D.rbox(0.06, 0.022, 0.1, 0.01, M({ color: '#e8e8e6', roughness: 0.4 }), [0.33, 0.771, 0.2]);
  notebook(D, M({ color: '#2f5d50', roughness: 0.7 }), new THREE.MeshStandardMaterial({ map: notebookTex(), roughness: 0.9 }), [-0.45, 0.76, 0.05], 0.12);
  D.add(G.cyl(0.004, 0.004, 0.15, 6), M({ color: '#1f3b6e' }), [-0.2, 0.764, 0.12], [Math.PI / 2, 0, 0.5]);
  mug(D, ceramic, [0.42, 0.76, -0.12]);
  D.rbox(0.075, 0.008, 0.15, 0.006, M({ color: '#111', roughness: 0.2 }), [0.25, 0.764, -0.2], [0, 0.3, 0]); // téléphone
  // côtés : lampe, plante, livres
  const sh = sideTable(B, oakM, steel, [1.2, 0, 0.2]);
  const bulbPos = deskLamp(B, steel, M({ color: '#2f6e5a', roughness: 0.45, side: THREE.DoubleSide }), bulbM, [1.25, sh, 0.28], -0.93);
  ctx.point('#ffcf8f', 1.2, 2.5, bulbPos.toArray());
  pot(B, potM, PM.soil, 0.06, 0.09, [1.08, sh, 0.08]); succulent(B, M({ color: '#7fae7a', roughness: 0.7 }), [1.08, sh + 0.08, 0.08], 1.6);
  let yy = 0.76; for (let k = 0; k < 2; k++) { const t = rnd(0.02, 0.04); D.box(rnd(0.2, 0.26), t, rnd(0.15, 0.2), M({ color: pick(['#8c2f2a', '#1f3b5c', '#d9b45a', '#e8e0cc']), roughness: 0.7 }), [-0.78, yy + t / 2, 0.22], [0, rnd(-0.3, 0.3), 0]); yy += t; }
  // tapis
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.4), M({ map: rugTex('berbere'), roughness: 1 })); rug.rotation.set(-Math.PI / 2, 0, Math.PI / 2); rug.position.set(0, 0.004, -0.9); rug.receiveShadow = true; g.add(rug);

  /* ---------- Bibliothèque (mur de droite) ---------- */
  const S = B.at([X1 - 0.2, 0, -0.4], [0, -Math.PI / 2, 0]); // repère : x le long du mur, +z vers la pièce
  const SW = 2.8, SH = 2.4;
  S.box(0.04, SH, 0.38, walnutM, [-SW / 2, SH / 2, 0]); S.box(0.04, SH, 0.38, walnutM, [SW / 2, SH / 2, 0]); S.box(0.04, SH, 0.38, walnutM, [0, SH / 2, 0]);
  S.box(SW, SH, 0.02, walnutM, [0, SH / 2, -0.19]);
  for (let k = 0; k < 6; k++) S.box(SW + 0.04, 0.035, 0.38, walnutM, [0, 0.05 + k * 0.46, 0]);
  for (let k = 0; k < 5; k++) for (const side of [-1, 1]) {
    const y = 0.07 + k * 0.46, xa = side < 0 ? -SW / 2 + 0.03 : 0.03, xb = side < 0 ? -0.03 : SW / 2 - 0.03;
    const r = rand();
    if (k === 2 && side > 0) { bookRow(S, xa, xa + 0.6, y, 0.02); pot(S, potM, PM.soil, 0.08, 0.13, [xb - 0.25, y, 0]); trailingPlant(S, PM, [xb - 0.25, y + 0.14, 0.04], 7, 0.7); continue; }
    if (k === 4 && side < 0) { S.add(G.sph(0.11, 24, 16), M({ color: '#5a8ab0', roughness: 0.5 }), [xa + 0.25, y + 0.2, 0]); S.add(G.torus(0.125, 0.006, 6, 32, Math.PI), brass, [xa + 0.25, y + 0.2, 0], [0, 0, 0.4]); S.add(G.cyl(0.05, 0.06, 0.06, 16), brass, [xa + 0.25, y + 0.03, 0]); bookRow(S, xa + 0.5, xb, y, 0.02); continue; }
    if (k === 1 && side < 0) { bookRow(S, xa, xa + 0.7, y, 0.02); S.add(G.cyl(0.05, 0.06, 0.24, 20), M({ color: '#c9b8a0', roughness: 0.6 }), [xb - 0.25, y + 0.12, 0]); for (let j = 0; j < 5; j++) S.add(G.cyl(0.003, 0.003, 0.35, 4), M({ color: '#a08a60' }), [xb - 0.25 + rnd(-0.02, 0.02), y + 0.35, rnd(-0.02, 0.02)], [rnd(-0.2, 0.2), 0, rnd(-0.2, 0.2)]); continue; }
    if (k === 0 && side > 0) { for (let j = 0; j < 3; j++) S.rbox(0.36, 0.3, 0.3, 0.02, M({ color: '#d8cdb8', roughness: 0.95 }), [xa + 0.2 + j * 0.42, y + 0.15, 0]); continue; }
    if (r < 0.2) { bookRow(S, xa, xb - 0.45, y, 0.02); framedSmall(S, g, xb - 0.2, y, side); continue; }
    bookRow(S, xa, xb, y, 0.02);
  }
  pot(S, potM, PM.soil, 0.09, 0.15, [-0.9, SH, 0]); trailingPlant(S, PM, [-0.9, SH + 0.16, 0.05], 8, 1.1);
  pot(S, potM, PM.soil, 0.08, 0.13, [0.9, SH, 0]); snakePlant(S, PM, [0.9, SH + 0.13, 0], 0.7);
  function framedSmall(V, group, x, y, side) { const w = 0.22, h = 0.28; V.box(w, h, 0.02, M({ color: '#2b2b2b' }), [x, y + h / 2, -0.05], [-0.12, 0, 0]); }

  /* ---------- Coin lecture (fond droite) ---------- */
  armchair(B, fabric, oakM, [3.2, 0, 2.3], -2.3, '#4f6f63');
  B.add(G.cyl(0.25, 0.25, 0.03, 32), oakM, [2.3, 0.55, 2.9]); B.add(G.cyl(0.02, 0.02, 0.54, 8), steel, [2.3, 0.27, 2.9]); B.add(G.cyl(0.18, 0.2, 0.02, 24), steel, [2.3, 0.01, 2.9]);
  mug(B, M({ color: '#c2410c', roughness: 0.4 }), [2.25, 0.565, 2.85]);
  // lampadaire arc
  B.add(G.cyl(0.18, 0.2, 0.04, 24), M({ color: '#e8e4dc', roughness: 0.3 }), [3.9, 0.02, 3.1]); B.add(G.cyl(0.012, 0.012, 1.8, 8), brass, [3.9, 0.9, 3.1]);
  B.add(G.torus(0.5, 0.012, 6, 24, Math.PI / 2), brass, [3.4, 1.8, 3.1], [0, 0, 0]); B.add(G.cyl(0.05, 0.16, 0.18, 24, true), M({ color: '#1f1f1f', side: THREE.DoubleSide }), [2.9, 1.72, 3.1]);
  B.add(G.sph(0.04, 12, 8), bulbM, [2.9, 1.66, 3.1]);
  // grande plante dans l'angle
  pot(B, M({ color: '#c96f4a', roughness: 0.85 }), PM.soil, 0.24, 0.42, [3.9, 0, -3.65]); ficusPlant(B, PM, [3.9, 0.4, -3.65], 1.9);

  /* ---------- Mur de briques (gauche) : galerie, buffet, liège ---------- */
  const L = B.at([X0 + 0.01, 0, 0], [0, Math.PI / 2, 0]); // x le long du mur (vers -z = gauche), +z vers la pièce
  // buffet bas
  L.rbox(2.2, 0.62, 0.45, 0.01, walnutM, [1.2, 0.42, 0.24]);
  for (let k = 0; k < 4; k++) { L.box(0.53, 0.56, 0.005, oakM, [1.2 - 0.825 + k * 0.55, 0.42, 0.468]); L.add(G.cyl(0.008, 0.008, 0.1, 8), brass, [1.2 - 0.825 + k * 0.55 + (k % 2 ? -0.2 : 0.2), 0.45, 0.48]); }
  for (const x of [0.2, 2.2]) for (const z of [0.05, 0.42]) L.add(G.cyl(0.015, 0.01, 0.12, 8), walnutM, [x, 0.06, z]);
  // sur le buffet : vase, plante, livres, tourne-disque
  L.add(G.cyl(0.07, 0.05, 0.28, 24), M({ color: '#2f4f6a', roughness: 0.25 }), [0.4, 0.87, 0.24]);
  for (let j = 0; j < 6; j++) L.add(G.cyl(0.003, 0.003, 0.45, 4), PM.stem, [0.4 + rnd(-0.03, 0.03), 1.1, 0.24 + rnd(-0.03, 0.03)], [rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3)]);
  for (let j = 0; j < 14; j++) L.add(G.plane(0.08, 0.08), PM.ficus, [0.4 + rnd(-0.12, 0.12), 1.2 + rnd(0, 0.2), 0.24 + rnd(-0.12, 0.12)], [rnd(0, 3), rnd(0, 3), 0]);
  L.rbox(0.42, 0.08, 0.34, 0.01, oakM, [1.3, 0.77, 0.24]); L.add(G.cyl(0.15, 0.15, 0.006, 32), M({ color: '#111', roughness: 0.3 }), [1.27, 0.815, 0.24]); L.add(G.cyl(0.03, 0.03, 0.007, 16), M({ color: '#c2410c' }), [1.27, 0.817, 0.24]);
  L.box(0.012, 0.012, 0.2, brass, [1.45, 0.82, 0.24], [0, 0.4, 0]);
  bookRow(L, 1.75, 2.2, 0.73, 0.24, { maxH: 0.28, minH: 0.2 });
  // grande monstera à côté du buffet
  pot(B, M({ color: '#e9e4da', roughness: 0.8 }), PM.soil, 0.22, 0.38, [X0 + 0.45, 0, -3.6]); monsteraPlant(B, PM, [X0 + 0.45, 0.36, -3.6], 1.3);
  // galerie de cadres au-dessus du buffet
  framed(B, g, M({ color: '#1c1c1c', roughness: 0.5 }), 'montagnes', 0.6, 0.85, [X0 + 0.04, 1.55, -0.7], Math.PI / 2);
  framed(B, g, M({ color: '#b88a5a', roughness: 0.5 }), 'botanique', 0.46, 0.62, [X0 + 0.04, 1.45, -1.45], Math.PI / 2);
  framed(B, g, M({ color: '#f1efe9', roughness: 0.5 }), 'bauhaus', 0.42, 0.56, [X0 + 0.04, 1.75, -2.05], Math.PI / 2);
  framed(B, g, M({ color: '#1c1c1c', roughness: 0.5 }), 'vague', 0.42, 0.42, [X0 + 0.04, 1.2, -2.05], Math.PI / 2);
  // liège et calendrier (vers l'arrière)
  const cork = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.87), M({ map: corkTex(), roughness: 0.95 })); cork.position.set(X0 + 0.035, 1.55, 1.1); cork.rotation.y = Math.PI / 2; cork.receiveShadow = true; g.add(cork);
  L.box(1.36, 0.93, 0.025, oakM, [-1.1, 1.55, 0.01]);
  const cal = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.48), M({ map: calendarTex(), roughness: 0.9 })); cal.position.set(X0 + 0.03, 1.5, 2.3); cal.rotation.y = Math.PI / 2; g.add(cal);
  // banc et plantes sous le liège
  L.rbox(1.4, 0.05, 0.38, 0.01, oakM, [-1.1, 0.45, 0.2]); for (const x of [-1.7, -0.5]) L.box(0.05, 0.45, 0.34, steel, [x, 0.225, 0.2]);
  pot(L, potM, PM.soil, 0.12, 0.2, [-1.5, 0.47, 0.2]); snakePlant(L, PM, [-1.5, 0.66, 0.2], 1);
  pot(L, M({ color: '#c96f4a', roughness: 0.85 }), PM.soil, 0.1, 0.16, [-0.8, 0.47, 0.2]); monsteraPlant(L, PM, [-0.8, 0.62, 0.2], 0.55);

  /* ---------- Mur du fond : canapé, affiches, horloge, porte, tableau blanc ---------- */
  const Bk = B.at([0, 0, Z1], [0, Math.PI, 0]); // +x local = -x monde ; +z vers la pièce
  sofa(Bk, fabric, steel, [0.4, 0, 0.5], 0, 2.3, '#8b8f86', ['#c2410c', '#e3d6b8', '#2f5d50']);
  framed(B, g, M({ color: '#222', roughness: 0.5 }), 'systeme', 0.9, 1.2, [-0.4, 1.75, Z1 - 0.03], Math.PI);
  framed(B, g, M({ color: '#b88a5a', roughness: 0.5 }), 'citation', 0.5, 0.68, [-1.45, 1.6, Z1 - 0.03], Math.PI);
  ctx.onUpdate(wallClock(g, [0.75, 2.15, Z1 - 0.02], Math.PI, 0.17));
  // porte
  Bk.box(0.95, 2.1, 0.04, M({ color: '#e9e5dd', roughness: 0.6 }), [3.2, 1.05, 0.03]); Bk.box(1.07, 0.06, 0.06, trimM, [3.2, 2.13, 0.04]); for (const s of [-1, 1]) Bk.box(0.06, 2.1, 0.06, trimM, [3.2 + s * 0.505, 1.05, 0.04]);
  Bk.add(G.cyl(0.012, 0.012, 0.13, 8), brass, [2.85, 1.02, 0.1], [0, 0, Math.PI / 2]); Bk.box(0.04, 0.14, 0.012, brass, [2.82, 1.0, 0.055]);
  for (let k = 0; k < 4; k++) Bk.add(G.cyl(0.008, 0.008, 0.08, 8), brass, [3.9 - k * 0.14, 1.75, 0.06], [Math.PI / 2, 0, 0]);
  // tableau blanc (côté droit du mur du fond)
  const wbT = paint(1024, 560, (c, w, h) => { c.fillStyle = '#fbfbf8'; c.fillRect(0, 0, w, h); c.font = '600 54px Inter, sans-serif'; c.fillStyle = '#2b59c3'; c.fillText('Idées', 40, 80); c.fillStyle = '#c2410c'; c.font = '400 40px Inter, sans-serif'; c.fillText('• P(a < X ≤ b) = F(b) − F(a)', 40, 170); c.fillText('• E[X] = Σ xᵢ · P(X = xᵢ)', 40, 240); c.fillStyle = '#2f9e6a'; c.fillText('• tester, vérifier, recommencer', 40, 310); c.strokeStyle = '#2b59c3'; c.lineWidth = 6; c.beginPath(); for (let x = 0; x < 360; x += 4) c.lineTo(560 + x, 470 - Math.exp(-((x - 180) ** 2) / 4000) * 220); c.stroke(); c.beginPath(); c.moveTo(540, 470); c.lineTo(960, 470); c.stroke(); });
  const wb = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.93), new THREE.MeshStandardMaterial({ map: wbT, roughness: 0.25 })); wb.position.set(2.3, 1.55, Z1 - 0.035); wb.rotation.y = Math.PI; g.add(wb);
  Bk.box(1.76, 0.99, 0.02, M({ color: '#b9bcc0', roughness: 0.3, metalness: 0.7 }), [-2.3, 1.55, 0.01]);
  Bk.box(0.6, 0.03, 0.06, M({ color: '#b9bcc0', metalness: 0.7, roughness: 0.3 }), [-2.3, 1.07, 0.04]);

  /* ---------- Plafond : suspensions ---------- */
  for (const [x, z] of [[0, -1.25], [-0.4, 2.6]]) {
    B.add(G.cyl(0.004, 0.004, 0.75, 4), steel, [x, H - 0.375, z]); B.add(G.cyl(0.06, 0.06, 0.03, 16), steel, [x, H - 0.015, z]);
    B.add(G.cone(0.2, 0.18, 32), M({ color: '#2b2e30', roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide }), [x, H - 0.82, z]);
    B.add(G.sph(0.05, 16, 12), bulbM, [x, H - 0.9, z]);
  }
  ctx.point('#ffd6a0', 1.5, 5, [-0.4, H - 1, 2.6]);

  // ombres de contact
  const blob = blobMat(); for (const [x, z, w, d] of [[0, -1.25, 2.1, 1.0], [-0.4, Z1 - 0.5, 2.6, 1.2], [3.2, 2.3, 1.1, 1.1], [X0 + 0.25, -1.2, 0.7, 2.5], [X1 - 0.2, -0.4, 0.6, 3.0]]) B.add(G.plane(w, d), blob, [x, 0.003, z], [-Math.PI / 2, 0, 0]);
  B.build(g);

  /* ---------- Dehors : arbres et ville ---------- */
  const gy = -6.5; // le bureau est au 2e étage
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), M({ color: '#6f8a55', roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.y = gy; ground.receiveShadow = true; g.add(ground);
  const street = new THREE.Mesh(new THREE.PlaneGeometry(400, 9), M({ color: '#55575a', roughness: 0.9 })); street.rotation.x = -Math.PI / 2; street.position.set(0, gy + 0.02, -24); g.add(street);
  const bark = barkTex({ s: 12 }), barkM = M({ map: bark.map, bumpMap: bark.bump, roughness: 0.95 });
  const lm = leafMat(broadLeafTex(100, 48, 30));
  const tpl = [broadleafTemplate(barkM, lm, { h: 11, crown: 3.6, clusters: 26 }), broadleafTemplate(barkM, lm, { h: 9, crown: 3, clusters: 22 })];
  const trees = [[-5, -9], [1.5, -10.5], [7, -8.5], [-11, -12], [12, -12], [-2, -15], [5, -16], [-8, -18], [15, -17], [-15, -15]];
  tpl.forEach((T, ti) => { const list = trees.filter((_, i) => i % 2 === ti).map(([x, z]) => ({ x: x + rnd(-1, 1), y: gy, z, ry: rnd(0, 6.28), s: rnd(0.9, 1.15), c: `hsl(0,0%,${rnd(85, 100)}%)` })); for (const [mat, geo] of T) g.add(instances(geo, mat, list)); });
  ctx.fog('#cfdde6', 60, 300);
  city(g, { count: 50, rMin: 110, rMax: 230, a0: -1.3, a1: 1.3, y0: gy, hMin: 14, hMax: 45 });

  return { ambience: 'room', exposure: 1.0 };
}
