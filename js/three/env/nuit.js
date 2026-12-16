// Toit-terrasse sous les étoiles : ville illuminée, pergola et guirlandes, oliviers, télescope
import { THREE, rnd, rand, pick, G, M, builder, woodTex, plasterTex, fabricTex, barkTex, paint, skyTexture, skyDome, blobMat, glowSprite, instances, addWind, smooth } from './kit.js';
import { sideTable, framed, mug, notebook, notebookTex, deskLamp, sofa, rugTex, bookMat, posterTex } from './props.js';
import { plantMats, pot, trailingPlant, ficusPlant, leafMat, broadLeafTex, limb, snakePlant } from './flora.js';
import { city } from './city.js';

export function nuit(ctx) {
  const { group: g, time } = ctx;
  const moonDir = new THREE.Vector3(0.45, 0.55, -0.7).normalize();
  g.add(skyDome(skyTexture({ zenith: '#03050d', horizon: '#2a2440', ground: '#0a0a12', sun: moonDir.toArray(), sunColor: '#8090c0', glow: 0.25, glowPow: 12, clouds: 0.18, cloudColor: '#3a3a55', cloudShade: '#12141f', hexp: 0.35, haze: '#4a3a50' })));
  ctx.fog('#1a1a2a', 80, 420);
  ctx.hemi('#7080b8', '#2a2030', 0.5);
  ctx.sun('#b8c8ff', 0.9, moonDir.toArray(), { size: 9, map: 2048, far: 60 });

  /* ---------- Ciel : étoiles, voie lactée, lune ---------- */
  const N = 6000, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), c = new THREE.Color(), axis = new THREE.Vector3(1, 0, 0.3).normalize();
  for (let i = 0; i < N; i++) {
    let v; if (i < 2600) { const a = rnd(0, 6.28), b = (rand() + rand() + rand() - 1.5) * 0.12; v = new THREE.Vector3(Math.cos(a), b + 0.1, Math.sin(a)).applyAxisAngle(axis, 0.95); }
    else v = new THREE.Vector3(rnd(-1, 1), rnd(-0.05, 1), rnd(-1, 1));
    if (v.y < 0.02) v.y = Math.abs(v.y) + 0.02;
    v.normalize().multiplyScalar(320); pos.set([v.x, v.y, v.z], i * 3);
    c.setHSL(i < 2600 ? rnd(0.58, 0.75) : rnd(0.55, 0.65), rnd(0.2, 0.5), rnd(0.45, 0.95)); if (rand() < 0.05) c.setHSL(0.08, 0.6, 0.8); col.set([c.r, c.g, c.b], i * 3);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true, depthWrite: false })); g.add(stars);
  // brume de la voie lactée
  const mwT = paint(1024, 128, (cx, w, h) => { for (let k = 0; k < 700; k++) { const x = rnd(0, w), y = h / 2 + (rand() + rand() - 1) * h * 0.3, r = rnd(6, 26); const gr = cx.createRadialGradient(x, y, 0, x, y, r); const a = rnd(0.03, 0.09); gr.addColorStop(0, `rgba(${rand() < 0.3 ? '200,170,220' : '170,180,230'},${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = gr; cx.fillRect(x - r, y - r, r * 2, r * 2); } for (let k = 0; k < 40; k++) { cx.fillStyle = 'rgba(0,0,0,0.25)'; cx.beginPath(); cx.ellipse(rnd(0, w), h / 2 + rnd(-8, 8), rnd(20, 60), rnd(2, 6), 0, 0, 7); cx.fill(); } });
  const mw = new THREE.Mesh(new THREE.CylinderGeometry(310, 310, 120, 64, 1, true), new THREE.MeshBasicMaterial({ map: mwT, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, fog: false }));
  mw.rotation.set(0, 0, 0); mw.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 1, 0).applyAxisAngle(axis, 0.95)); mw.renderOrder = -9; g.add(mw);
  const moonT = paint(256, 256, (cx, w) => { cx.fillStyle = '#e8e4d6'; cx.fillRect(0, 0, w, w); for (let k = 0; k < 60; k++) { const x = rnd(0, w), y = rnd(0, w), r = rnd(4, 28); cx.fillStyle = `rgba(120,115,105,${rnd(0.1, 0.35)})`; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); cx.strokeStyle = 'rgba(255,255,250,0.2)'; cx.lineWidth = 1.5; cx.stroke(); } });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(9, 32, 16), new THREE.MeshBasicMaterial({ map: moonT, fog: false })); moon.position.copy(moonDir).multiplyScalar(300); g.add(moon);
  const halo = glowSprite('#a8b8f0', 90, 0.35); halo.position.copy(moon.position).multiplyScalar(0.97); g.add(halo);

  /* ---------- Ville en contrebas ---------- */
  const gy = -42;
  city(g, { count: 150, rMin: 50, rMax: 280, a0: -Math.PI, a1: Math.PI, y0: gy, hMin: 14, hMax: 50, night: true });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ color: '#0c0d12', roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.y = gy; g.add(ground);
  const ln = 1500, lp = new Float32Array(ln * 3), lc = new Float32Array(ln * 3);
  for (let i = 0; i < ln; i++) { const street = i % 2, a = rnd(0, 6.28), r = rnd(25, 280); let x = Math.cos(a) * r, z = Math.sin(a) * r; if (street) x = Math.round(x / 40) * 40; else z = Math.round(z / 40) * 40; lp.set([x, gy + 0.5, z], i * 3); c.set(rand() < 0.8 ? '#ffb060' : '#e0e8ff'); lc.set([c.r, c.g, c.b], i * 3); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lg.setAttribute('color', new THREE.BufferAttribute(lc, 3));
  g.add(new THREE.Points(lg, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, fog: false, toneMapped: false })));
  const beacons = []; for (let k = 0; k < 6; k++) { const s = glowSprite('#ff3030', 3, 0.9); const a = rnd(-2.5, 2.5), r = rnd(80, 200); s.position.set(Math.sin(a) * r, gy + rnd(60, 90), -Math.cos(a) * r); g.add(s); beacons.push(s); }

  const B = builder();
  /* ---------- Toit-terrasse ---------- */
  const dk = woodTex({ base: '#7a5a42', planks: 9, s: 61 }), deckM = M({ map: dk.map, bumpMap: dk.bump, bumpScale: 1.5, roughness: 0.75, uv: 0.6 });
  const cc = plasterTex({ base: '#8a8a86', s: 62, speck: 600, stains: 12 }), concrete = M({ map: cc.map, bumpMap: cc.bump, bumpScale: 1, roughness: 0.9, uv: 0.5 });
  const X0 = -4.6, X1 = 4.6, Z0 = -4.2, Z1 = 4.4;
  B.box(X1 - X0, 0.1, Z1 - Z0, deckM, [0, -0.05, (Z0 + Z1) / 2]);
  B.box(X1 - X0 + 2, 1, Z1 - Z0 + 2, concrete, [0, -0.6, (Z0 + Z1) / 2]);
  B.box(X1 - X0 + 2, 40, Z1 - Z0 + 2, M({ color: '#2a2a30', roughness: 0.9, map: paint(256, 256, (cx, w, h) => { cx.fillStyle = '#5a5a64'; cx.fillRect(0, 0, w, h); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { cx.fillStyle = rand() < 0.4 ? '#ffcf8a' : '#1a1b22'; cx.fillRect(x * 64 + 14, y * 64 + 14, 36, 40); } }), uv: 1 / 3 }), [0, -21.1, (Z0 + Z1) / 2]);
  // parapet bas + verre
  const glassM = new THREE.MeshStandardMaterial({ color: '#c8d8e8', roughness: 0.05, transparent: true, opacity: 0.12, depthWrite: false });
  const steel = M({ color: '#2a2b2e', roughness: 0.35, metalness: 0.8 });
  const edge = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; B.add(G.box(L + 0.3, 0.45, 0.3), concrete, [cx, 0.225, cz], [0, ry, 0]); B.add(G.box(L + 0.3, 0.05, 0.08), steel, [cx, 1.08, cz], [0, ry, 0]); const gm = new THREE.Mesh(new THREE.PlaneGeometry(L, 0.6), glassM); gm.position.set(cx, 0.76, cz); gm.rotation.y = ry; g.add(gm); for (let k = 0; k <= Math.round(L / 1.5); k++) { const t = k / Math.round(L / 1.5); B.add(G.box(0.04, 0.65, 0.04), steel, [x0 + (x1 - x0) * t, 0.77, z0 + (z1 - z0) * t]); } };
  edge(X0, Z0, X1, Z0); edge(X0, Z0, X0, Z1); edge(X1, Z0, X1, Z1);
  // édicule d'accès (fond gauche)
  const hut = B.at([-3.2, 0, 3.5]);
  hut.box(2.4, 2.6, 1.6, M({ map: plasterTex({ base: '#cfc8bc', s: 63 }).map, roughness: 0.95, uv: 0.5 }), [0, 1.3, 0.3]);
  hut.box(2.6, 0.12, 1.8, concrete, [0, 2.66, 0.3]);
  hut.box(0.9, 2.05, 0.05, M({ color: '#3a4a52', roughness: 0.5, metalness: 0.4 }), [0.5, 1.025, -0.5]); hut.add(G.cyl(0.012, 0.012, 0.12, 8), M({ color: '#c9a25a', metalness: 0.9, roughness: 0.3 }), [0.15, 1.0, -0.56], [0, 0, Math.PI / 2]);
  hut.box(0.16, 0.2, 0.1, steel, [-0.6, 2.1, -0.53]); hut.add(G.sph(0.06, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffe0b0' }), [-0.6, 2.03, -0.58]);
  const wl = glowSprite('#ffc890', 0.7, 0.6); wl.position.set(-3.8, 2.03, 2.92); g.add(wl);
  framed(B, g, M({ color: '#1c1c1c', roughness: 0.5 }), 'ciel', 0.5, 0.7, [-3.75, 1.4, 2.46], Math.PI, { glass: true });

  /* ---------- Bureau d'observation ---------- */
  const wal = woodTex({ base: '#6b4630', planks: 1, gaps: false, knots: false, staggered: false, s: 64 }), walnut = M({ map: wal.map, bumpMap: wal.bump, bumpScale: 0.4, roughness: 0.45, uv: 0.8 });
  const brass = M({ color: '#c9a25a', roughness: 0.3, metalness: 0.9 });
  const D = B.at([0, 0, -1.25]);
  D.rbox(1.7, 0.04, 0.75, 0.01, walnut, [0, 0.73, 0]);
  for (const [x, z] of [[-0.8, -0.32], [0.8, -0.32], [-0.8, 0.32], [0.8, 0.32]]) D.add(G.cyl(0.02, 0.014, 0.71, 10), walnut, [x, 0.355, z]);
  D.rbox(1.55, 0.1, 0.6, 0.01, walnut, [0, 0.66, 0]);
  const chart = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.36), new THREE.MeshStandardMaterial({ map: posterTex('ciel', 512, 368), roughness: 0.9 })); chart.rotation.set(-Math.PI / 2, 0, 0.08); chart.position.set(-0.3, 0.752, -1.17); chart.receiveShadow = true; g.add(chart);
  notebook(D, M({ color: '#1f3b5c', roughness: 0.7 }), new THREE.MeshStandardMaterial({ map: notebookTex(), roughness: 0.9 }), [0.25, 0.75, 0.12], -0.15);
  mug(D, M({ color: '#e9e4da', roughness: 0.35 }), [0.55, 0.75, -0.15]);
  const bulbM = new THREE.MeshStandardMaterial({ color: '#fff4dc', emissive: '#ffcf8a', emissiveIntensity: 3 });
  const sh = sideTable(B, walnut, steel, [-1.2, 0, 0.2]);
  const bp = deskLamp(B, brass, M({ color: '#1f4a3a', roughness: 0.35, metalness: 0.3, side: THREE.DoubleSide }), bulbM, [-1.25, sh, 0.28], -2.21);
  ctx.point('#ffc98a', 2.2, 3, bp.toArray());
  // bougies
  const candleM = M({ color: '#f3ead8', roughness: 0.6, emissive: '#ff9a40', emissiveIntensity: 0.15 }), flameM = new THREE.MeshBasicMaterial({ color: '#ffd28a' });
  const candles = (x, z, y, n = 3) => { for (let k = 0; k < n; k++) { const h = rnd(0.06, 0.14), xx = x + rnd(-0.06, 0.06), zz = z + rnd(-0.06, 0.06); B.add(G.cyl(0.025, 0.025, h, 14), candleM, [xx, y + h / 2, zz]); B.add(G.cone(0.007, 0.022, 6), flameM, [xx, y + h + 0.014, zz]); const s = glowSprite('#ffaa50', 0.14, 0.8); s.position.set(xx, y + h + 0.015, zz); g.add(s); } };
  candles(1.15, 0.15, sideTable(B, walnut, steel, [1.15, 0, 0.15]), 3);
  // télescope
  const tel = B.at([2.1, 0, -1.9], [0, -0.6, 0]);
  for (let k = 0; k < 3; k++) { const a = k * 2.094; limb(tel, steel, [Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38], [0, 1.05, 0], 0.018, 0.014, 8); }
  tel.add(G.cyl(0.05, 0.05, 0.1, 12), steel, [0, 1.1, 0]); tel.add(G.sph(0.06, 12, 8), steel, [0, 1.18, 0]);
  const tube = tel.at([0, 1.25, 0], [0, 0, 0.75]);
  tube.add(G.cyl(0.085, 0.085, 1.1, 28), M({ color: '#e8e8ec', roughness: 0.3, metalness: 0.2 }), [0, 0.1, 0]);
  tube.add(G.cyl(0.095, 0.095, 0.08, 28), steel, [0, 0.66, 0]); tube.add(G.cyl(0.095, 0.095, 0.05, 28), brass, [0, -0.42, 0]);
  tube.add(G.cyl(0.02, 0.02, 0.12, 10), steel, [0.1, -0.35, 0], [0, 0, Math.PI / 2 - 0.3]); tube.add(G.cyl(0.025, 0.025, 0.35, 10), steel, [0.1, 0.2, 0.09]);
  tube.add(new THREE.CircleGeometry(0.083, 28), M({ color: '#0a1020', roughness: 0.05, metalness: 0.3 }), [0, 0.705, 0], [-Math.PI / 2, 0, 0]);

  /* ---------- Coin salon sous la pergola ---------- */
  const fabric = M({ map: fabricTex({ base: '#cfc8bb' }), roughness: 1, uv: 3 });
  sofa(B, fabric, steel, [0.6, 0, 3.6], Math.PI, 2.4, '#b9b2a6', ['#2f5d50', '#c2410c', '#d9b45a', '#2f5d50']);
  B.rbox(1.0, 0.06, 0.6, 0.01, walnut, [0.6, 0.42, 2.5]); for (const [x, z] of [[0.15, 2.25], [1.05, 2.25], [0.15, 2.75], [1.05, 2.75]]) B.box(0.04, 0.4, 0.04, steel, [x, 0.2, z]);
  candles(0.4, 2.5, 0.45, 3); mug(B, M({ color: '#c2410c', roughness: 0.4 }), [0.85, 0.45, 2.45]);
  const bm = bookMat(); B.add(G.box(0.24, 0.035, 0.17), bm, [0.95, 0.468, 2.62], [0, 0.4, 0], null, '#1f3b5c');
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.4), M({ map: rugTex('classique', '#3a3f4a', '#c9a25a'), roughness: 1 })); rug.rotation.set(-Math.PI / 2, 0, Math.PI / 2); rug.position.set(0.6, 0.004, 2.8); rug.receiveShadow = true; g.add(rug);
  // pergola
  const beamM = M({ map: woodTex({ base: '#5a4030', planks: 1, gaps: false, staggered: false, s: 66 }).map, roughness: 0.85, uv: 0.8 });
  const posts = [[-1.4, 1.4], [2.8, 1.4], [-1.4, 4.2], [2.8, 4.2]];
  for (const [x, z] of posts) B.box(0.12, 2.6, 0.12, beamM, [x, 1.3, z]);
  for (const z of [1.4, 4.2]) B.box(4.5, 0.16, 0.08, beamM, [0.7, 2.62, z]);
  for (let k = 0; k < 8; k++) B.box(0.06, 0.1, 3.2, beamM, [-1.4 + k * 0.6, 2.75, 2.8]);
  // plante grimpante sur les poteaux avant
  const PM = plantMats();
  for (const [x, z] of posts.slice(0, 2)) for (let k = 0; k < 40; k++) { const y = rnd(0.2, 2.7), a = rnd(0, 6.28); B.add(G.plane(0.09, 0.09), PM.heart, [x + Math.cos(a) * 0.09, y, z + Math.sin(a) * 0.09], [rnd(-1, 1), a, rnd(-1, 1)]); }
  for (let k = 0; k < 90; k++) B.add(G.plane(0.1, 0.1), PM.heart, [rnd(-1.4, 2.8), 2.8 + rnd(-0.05, 0.08), rnd(1.4, 4.2)], [rnd(-2, -1), rnd(0, 6), 0]);
  // guirlandes en zigzag
  const bulbs = [], gM = new THREE.MeshBasicMaterial({ color: '#ffe2b0' }), wire = M({ color: '#111', roughness: 0.6 });
  const strand = (a, b, n, sag) => { let prev = null; for (let k = 0; k <= n; k++) { const t = k / n, p = new THREE.Vector3().lerpVectors(a, b, t); p.y -= Math.sin(t * Math.PI) * sag; if (prev) limb(B, wire, prev.toArray(), p.toArray(), 0.003, 0.003, 3); prev = p; if (k && k < n) { B.add(G.sph(0.025, 8, 6), gM, [p.x, p.y - 0.04, p.z]); bulbs.push(p.clone().setY(p.y - 0.04)); } } };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  strand(V(-1.4, 2.55, 1.4), V(2.8, 2.55, 4.2), 12, 0.3); strand(V(2.8, 2.55, 1.4), V(-1.4, 2.55, 4.2), 12, 0.3);
  strand(V(-1.4, 2.5, 1.4), V(-4.4, 2.3, -3.9), 14, 0.45); strand(V(2.8, 2.5, 1.4), V(4.4, 2.3, -3.9), 14, 0.45);
  B.add(G.box(0.08, 2.3, 0.08), beamM, [-4.4, 1.15, -3.9]); B.add(G.box(0.08, 2.3, 0.08), beamM, [4.4, 1.15, -3.9]);
  bulbs.forEach((p, i) => { if (i % 2 === 0) { const s = glowSprite('#ffc880', 0.3, 0.55); s.position.copy(p); g.add(s); } });
  ctx.point('#ffcf90', 1.6, 7, [0.7, 2.3, 2.8]);

  /* ---------- Végétation : oliviers, lavande, buis ---------- */
  const planter = M({ color: '#3a3a3e', roughness: 0.6, metalness: 0.2 });
  const olive = leafMat(broadLeafTex(85, 20, 38)); const oBark = barkTex({ s: 67, dark: '#4a4238', light: '#8a7e6e' }), oBarkM = M({ map: oBark.map, roughness: 0.95 });
  const oliveTree = (x, z) => { B.box(0.8, 0.6, 0.8, planter, [x, 0.3, z]); B.add(G.box(0.74, 0.02, 0.74), PM.soil, [x, 0.59, z]); limb(B, oBarkM, [x, 0.6, z], [x + 0.1, 1.4, z + 0.05], 0.07, 0.05, 8); const top = [x + 0.1, 1.4, z + 0.05]; for (let k = 0; k < 4; k++) { const a = k * 1.6 + rnd(-0.3, 0.3); const e = [top[0] + Math.cos(a) * 0.5, 1.9 + rnd(0, 0.3), top[2] + Math.sin(a) * 0.5]; limb(B, oBarkM, top, e, 0.04, 0.015, 6); for (let j = 0; j < 9; j++) B.add(G.plane(0.6, 0.6), olive, [e[0] + rnd(-0.3, 0.3), e[1] + rnd(-0.15, 0.35), e[2] + rnd(-0.3, 0.3)], [rnd(-1.4, 1.4), rnd(0, 6), rnd(-1.4, 1.4)], 1, null, [top[0], 2, top[2]]); } };
  oliveTree(-3.9, -3.5); oliveTree(3.9, -3.5); oliveTree(3.9, 3.7);
  // jardinières de lavande le long des côtés
  for (const [x, z0, z1] of [[-4.1, -2.4, 1.2], [4.1, -2.4, 1.2]]) {
    B.box(0.5, 0.45, z1 - z0, planter, [x, 0.225, (z0 + z1) / 2]); B.add(G.box(0.44, 0.02, z1 - z0 - 0.06), PM.soil, [x, 0.44, (z0 + z1) / 2]);
    for (let k = 0; k < 70; k++) { const zz = rnd(z0 + 0.05, z1 - 0.05), xx = x + rnd(-0.18, 0.18), h = rnd(0.25, 0.42); B.add(G.box(0.006, h, 0.006), PM.stem, [xx, 0.45 + h / 2, zz], [rnd(-0.2, 0.2), 0, rnd(-0.2, 0.2)]); B.add(G.cyl(0.012, 0.009, 0.08, 5), M({ color: '#8a6ad0', roughness: 0.8 }), [xx, 0.45 + h, zz]); }
  }
  pot(B, M({ color: '#d8d2c6', roughness: 0.7 }), PM.soil, 0.2, 0.42, [-1.9, 0, 3.9]); snakePlant(B, PM, [-1.9, 0.4, 3.9], 1.1);
  for (const [x, z] of [[1.6, -3.7], [-1.6, -3.7]]) { B.add(G.cyl(0.22, 0.18, 0.4, 20), planter, [x, 0.2, z]); B.add(G.sph(0.3, 16, 12), M({ color: '#3a5a2e', roughness: 0.9 }), [x, 0.68, z]); }

  B.add(G.plane(2.2, 1.2), blobMat(), [0, 0.003, -1.25], [-Math.PI / 2, 0, 0]);
  B.build(g);

  // étoile filante
  const streak = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.0, 22, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, fog: false, depthWrite: false })); streak.visible = false; g.add(streak); let next = 3, life = 0;
  ctx.onUpdate((dt, t) => {
    stars.rotation.y = t * 0.002;
    beacons.forEach((b, i) => { b.material.opacity = Math.sin(t * 2 + i) > 0.6 ? 0.9 : 0.05; });
    if ((next -= dt) < 0) { next = rnd(5, 14); life = 1; streak.position.set(rnd(-120, 120), rnd(90, 160), rnd(-250, -120)); streak.rotation.set(0, 0, rnd(0.9, 1.4)); }
    streak.visible = life > 0; if (life > 0) { life -= dt * 1.4; streak.material.opacity = Math.max(0, life); streak.translateY(-dt * 180); }
  });
  return { ambience: 'night', exposure: 1.15 };
}
