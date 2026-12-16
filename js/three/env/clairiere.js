// Clairière en forêt : terrasse en bois, grands arbres, herbe au vent, étang, cabane
import { THREE, rnd, rand, pick, G, M, builder, fbm, smooth, clamp, woodTex, barkTex, stoneTex, pixels, paint, skyTexture, skyDome, blobMat, glowSprite, instances, addWind, terrain, pathStrip, mix3, hex, fabricTex } from './kit.js';
import { sideTable, mug, notebook, notebookTex, woodChair, bookMat } from './props.js';
import { broadleafTemplate, coniferTemplate, broadLeafTex, needleTex, fernTex, flowerTex, leafMat, grassClumpGeo, grassMat, limb } from './flora.js';

export function clairiere(ctx) {
  const { group: g, time } = ctx;
  const sunDir = [0.45, 0.8, 0.5];
  g.add(skyDome(skyTexture({ zenith: '#3f7fd0', horizon: '#cfe3ee', ground: '#5d7448', sun: sunDir, clouds: 0.55, glow: 0.45, haze: '#dfeaea' })));
  ctx.fog('#c9dbe0', 30, 140);
  ctx.hemi('#d9ecff', '#4f6a3a', 0.8);
  ctx.sun('#fff0d2', 3.0, sunDir, { size: 26, map: 2048, far: 120 });

  /* ---------- Relief ---------- */
  const f1 = fbm(8, 5, 3), f2 = fbm(8, 4, 9);
  const pond = { x: 7.5, z: -5, r: 3.2 }, cabin = { x: -10, z: 9 };
  const height = (x, z) => {
    const r = Math.hypot(x, z * 1.1);
    let h = -0.14 + (f1(x * 0.02 + 4, z * 0.02 + 4) - 0.5) * 9 * smooth(7, 45, r) + (f2(x * 0.15 + 2, z * 0.15 + 2) - 0.5) * 0.5 * smooth(2.8, 6, r);
    const dp = Math.hypot(x - pond.x, z - pond.z); h -= 0.6 * (1 - smooth(pond.r * 0.6, pond.r + 1.2, dp));
    const dc = Math.hypot(x - cabin.x, z - cabin.z); h = h * smooth(3, 7, dc) + (-0.1) * (1 - smooth(3, 7, dc));
    return h + Math.pow(smooth(40, 110, r), 1.5) * 14;
  };
  const gf = fbm(8, 5, 21), gB = hex('#4a6430'), gL = hex('#7d9648'), dirt = hex('#6b5640'), moss = hex('#3d5a26');
  const grassT = pixels(512, 512, (u, v, o) => {
    const n = gf(u * 8, v * 8), m = gf(u * 8 + 3.3, v * 8 + 1.7); let c = mix3(gB, gL, clamp((n - 0.35) * 2, 0, 1)); c = mix3(c, moss, clamp((m - 0.55) * 3, 0, 0.6)); c = mix3(c, dirt, clamp((0.32 - n) * 4, 0, 0.7));
    const k = 0.85 + rand() * 0.3; o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k;
  });
  { const cv = grassT.image, c = cv.getContext('2d'); for (let k = 0; k < 7000; k++) { c.strokeStyle = `hsla(${rnd(75, 100)},${rnd(35, 55)}%,${rnd(22, 48)}%,0.7)`; c.lineWidth = 1; const x = rnd(0, 512), y = rnd(0, 512); c.beginPath(); c.moveTo(x, y); c.lineTo(x + rnd(-2, 2), y - rnd(3, 8)); c.stroke(); } grassT.needsUpdate = true; }
  const colorFn = (x, z) => { const n = f2(x * 0.05 + 7, z * 0.05 + 7); const c = new THREE.Color().setHSL(0.24 + (n - 0.5) * 0.06, 0.35, 0.42 + (n - 0.5) * 0.2); const dp = Math.hypot(x - pond.x, z - pond.z); if (dp < pond.r + 0.8) c.lerp(new THREE.Color('#5a4a38'), 1 - smooth(pond.r - 0.2, pond.r + 0.8, dp)); return c; };
  g.add(terrain(240, 120, height, M({ map: grassT, roughness: 1, color: '#ffffff' }), { uv: 0.35, colorFn }));
  const dirtT = paint(256, 512, (c, w, h) => { c.fillStyle = '#7a6448'; c.fillRect(0, 0, w, h); for (let k = 0; k < 3000; k++) { c.fillStyle = `hsla(30,${rnd(15, 35)}%,${rnd(25, 55)}%,0.6)`; c.fillRect(rnd(0, w), rnd(0, h), rnd(1, 4), rnd(1, 4)); } const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.25, 'rgba(0,0,0,0)'); gr.addColorStop(0.75, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  g.add(pathStrip([[0, 2.2], [-1.5, 4.5], [-4.5, 6.5], [-7.5, 7.8], [cabin.x + 1.5, cabin.z - 1.5]], 1.1, height, new THREE.MeshStandardMaterial({ map: dirtT, transparent: true, depthWrite: false, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })));

  const B = builder();
  /* ---------- Terrasse et table ---------- */
  const dk = woodTex({ base: '#8b6a4c', planks: 8, s: 13, var: 0.18 });
  const deckM = M({ map: dk.map, bumpMap: dk.bump, bumpScale: 2, roughness: 0.85, uv: 0.7 });
  const beam = M({ map: woodTex({ base: '#6e5038', planks: 1, gaps: false, staggered: false, s: 14 }).map, roughness: 0.9, uv: 0.8 });
  B.box(4.6, 0.06, 4.0, deckM, [0, -0.03, -0.4]);
  for (const x of [-2.25, 2.25]) B.box(0.1, 0.25, 4.0, beam, [x, -0.15, -0.4]);
  for (const z of [-2.35, 1.55]) B.box(4.6, 0.25, 0.1, beam, [0, -0.15, z]);
  for (const [x, z] of [[-2.25, -2.35], [2.25, -2.35], [-2.25, 1.55], [2.25, 1.55]]) B.box(0.12, 0.6, 0.12, beam, [x, -0.3, z]);
  B.box(1.2, 0.06, 0.35, deckM, [0, -0.15, 1.8]); // marche
  // rambarde sur les côtés
  for (const s of [-1, 1]) { for (const z of [-2.3, -1.0, 0.3, 1.5]) B.box(0.07, 0.9, 0.07, beam, [s * 2.25, 0.45, z]); B.box(0.08, 0.06, 3.9, beam, [s * 2.25, 0.92, -0.4]); B.box(0.05, 0.05, 3.9, beam, [s * 2.25, 0.5, -0.4]); }
  // table de ferme
  const tw = woodTex({ base: '#9c7650', planks: 4, s: 15, staggered: false });
  const tableM = M({ map: tw.map, bumpMap: tw.bump, bumpScale: 1, roughness: 0.6, uv: 0.9 });
  const T = B.at([0, 0, -1.25]);
  T.rbox(1.8, 0.05, 0.8, 0.01, tableM, [0, 0.725, 0]);
  for (const [x, z] of [[-0.8, -0.32], [0.8, -0.32], [-0.8, 0.32], [0.8, 0.32]]) T.rbox(0.07, 0.7, 0.07, 0.01, beam, [x, 0.35, z]);
  for (const z of [-0.32, 0.32]) T.box(1.5, 0.06, 0.04, beam, [0, 0.65, z]);
  // sur la table
  notebook(T, M({ color: '#8c2f2a', roughness: 0.7 }), new THREE.MeshStandardMaterial({ map: notebookTex(), roughness: 0.9 }), [-0.35, 0.75, 0.12], -0.1);
  mug(T, M({ color: '#3d6a8a', roughness: 0.45 }), [0.45, 0.75, 0.0]);
  T.add(G.cyl(0.004, 0.004, 0.16, 6), M({ color: '#d9b45a' }), [0.05, 0.754, 0.16], [Math.PI / 2, 0, -0.4]);
  let yy = 0.75; const bm = bookMat(); for (let k = 0; k < 3; k++) { const t = rnd(0.025, 0.04); T.add(G.box(0.22, t, 0.16), bm, [0.72, yy + t / 2, 0.15], [0, rnd(-0.25, 0.25), 0], null, pick(['#2f5d50', '#d9b45a', '#6b4a6e'])); yy += t; }
  // bocal de fleurs des champs
  const glassM = new THREE.MeshStandardMaterial({ color: '#e8f2f0', roughness: 0.05, transparent: true, opacity: 0.25, depthWrite: false });
  const jar = new THREE.Mesh(G.cyl(0.05, 0.05, 0.13, 24, true), glassM); jar.position.set(-1.2, 0.63, 0.25); g.add(jar);
  const stemM = M({ color: '#4d6b35' }), flM = leafMat(flowerTex(), { side: THREE.DoubleSide });
  for (let k = 0; k < 9; k++) { const a = rnd(0, 6.28), tip = [-1.2 + Math.cos(a) * rnd(0.04, 0.12), 0.77 + rnd(0, 0.12), 0.25 + Math.sin(a) * rnd(0.04, 0.12)]; limb(B, stemM, [-1.2, 0.58, 0.25], tip, 0.003, 0.002, 4); B.add(G.plane(0.06, 0.06), flM, tip, [rnd(-1.2, -0.4), rnd(0, 6), 0], 1, pick(['#ffffff', '#ffd166', '#c77dff', '#ff8fab'])); }
  // lanterne
  const metal = M({ color: '#2a2a2a', roughness: 0.4, metalness: 0.7 });
  const sh = sideTable(B, tableM, beam, [-1.15, 0, 0.1]); const lp = [-1.08, sh, -0.02];
  B.add(G.box(0.14, 0.015, 0.14), metal, [lp[0], lp[1] + 0.008, lp[2]]); B.add(G.box(0.15, 0.015, 0.15), metal, [lp[0], lp[1] + 0.23, lp[2]]); B.add(G.cone(0.1, 0.06, 4), metal, [lp[0], lp[1] + 0.27, lp[2]], [0, Math.PI / 4, 0]);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.add(G.box(0.012, 0.22, 0.012), metal, [lp[0] + dx * 0.065, lp[1] + 0.12, lp[2] + dz * 0.065]);
  B.add(G.torus(0.03, 0.004, 6, 16), metal, [lp[0], lp[1] + 0.32, lp[2]]);
  const lg = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.2, 0.125), glassM); lg.position.set(lp[0], lp[1] + 0.12, lp[2]); g.add(lg);
  B.add(G.cyl(0.02, 0.02, 0.07, 12), M({ color: '#f3ead8', emissive: '#ffb860', emissiveIntensity: 0.4 }), [lp[0], lp[1] + 0.05, lp[2]]);
  B.add(G.cone(0.008, 0.025, 8), new THREE.MeshBasicMaterial({ color: '#ffd28a' }), [lp[0], lp[1] + 0.1, lp[2]]);
  const gl = glowSprite('#ffb860', 0.25, 0.6); gl.position.set(lp[0], lp[1] + 0.1, lp[2]); g.add(gl);
  woodChair(B, tableM, [1.6, 0, 0.55], -2.0);
  // couverture pliée et coussin sur la rambarde
  const wool = M({ map: fabricTex({ base: '#b5552d' }), roughness: 1, uv: 4 });
  B.rbox(0.5, 0.06, 0.35, 0.03, wool, [1.6, 0.49, 0.55], [0, -2.0, 0]);
  // hamac entre deux arbres (derrière à droite)
  const hx0 = 4.6, hz0 = 2.2, hx1 = 7.4, hz1 = 4.6;
  { const geo = new THREE.PlaneGeometry(1, 1, 24, 6); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, v = p.getY(i); const x = hx0 + (hx1 - hx0) * u, z = hz0 + (hz1 - hz0) * u, sag = 4 * u * (1 - u); const nx = -(hz1 - hz0), nz = hx1 - hx0, L = Math.hypot(nx, nz); p.setXYZ(i, x + nx / L * v * 0.9 * (0.3 + sag), 1.5 - sag * 0.9 + Math.abs(v) * 0.25 * sag, z + nz / L * v * 0.9 * (0.3 + sag)); } geo.computeVertexNormals(); B.add(geo, M({ map: fabricTex({ base: '#e0c88a' }), side: THREE.DoubleSide, roughness: 1 }), [0, 0, 0]); const rope = M({ color: '#c8b48a' }); limb(B, rope, [hx0 + 0.15, 2.0, hz0 - 0.1], [hx0 + 0.1, 1.5, hz0 + 0.1], 0.01, 0.01, 4); limb(B, rope, [hx1 - 0.1, 2.0, hz1 + 0.1], [hx1 - 0.1, 1.5, hz1 - 0.1], 0.01, 0.01, 4); }

  /* ---------- Cabane ---------- */
  const logT = barkTex({ s: 31, dark: '#5a4030', light: '#9a7a58' }), logM = M({ map: logT.map, bumpMap: logT.bump, roughness: 0.9 });
  const C = B.at([cabin.x, height(cabin.x, cabin.z), cabin.z], [0, 0.7, 0]); const cw = 4.2, cd = 3.4, ch = 2.4;
  for (let k = 0; k < 11; k++) { const y = 0.12 + k * 0.215; C.add(G.cyl(0.12, 0.12, cw + 0.4, 10), logM, [0, y, -cd / 2], [0, 0, Math.PI / 2]); C.add(G.cyl(0.12, 0.12, cw + 0.4, 10), logM, [0, y, cd / 2], [0, 0, Math.PI / 2]); C.add(G.cyl(0.12, 0.12, cd + 0.4, 10), logM, [-cw / 2, y + 0.1, 0], [Math.PI / 2, 0, 0]); C.add(G.cyl(0.12, 0.12, cd + 0.4, 10), logM, [cw / 2, y + 0.1, 0], [Math.PI / 2, 0, 0]); }
  const roofT = woodTex({ base: '#4a3a2e', planks: 12, s: 33, var: 0.25 }), roofM = M({ map: roofT.map, bumpMap: roofT.bump, bumpScale: 3, roughness: 0.95, uv: 0.8 });
  for (const s of [-1, 1]) C.box(cw + 0.9, 0.08, cd / 2 + 0.9, roofM, [0, ch + 0.75, s * (cd / 4 + 0.2)], [s * 0.62, 0, 0]);
  for (const s of [-1, 1]) { const tri = new THREE.Shape([new THREE.Vector2(-cd / 2 - 0.1, 0), new THREE.Vector2(cd / 2 + 0.1, 0), new THREE.Vector2(0, 1.25)]); C.add(new THREE.ShapeGeometry(tri), beam, [s * cw / 2 + s * 0.02, ch + 0.05, 0], [0, s * Math.PI / 2, 0]); }
  C.box(0.9, 1.9, 0.08, beam, [0.6, 0.95, cd / 2 + 0.12]); C.add(G.sph(0.03, 8, 6), metal, [0.95, 0.95, cd / 2 + 0.18]);
  const winM = new THREE.MeshStandardMaterial({ color: '#2a1e10', emissive: '#ffb45a', emissiveIntensity: 1.2, roughness: 0.2 });
  C.box(0.8, 0.7, 0.05, winM, [-1.1, 1.35, cd / 2 + 0.13]); C.box(0.9, 0.06, 0.1, beam, [-1.1, 1.72, cd / 2 + 0.15]); C.box(0.9, 0.06, 0.12, beam, [-1.1, 0.98, cd / 2 + 0.16]); C.box(0.05, 0.7, 0.07, beam, [-1.1, 1.35, cd / 2 + 0.15]);
  C.box(0.6, 0.18, 0.3, M({ color: '#5a7a3a' }), [-1.1, 0.88, cd / 2 + 0.3]); for (let k = 0; k < 10; k++) C.add(G.sph(0.05, 6, 5), M({ color: pick(['#e85a6a', '#ffd166', '#ffffff']) }), [-1.1 + rnd(-0.25, 0.25), 1.0, cd / 2 + 0.3 + rnd(-0.1, 0.1)]);
  const stone = stoneTex({ s: 35 }), stoneM = M({ map: stone.map, bumpMap: stone.bump, bumpScale: 3, roughness: 0.95, uv: 1.2 });
  C.box(0.6, 4.2, 0.6, stoneM, [cw / 2 - 0.6, 2.1, -0.6]);
  for (let k = 0; k < 14; k++) C.add(G.cyl(0.08, 0.08, 0.45, 8), logM, [-cw / 2 - 0.45, 0.1 + ((k / 5) | 0) * 0.15, -1 + (k % 5) * 0.17], [0, 0, Math.PI / 2]);

  /* ---------- Étang ---------- */
  const water = new THREE.Mesh(new THREE.CircleGeometry(pond.r + 0.4, 48), new THREE.MeshStandardMaterial({ color: '#1b3432', roughness: 0.04, metalness: 0.1 }));
  water.rotation.x = -Math.PI / 2; water.position.set(pond.x, -0.42, pond.z); water.receiveShadow = true; g.add(water);
  const padM = M({ color: '#4a7a34', roughness: 0.5, side: THREE.DoubleSide });
  for (let k = 0; k < 9; k++) { const a = rnd(0, 6.28), r = rnd(0.5, pond.r - 0.4); B.add(new THREE.CircleGeometry(rnd(0.12, 0.22), 14, 0.3, 5.9), padM, [pond.x + Math.cos(a) * r, -0.41, pond.z + Math.sin(a) * r], [-Math.PI / 2, 0, rnd(0, 6)]); if (k % 3 === 0) B.add(G.sph(0.04, 8, 6), M({ color: '#ffd6e6' }), [pond.x + Math.cos(a) * r, -0.38, pond.z + Math.sin(a) * r], null, [1, 0.6, 1]); }
  const reedM = M({ color: '#6f8a3a', side: THREE.DoubleSide });
  for (let k = 0; k < 70; k++) { const a = rnd(0, 6.28), r = pond.r + rnd(-0.3, 0.4), x = pond.x + Math.cos(a) * r, z = pond.z + Math.sin(a) * r, h = rnd(0.6, 1.3); B.add(G.bent(0.025, h, rnd(-0.15, 0.15)), reedM, [x, height(x, z), z], [0, rnd(0, 6.28), 0]); if (k % 5 === 0) B.add(G.cyl(0.018, 0.018, 0.14, 6), M({ color: '#5a3a24' }), [x, height(x, z) + h * 0.85, z]); }

  /* ---------- Rochers ---------- */
  const rockM = M({ map: stone.map, bumpMap: stone.bump, bumpScale: 4, roughness: 0.95 });
  const rf = fbm(4, 4, 44);
  const rocks = []; for (let k = 0; k < 30; k++) { const a = rnd(0, 6.28), r = k < 8 ? pond.r + 0.5 : rnd(4, 30), x = k < 8 ? pond.x + Math.cos(a) * r : Math.cos(a) * r, z = k < 8 ? pond.z + Math.sin(a) * r : Math.sin(a) * r; if (Math.abs(x) < 3 && z > -3 && z < 2.5) continue; rocks.push([x, z, rnd(0.25, k % 9 === 0 ? 1.4 : 0.7)]); }
  for (const [x, z, s] of rocks) {
    const geo = new THREE.IcosahedronGeometry(1, 2), p = geo.attributes.position, col = new Float32Array(p.count * 3), o = rnd(0, 10);
    for (let i = 0; i < p.count; i++) { const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i); const d = 0.75 + rf(vx * 1.5 + o, vz * 1.5 + vy + o) * 0.6; p.setXYZ(i, vx * d, Math.max(vy * d * 0.65, -0.2), vz * d * 1.1); }
    geo.computeVertexNormals(); const n = geo.attributes.normal;
    B.add(geo, rockM, [x, height(x, z) - 0.05, z], [0, rnd(0, 6), 0], s, `hsl(${rnd(70, 95)},${rnd(5, 15)}%,${rnd(70, 95)}%)`);
  }
  // tronc couché, champignons
  B.add(G.cyl(0.28, 0.32, 4.5, 12), logM, [-4.2, height(-4.2, -3.6) + 0.22, -3.6], [0, 0.5, Math.PI / 2]);
  for (let k = 0; k < 7; k++) { const x = -5 + k * 0.3 + rnd(-0.1, 0.1), z = -3.0 + rnd(-0.1, 0.2) + k * 0.12, y = height(x, z); B.add(G.cyl(0.012, 0.016, 0.07, 6), M({ color: '#efe6d6' }), [x, y + 0.035, z]); B.add(new THREE.SphereGeometry(0.045, 10, 6, 0, 6.29, 0, 1.6), M({ color: pick(['#b5452d', '#c8a070', '#9a6a3a']) }), [x, y + 0.06, z], null, [1, 0.6, 1]); }

  B.add(G.plane(5, 4.4), blobMat(), [0, -0.2, -0.4], [-Math.PI / 2, 0, 0]);
  B.build(g);

  /* ---------- Arbres ---------- */
  const bark = barkTex({ s: 41 }), barkM = M({ map: bark.map, bumpMap: bark.bump, bumpScale: 3, roughness: 0.95 });
  const birch = barkTex({ s: 43, birch: true }), birchM = M({ map: birch.map, bumpMap: birch.bump, roughness: 0.8 });
  const leafA = addWind(leafMat(broadLeafTex(98, 50, 32)), time, 0.006, 1.1), leafB = addWind(leafMat(broadLeafTex(80, 45, 36)), time, 0.006, 1.2), needle = addWind(leafMat(needleTex(145, 20)), time, 0.004, 0.9);
  const tpls = [
    { t: broadleafTemplate(barkM, leafA, { h: 12, crown: 4, clusters: 28, card: 2.1, trunkR: 0.3 }), w: 3 },
    { t: broadleafTemplate(birchM, leafB, { h: 10, crown: 2.6, clusters: 20, card: 1.6, trunkR: 0.16 }), w: 2 },
    { t: coniferTemplate(barkM, needle, { h: 15, r: 3, levels: 15, per: 8 }), w: 3 },
    { t: coniferTemplate(barkM, needle, { h: 10, r: 2.2, levels: 11, per: 7 }), w: 2 },
  ];
  const spots = [];
  const free = (x, z, d) => !(Math.hypot(x - pond.x, z - pond.z) < pond.r + 2.5) && !(Math.hypot(x - cabin.x, z - cabin.z) < 5) && spots.every(s => Math.hypot(s.x - x, s.z - z) > d);
  spots.push({ x: hx0 + 0.3, z: hz0 - 0.2, ti: 0 }, { x: hx1 + 0.2, z: hz1 + 0.3, ti: 1 }, { x: -5.5, z: -6, ti: 0 });
  for (let tries = 0; spots.length < 150 && tries < 4000; tries++) {
    const a = rnd(0, 6.28), r = 9 + Math.pow(rand(), 0.8) * 42, x = Math.cos(a) * r, z = Math.sin(a) * r * 1.1;
    if (r < 13 && Math.abs(Math.atan2(x, -z)) < 0.6) continue; // garde la vue dégagée devant
    if (free(x, z, r < 20 ? 3.5 : 4.5)) { let ti = 0, w = rand() * 10; for (let k = 0; k < tpls.length; k++) { w -= tpls[k].w; if (w <= 0) { ti = k; break; } } spots.push({ x, z, ti }); }
  }
  tpls.forEach((T, ti) => { const list = spots.filter(s => s.ti === ti).map(s => ({ x: s.x, y: height(s.x, s.z) - 0.1, z: s.z, ry: rnd(0, 6.28), s: rnd(0.8, 1.25), c: `hsl(${rnd(0, 40)},${rnd(0, 30)}%,${rnd(80, 100)}%)` })); for (const [mat, geo] of T.t) g.add(instances(geo, mat, list)); });
  // rideau de forêt lointain
  const fT = paint(2048, 256, (c, w, h) => { for (let layer = 0; layer < 3; layer++) { c.fillStyle = ['#506b5a', '#3f5a48', '#2f4a3a'][layer]; let x = 0; while (x < w) { const tw = rnd(14, 34), th = rnd(0.45, 0.95) * h * (0.7 + layer * 0.12); if (rand() < 0.6) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + tw / 2, h - th); c.lineTo(x + tw, h); c.fill(); } else { c.beginPath(); c.ellipse(x + tw / 2, h - th * 0.7, tw * 0.7, th * 0.35, 0, 0, 7); c.fill(); c.fillRect(x + tw / 2 - tw * 0.6, h - th * 0.7, tw * 1.2, th * 0.7); } x += tw * 0.6; } } });
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(85, 85, 30, 64, 1, true), new THREE.MeshBasicMaterial({ map: fT, transparent: true, alphaTest: 0.5, side: THREE.BackSide, fog: true }));
  ring.position.y = 14; fT.repeat.set(3, 1); g.add(ring);

  /* ---------- Herbe, fleurs, fougères ---------- */
  const inDeck = (x, z) => x > -2.5 && x < 2.5 && z > -2.6 && z < 2.1;
  const grass = []; for (let k = 0; k < 3000; k++) { const a = rnd(0, 6.28), r = 2 + Math.pow(rand(), 0.7) * 26, x = Math.cos(a) * r, z = Math.sin(a) * r; if (inDeck(x, z) || Math.hypot(x - pond.x, z - pond.z) < pond.r - 0.2 || Math.hypot(x - cabin.x, z - cabin.z) < 3) continue; grass.push({ x, y: height(x, z) - 0.02, z, ry: rnd(0, 6.28), s: rnd(0.7, 1.4) * (r < 4 ? 0.8 : 1) }); }
  g.add(instances(grassClumpGeo(7, 0.3, 0.032, '#34501f', '#9cb85a', 0.15, 2), grassMat(time, 0.45), grass, { cast: false }));
  const flowerGeo = (() => { const B2 = builder(); const fm = new THREE.MeshStandardMaterial(); for (let k = 0; k < 4; k++) { const x = rnd(-0.12, 0.12), z = rnd(-0.12, 0.12), h = rnd(0.18, 0.32); B2.add(G.plane(0.07, 0.07), fm, [x, h, z], [-Math.PI / 2 + rnd(-0.4, 0.4), 0, rnd(0, 6)], null, '#ffffff'); } return B2.geometries().get(fm); })();
  const flowers = []; for (let k = 0; k < 700; k++) { const a = rnd(0, 6.28), r = 2.6 + Math.pow(rand(), 0.8) * 16, x = Math.cos(a) * r, z = Math.sin(a) * r; if (inDeck(x, z) || Math.hypot(x - pond.x, z - pond.z) < pond.r) continue; flowers.push({ x, y: height(x, z), z, ry: rnd(0, 6), s: rnd(0.8, 1.3), c: pick(['#ffffff', '#ffffff', '#ffe066', '#d6a3ff', '#ff9ec4', '#8ec5ff']) }); }
  g.add(instances(flowerGeo, addWind(leafMat(flowerTex(), { side: THREE.DoubleSide, vertexColors: true }), time, 0.6, 1.8), flowers, { cast: false }));
  const fernGeo = (() => { const B2 = builder(); const fm = new THREE.MeshStandardMaterial(); for (let k = 0; k < 7; k++) B2.add(G.bent(0.3, rnd(0.6, 0.9), -0.45, 4), fm, [0, 0, 0], [rnd(0.6, 1.1), k / 7 * 6.28 + rnd(-0.2, 0.2), 0, 'YXZ']); return B2.geometries().get(fm); })();
  const ferns = []; spots.forEach(s => { if (rand() < 0.6) for (let k = 0; k < 2; k++) { const x = s.x + rnd(-2.5, 2.5), z = s.z + rnd(-2.5, 2.5); if (!inDeck(x, z)) ferns.push({ x, y: height(x, z), z, ry: rnd(0, 6), s: rnd(0.8, 1.5) }); } });
  for (let k = 0; k < 20; k++) { const x = -4.2 + rnd(-2.5, 2.5), z = -3.6 + rnd(-1.5, 1.5); ferns.push({ x, y: height(x, z), z, ry: rnd(0, 6), s: rnd(0.7, 1.2) }); }
  g.add(instances(fernGeo, addWind(leafMat(fernTex()), time, 0.08, 1.3), ferns, { cast: false }));
  const bushGeo = (() => { const B2 = builder(); const fm = new THREE.MeshStandardMaterial(); for (let k = 0; k < 14; k++) B2.add(G.plane(0.9, 0.9), fm, [rnd(-0.5, 0.5), rnd(0.3, 0.9), rnd(-0.5, 0.5)], [rnd(-1.4, 1.4), rnd(0, 6), rnd(-1.4, 1.4)], 1, null, [0, 0.4, 0]); return B2.geometries().get(fm); })();
  const bushes = []; for (let k = 0; k < 60; k++) { const a = rnd(0, 6.28), r = rnd(6, 30), x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.hypot(x - pond.x, z - pond.z) < pond.r + 1 || (r < 10 && Math.abs(Math.atan2(x, -z)) < 0.5)) continue; bushes.push({ x, y: height(x, z) - 0.1, z, ry: rnd(0, 6), s: rnd(0.8, 1.6) }); }
  g.add(instances(bushGeo, addWind(leafMat(broadLeafTex(105, 45, 28)), time, 0.05, 1.4), bushes));

  /* ---------- Vie : pollen, papillons, rayons ---------- */
  const n = 300, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = rnd(-10, 10); pos[i * 3 + 1] = rnd(0.3, 4); pos[i * 3 + 2] = rnd(-10, 10); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.add(new THREE.Points(pg, new THREE.PointsMaterial({ color: '#fff8d0', size: 0.025, transparent: true, opacity: 0.8, depthWrite: false })));
  const wingT = paint(64, 64, (c) => { c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(20, 26, 18, 22, -0.4, 0, 7); c.fill(); c.beginPath(); c.ellipse(22, 48, 12, 13, 0.3, 0, 7); c.fill(); c.fillStyle = 'rgba(0,0,0,0.6)'; c.beginPath(); c.arc(18, 22, 5, 0, 7); c.fill(); });
  const flies = []; for (let k = 0; k < 7; k++) {
    const bf = new THREE.Group(), wm = new THREE.MeshBasicMaterial({ map: wingT, color: pick(['#ff9f43', '#ffffff', '#ffd166', '#74b9ff']), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
    const w1 = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.06), wm); w1.geometry.translate(-0.03, 0, 0); const w2 = w1.clone(); w2.scale.x = -1; bf.add(w1, w2); g.add(bf);
    flies.push({ bf, w1, w2, c: [rnd(-6, 6), rnd(0.6, 1.6), rnd(-7, 3)], r: rnd(0.6, 2), sp: rnd(0.3, 0.7), ph: rnd(0, 6) });
  }
  const rayT = paint(64, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,245,210,0)'); gr.addColorStop(0.3, 'rgba(255,245,210,0.35)'); gr.addColorStop(1, 'rgba(255,245,210,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); const g2 = c.createLinearGradient(0, 0, w, 0); g2.addColorStop(0, 'rgba(0,0,0,1)'); g2.addColorStop(0.5, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,0,0,1)'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = g2; c.fillRect(0, 0, w, h); });
  const rayM = new THREE.MeshBasicMaterial({ map: rayT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, opacity: 0.35, fog: false });
  for (const [x, z] of [[6, 6], [-7, 4], [3, 9]]) { const r = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 14), rayM); r.position.set(x, 6, z); r.lookAt(x + sunDir[0], 6 + sunDir[1], z + sunDir[2]); r.rotateX(Math.PI / 2); g.add(r); }

  ctx.onUpdate((dt, t) => {
    const a = pg.attributes.position; for (let i = 0; i < n; i++) { a.array[i * 3 + 1] += Math.sin(t * 0.7 + i) * 0.002; a.array[i * 3] += Math.cos(t * 0.3 + i * 1.7) * 0.002; } a.needsUpdate = true;
    for (const f of flies) { const u = t * f.sp + f.ph; f.bf.position.set(f.c[0] + Math.cos(u) * f.r, f.c[1] + Math.sin(u * 2.3) * 0.25, f.c[2] + Math.sin(u * 1.3) * f.r); f.bf.rotation.y = -u; const fl = Math.sin(t * 22 + f.ph) * 1.1; f.w1.rotation.y = fl; f.w2.rotation.y = -fl; }
  });
  return { ambience: 'wind', exposure: 1.0 };
}
