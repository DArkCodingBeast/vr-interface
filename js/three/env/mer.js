// Bord de mer au couchant : terrasse en bois sur la plage, vagues, palmiers, cabane de surf
import { THREE, rnd, rand, pick, G, M, builder, fbm, smooth, clamp, woodTex, stoneTex, pixels, paint, skyTexture, skyDome, blobMat, glowSprite, instances, addWind, terrain, hex, mix3, fabricTex } from './kit.js';
import { notebook, notebookTex, bookMat, posterTex } from './props.js';
import { palmTree, palmTex, leafMat, grassClumpGeo, grassMat, limb, succulent } from './flora.js';

export function mer(ctx) {
  const { group: g, time } = ctx;
  const sunDir = new THREE.Vector3(-0.38, 0.07, -1).normalize();
  g.add(skyDome(skyTexture({ zenith: '#26346e', horizon: '#ffa860', ground: '#c88a60', sun: sunDir.toArray(), sunColor: '#fff0c8', glow: 0.9, glowPow: 4, clouds: 0.5, cloudColor: '#ffc89a', cloudShade: '#6a4a72', cloudLit: '#ffe0b0', hexp: 0.42, haze: '#ffb880' })));
  ctx.fog('#e9a27a', 60, 330);
  ctx.hemi('#8a8ac8', '#e0a070', 0.75);
  ctx.sun('#ffb46e', 2.6, sunDir.toArray().map((v, i) => i === 1 ? 0.22 : v), { size: 16, map: 2048, far: 100 });
  // disque du soleil
  const sun = new THREE.Mesh(new THREE.CircleGeometry(7, 48), new THREE.MeshBasicMaterial({ color: '#fff1c4', fog: false, toneMapped: false }));
  sun.position.copy(sunDir).multiplyScalar(300); sun.lookAt(0, 1.2, 0); g.add(sun);
  const halo = glowSprite('#ffb070', 90, 0.55); halo.position.copy(sun.position).multiplyScalar(0.98); g.add(halo);

  /* ---------- Mer ---------- */
  const shoreZ = -5.6;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.ShaderMaterial({
    fog: false,
    uniforms: { t: time, deep: { value: new THREE.Color('#0f2a4a') }, shallow: { value: new THREE.Color('#2f8a96') }, skyH: { value: new THREE.Color('#ffb27a') }, skyZ: { value: new THREE.Color('#3a4a8a') }, sunC: { value: new THREE.Color('#ffd9a0') }, sunD: { value: sunDir }, fogC: { value: new THREE.Color('#f0a878') }, shoreZ: { value: shoreZ } },
    vertexShader: 'varying vec3 wp; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float t; uniform vec3 deep, shallow, skyH, skyZ, sunC, sunD, fogC; uniform float shoreZ; varying vec3 wp;
      float h(vec2 p){ return sin(p.x*0.7+t*1.1)*0.3 + sin(p.y*1.1 - t*1.4 + p.x*0.3)*0.25 + sin((p.x+p.y)*2.3 + t*2.1)*0.1 + sin(p.x*1.7 - p.y*2.9 + t*2.7)*0.06 + sin(p.x*5.1 + p.y*3.3 - t*3.6)*0.03 + sin(p.x*9.3 - p.y*7.1 + t*5.0)*0.015; }
      void main(){
        vec2 p = wp.xz; float e = 0.04; float dist = length(wp.xz - cameraPosition.xz);
        float k = 0.35 * clamp(30.0 / (dist + 5.0), 0.15, 1.0);
        vec3 n = normalize(vec3(-(h(p+vec2(e,0.))-h(p-vec2(e,0.)))/(2.*e)*k, 1.0, -(h(p+vec2(0.,e))-h(p-vec2(0.,e)))/(2.*e)*k));
        vec3 v = normalize(cameraPosition - wp); vec3 r = reflect(-v, n);
        float fres = 0.02 + 0.98 * pow(clamp(1.0 - dot(n, v), 0.0, 1.0), 5.0);
        vec3 sky = mix(skyH, skyZ, pow(clamp(r.y, 0.0, 1.0), 0.45));
        float d = shoreZ - wp.z;
        vec3 col = mix(shallow, deep, smoothstep(0.0, 30.0, d));
        vec3 c = mix(col, sky, clamp(fres, 0.0, 1.0));
        float sd = max(dot(r, sunD), 0.0); c += sunC * (pow(sd, 250.0) * 8.0 + pow(sd, 18.0) * 0.35);
        float sw = shoreZ + sin(t * 0.55) * 0.7 + sin(wp.x * 0.3 + t * 0.4) * 0.35;
        float ds = sw - wp.z;
        float foam = (1.0 - smoothstep(0.0, 1.3, ds)) * (0.55 + 0.45 * sin(wp.x * 3.1 + t) * sin(wp.z * 4.3 - t * 1.3));
        foam += smoothstep(0.88, 1.0, sin(ds * 0.55 + t * 1.3)) * (1.0 - smoothstep(2.0, 22.0, ds)) * 0.45 * (0.6 + 0.4 * sin(wp.x * 0.8 + t));
        c = mix(c, vec3(1.0, 0.95, 0.9), clamp(foam, 0.0, 1.0) * 0.85);
        if (ds < 0.0) discard;
        c = mix(c, fogC, smoothstep(80.0, 420.0, dist));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  water.rotation.x = -Math.PI / 2; water.position.y = -0.42; g.add(water);

  /* ---------- Plage et dunes ---------- */
  const f1 = fbm(8, 5, 5), f2 = fbm(8, 4, 15);
  const height = (x, z) => {
    let h = -0.26 - Math.max(0, -z - 1.5) * 0.04;
    h += smooth(5, 16, z) * (1.8 + (f1(x * 0.04 + 3, z * 0.04) - 0.5) * 4) + (f2(x * 0.2, z * 0.2) - 0.5) * 0.25 * smooth(2.6, 5, Math.hypot(x, z));
    h += smooth(14, 40, Math.abs(x)) * smooth(-30, 0, z) * 3 * (f1(x * 0.05, z * 0.05 + 9) + 0.3);
    return h;
  };
  const sA = hex('#e6c89a'), sB = hex('#d4ae7c'), fs = fbm(8, 4, 71), rip = fbm(4, 3, 72);
  const sandT = pixels(512, 512, (u, v, o) => { const n = fs(u * 8, v * 8), r = Math.sin((v * 24 + rip(u * 4, v * 4) * 5) * Math.PI * 2) * 0.5 + 0.5; const c = mix3(sA, sB, clamp(n * 1.2 - 0.1 + r * 0.05, 0, 1)); const k = 0.9 + rand() * 0.2; o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k; o[4] = 110 + r * 50 + rand() * 50; }, { bump: true });
  const sandM = M({ map: sandT.map, roughness: 1 });
  const colorFn = (x, z) => { const c = new THREE.Color('#ffffff'); const wet = 1 - smooth(shoreZ, shoreZ + 2.6, z); c.lerp(new THREE.Color('#8a7a6a'), wet * 0.75); return c; };
  g.add(terrain(260, 130, height, sandM, { uv: 0.4, colorFn }));

  const B = builder();
  /* ---------- Terrasse ---------- */
  const tk = woodTex({ base: '#a2774f', planks: 8, s: 51, var: 0.15 });
  const teak = M({ map: tk.map, bumpMap: tk.bump, bumpScale: 1.5, roughness: 0.7, uv: 0.7 });
  const post = M({ map: woodTex({ base: '#7a5a40', planks: 1, gaps: false, staggered: false, s: 52 }).map, roughness: 0.9, uv: 0.8 });
  B.box(5.2, 0.06, 4.4, teak, [0, -0.03, -0.3]);
  for (const [x, z] of [[-2.55, -2.45], [2.55, -2.45], [-2.55, 1.85], [2.55, 1.85], [0, -2.45], [0, 1.85]]) B.box(0.14, 0.8, 0.14, post, [x, -0.4, z]);
  for (const z of [-2.47, 1.87]) B.box(5.3, 0.18, 0.08, post, [0, -0.12, z]);
  for (let k = 0; k < 3; k++) B.box(1.4, 0.05, 0.32, teak, [0, -0.12 - k * 0.12, -2.65 - k * 0.3]); // marches vers la mer
  // table en teck
  const T = B.at([0, 0, -1.25]);
  T.rbox(1.6, 0.04, 0.72, 0.01, teak, [0, 0.725, 0]);
  for (const [x, z] of [[-0.72, -0.3], [0.72, -0.3], [-0.72, 0.3], [0.72, 0.3]]) T.rbox(0.05, 0.71, 0.05, 0.008, post, [x, 0.355, z]);
  notebook(T, M({ color: '#2a8fa8', roughness: 0.7 }), new THREE.MeshStandardMaterial({ map: notebookTex(), roughness: 0.9 }), [-0.3, 0.745, 0.12], 0.08);
  // citronnade
  const glassM = new THREE.MeshStandardMaterial({ color: '#f4fbff', roughness: 0.03, transparent: true, opacity: 0.25, depthWrite: false });
  const gp = [0.5, 0.745, -0.98];
  const glass = new THREE.Mesh(G.cyl(0.04, 0.034, 0.14, 24, true), glassM); glass.position.set(gp[0], gp[1] + 0.07, gp[2]); g.add(glass);
  B.add(G.cyl(0.037, 0.033, 0.1, 20), M({ color: '#f6d860', roughness: 0.1, emissive: '#5a4a10', emissiveIntensity: 0.3 }), [gp[0], gp[1] + 0.05, gp[2]]);
  B.add(G.cyl(0.033, 0.033, 0.006, 20), M({ color: '#f2e266', roughness: 0.6 }), [gp[0] + 0.03, gp[1] + 0.12, gp[2]], [0, 0, 1.2]);
  B.add(G.cyl(0.004, 0.004, 0.22, 6), M({ color: '#e85a5a' }), [gp[0] - 0.015, gp[1] + 0.12, gp[2]], [0.25, 0, 0.15]);
  // livre, lunettes, coquillages
  const bm = bookMat(); T.add(G.box(0.16, 0.03, 0.23), bm, [0.55, 0.76, 0.2], [0, 0.3, 0], null, '#e8643c');
  const dark = M({ color: '#111', roughness: 0.2 }); T.add(G.torus(0.025, 0.004, 6, 16), dark, [0.15, 0.75, 0.22], [Math.PI / 2, 0, 0]); T.add(G.torus(0.025, 0.004, 6, 16), dark, [0.215, 0.75, 0.22], [Math.PI / 2, 0, 0]);
  const shellM = M({ color: '#f2e4d4', roughness: 0.5 });
  for (let k = 0; k < 5; k++) T.add(new THREE.SphereGeometry(0.025, 10, 6, 0, 6.3, 0, 1.4), shellM, [-0.7 + k * 0.05, 0.75, -0.25 + rnd(-0.03, 0.03)], [0, rnd(0, 6), 0], [1, 0.45, 1.3], pick(['#f6e7d8', '#f2c9b8', '#e8d6b0']));
  // pot de succulente
  B.add(G.cyl(0.06, 0.05, 0.09, 20), M({ color: '#d27d55', roughness: 0.85 }), [-0.68, 0.79, -0.98]); succulent(B, M({ color: '#8fb48a' }), [-0.68, 0.835, -0.98], 1.4);
  // parasol rayé
  const stripeT = paint(512, 64, (c, w, h) => { for (let k = 0; k < 16; k++) { c.fillStyle = k % 2 ? '#f6efe2' : '#2a8fa8'; c.fillRect(k * w / 16, 0, w / 16, h); } });
  const canvasM = M({ map: stripeT, side: THREE.DoubleSide, roughness: 0.95 });
  B.add(G.cyl(0.02, 0.02, 2.5, 8), M({ color: '#e9e2d4', roughness: 0.5 }), [-1.7, 1.25, 0.8]);
  B.add(new THREE.ConeGeometry(1.5, 0.45, 16, 1, true), canvasM, [-1.7, 2.35, 0.8]);
  B.add(G.cyl(0.32, 0.32, 0.12, 20), M({ color: '#d9d2c4' }), [-1.7, 0.06, 0.8]);
  // chaise longue en teck avec coussin et serviette
  const Ls = B.at([2.0, 0, 0.5], [0, -0.45, 0]);
  for (const s of [-1, 1]) { Ls.box(0.05, 0.06, 1.9, post, [s * 0.3, 0.28, 0]); for (const z of [-0.85, 0.85]) Ls.box(0.05, 0.28, 0.05, post, [s * 0.3, 0.14, z]); }
  for (let k = 0; k < 10; k++) Ls.box(0.62, 0.02, 0.08, teak, [0, 0.32, -0.15 + k * 0.105]);
  const back = Ls.at([0, 0.32, -0.2], [-0.75, 0, 0]);
  for (let k = 0; k < 7; k++) back.box(0.62, 0.02, 0.08, teak, [0, 0, -0.05 - k * 0.105]);
  for (const s of [-1, 1]) back.box(0.04, 0.05, 0.8, post, [s * 0.3, -0.03, -0.38]);
  const cush = M({ map: fabricTex({ base: '#f2ece0' }), roughness: 1, uv: 3 });
  Ls.rbox(0.58, 0.06, 1.0, 0.03, cush, [0, 0.36, 0.42]); back.rbox(0.58, 0.06, 0.72, 0.03, cush, [0, 0.04, -0.38]);
  const sling = M({ map: paint(64, 256, (c, w, h) => { for (let k = 0; k < 8; k++) { c.fillStyle = ['#f6efe2', '#e8643c', '#f6efe2', '#f2b24a'][k % 4]; c.fillRect(k * w / 8, 0, w / 8, h); } }), roughness: 1 });
  Ls.rbox(0.5, 0.015, 0.7, 0.007, sling, [0, 0.4, 0.45], [0, 0.1, 0]);
  // torches (tiki)
  const flames = [];
  for (const [x, z] of [[-2.45, -2.3], [2.45, -2.3]]) { B.add(G.cyl(0.025, 0.03, 1.7, 8), post, [x, 0.85, z]); B.add(G.cyl(0.06, 0.045, 0.14, 10), M({ color: '#3a2a1a' }), [x, 1.75, z]); const fl = glowSprite('#ff8a30', 0.45, 0.9); fl.position.set(x, 1.88, z); g.add(fl); flames.push(fl); const core = glowSprite('#ffe0a0', 0.15, 1); core.position.set(x, 1.86, z); g.add(core); }
  ctx.point('#ff9a50', 1.4, 6, [2.45, 1.9, -2.3]);

  /* ---------- Cabane de surf ---------- */
  const hp = [5.4, height(5.4, 4.2), 4.2];
  const plankT = woodTex({ base: '#7fb7c9', planks: 10, s: 55, var: 0.1, grain: 0.25 });
  const hutM = M({ map: plankT.map, bumpMap: plankT.bump, bumpScale: 2, roughness: 0.8, uv: 0.6 });
  const trim = M({ color: '#f6efe2', roughness: 0.6 });
  const Hh = B.at(hp, [0, -0.6, 0]);
  Hh.box(2.6, 2.3, 2.2, hutM, [0, 1.15 + 0.2, 0]); Hh.box(2.8, 0.2, 2.4, post, [0, 0.1, 0]);
  for (const s of [-1, 1]) Hh.box(1.7, 0.06, 2.6, M({ color: '#c96f4a', roughness: 0.8, uv: 1 }), [s * 0.72, 2.85, 0], [0, 0, -s * 0.55]);
  Hh.box(0.8, 1.7, 0.04, trim, [-0.6, 1.05, 1.12]); Hh.box(0.6, 0.55, 0.04, M({ color: '#2a3a44', roughness: 0.1 }), [0.6, 1.6, 1.12]); Hh.box(0.7, 0.06, 0.06, trim, [0.6, 1.3, 1.14]);
  const surfP = new THREE.Mesh(G.plane(0.42, 0.6), new THREE.MeshStandardMaterial({ map: posterTex('surf'), roughness: 0.8 })); surfP.position.set(0, 1.5, 1.13); surfP.rotation.y = 0; const sp = new THREE.Group(); sp.position.set(...hp); sp.rotation.y = -0.6; sp.add(surfP); surfP.position.set(0.55, 0.8 + 0.2, 1.125); surfP.scale.setScalar(1); g.add(sp); sp.position.y = hp[1]; surfP.position.y = 0.95;
  // planches de surf
  for (const [x, c, ry] of [[-1.5, '#f2b24a', 0.15], [-1.2, '#e8643c', 0.05], [1.45, '#f6efe2', -0.1]]) { Hh.add(G.sph(0.5, 24, 12), M({ color: c, roughness: 0.25 }), [x, 1.0, 1.25], [0.18, ry, 0], [0.24, 1.05, 0.04]); }
  // guirlande lumineuse sous l'avant-toit
  const bulbM = new THREE.MeshBasicMaterial({ color: '#ffe0a8' });
  const garland = []; for (let k = 0; k <= 10; k++) { const u = k / 10, x = -1.3 + u * 2.6, y = 2.45 - Math.sin(u * Math.PI) * 0.18; garland.push(new THREE.Vector3(x, y, 1.35).applyMatrix4(Hh.M)); }
  garland.forEach((p, i) => { B.add(G.sph(0.03, 8, 6), bulbM, p.toArray()); if (i % 2 === 0) { const s = glowSprite('#ffcf80', 0.22, 0.7); s.position.copy(p); g.add(s); } });

  /* ---------- Palmiers ---------- */
  const trunkT = paint(128, 256, (c, w, h) => { c.fillStyle = '#8a7058'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 12) { c.fillStyle = 'rgba(40,25,15,0.5)'; c.fillRect(0, y, w, 3); c.fillStyle = 'rgba(200,170,130,0.25)'; c.fillRect(0, y + 4, w, 3); } });
  const trunkM = M({ map: trunkT, roughness: 0.9 }); trunkT.repeat.set(1, 4);
  const frondM = addWind(leafMat(palmTex(92)), time, 0.04, 0.9), nutM = M({ color: '#5a4020', roughness: 0.6 });
  for (const [x, z, h, lean, ry] of [[-6.5, 2.5, 6.2, 1.2, 0.4], [7.5, -2.5, 7, 1.4, 2.6], [-9, 7, 5, 0.9, -0.3], [10.5, 3.5, 6.5, 1.1, 3.4], [-4.5, 10, 7.5, 0.8, 1.2], [13, 10, 5.5, 1, 2.2], [-14, 1, 6.5, 1.4, -0.8], [2.5, 12, 6, 0.6, 1.8]]) {
    palmTree(B.at([x, height(x, z) - 0.05, z], [0, ry, 0]), trunkM, frondM, nutM, { h, lean });
  }

  /* ---------- Rochers, bois flotté, herbes des dunes ---------- */
  const st = stoneTex({ base: '#6a625e', s: 57 }), rockM = M({ map: st.map, bumpMap: st.bump, bumpScale: 4, roughness: 0.9 });
  const rf = fbm(4, 4, 58);
  for (let k = 0; k < 22; k++) {
    const left = k < 16, x = left ? rnd(-26, -11) : rnd(12, 24), z = left ? rnd(-16, -4) : rnd(-12, -6), s = rnd(0.5, k < 6 ? 3.5 : 1.6);
    const geo = new THREE.IcosahedronGeometry(1, 2), p = geo.attributes.position, o = rnd(0, 10);
    for (let i = 0; i < p.count; i++) { const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i); const d = 0.7 + rf(vx * 1.3 + o, vz * 1.3 + vy + o) * 0.7; p.setXYZ(i, vx * d * 1.2, vy * d * 0.8, vz * d); }
    geo.computeVertexNormals(); B.add(geo, rockM, [x, height(x, z) - 0.2, z], [rnd(-0.3, 0.3), rnd(0, 6), 0], s);
  }
  B.add(G.cyl(0.14, 0.2, 3.2, 9), M({ color: '#b5a690', roughness: 0.95 }), [-3.5, height(-3.5, -4.5) + 0.12, -4.5], [0, 0.4, Math.PI / 2 - 0.05]);
  B.add(G.cyl(0.06, 0.08, 1.1, 7), M({ color: '#b5a690', roughness: 0.95 }), [-3.0, height(-3.0, -4.2) + 0.3, -4.1], [0.6, 0.2, 0.9]);
  for (let k = 0; k < 40; k++) { const x = rnd(-12, 12), z = rnd(-6.5, 3); if (Math.abs(x) < 3 && z > -3) continue; B.add(new THREE.SphereGeometry(0.03, 8, 5, 0, 6.3, 0, 1.4), shellM, [x, height(x, z) + 0.005, z], [0, rnd(0, 6), 0], [1, 0.45, 1.3], pick(['#f6e7d8', '#f2c9b8', '#e8d6b0', '#c8b8a8'])); }
  B.add(G.plane(5.8, 5.2), blobMat(), [0, -0.27, -0.3], [-Math.PI / 2, 0, 0]);
  B.build(g);
  const dune = []; for (let k = 0; k < 1500; k++) { const x = rnd(-30, 30), z = rnd(3.5, 26); if (Math.abs(x) < 3 && z < 2.2) continue; if (Math.hypot(x - hp[0], z - hp[2]) < 2.2) continue; dune.push({ x, y: height(x, z) - 0.03, z, ry: rnd(0, 6), s: rnd(0.8, 1.6) }); }
  for (let k = 0; k < 200; k++) { const x = rnd(-30, 30), z = rnd(-4, 3.5); if (Math.abs(x) < 4) continue; dune.push({ x, y: height(x, z) - 0.03, z, ry: rnd(0, 6), s: rnd(0.6, 1.1) }); }
  g.add(instances(grassClumpGeo(9, 0.55, 0.02, '#8a8a4a', '#e0d49a', 0.18, 2), grassMat(time, 0.35), dune, { cast: false }));

  /* ---------- Horizon : îles, voiliers, mouettes ---------- */
  for (const [x, z, s] of [[-90, -250, 40], [70, -280, 55], [160, -230, 26]]) { const isl = new THREE.Mesh(new THREE.SphereGeometry(s, 24, 10), new THREE.MeshBasicMaterial({ color: '#7a5a78', fog: false })); isl.scale.set(1, 0.18, 0.5); isl.position.set(x, -1, z); g.add(isl); }
  const boats = [];
  for (const [x, z] of [[-40, -110], [55, -150]]) { const b = new THREE.Group(); const hull = new THREE.Mesh(new THREE.BoxGeometry(4, 0.6, 1.2), M({ color: '#f6efe2' })); hull.position.y = 0.2; b.add(hull); const sailShape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(1.8, 0), new THREE.Vector2(0, 5.5)]); const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape), M({ color: '#fff4e4', side: THREE.DoubleSide })); sail.position.set(-0.5, 0.5, 0); b.add(sail); b.position.set(x, -0.4, z); g.add(b); boats.push(b); }
  const gulls = []; const gullM = new THREE.MeshBasicMaterial({ color: '#2a2a3a', side: THREE.DoubleSide, fog: false });
  for (let k = 0; k < 5; k++) { const gb = new THREE.Group(); const w1 = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.12), gullM); w1.geometry.translate(-0.25, 0, 0); const w2 = w1.clone(); w2.scale.x = -1; gb.add(w1, w2); g.add(gb); gulls.push({ gb, w1, w2, c: [rnd(-20, 10), rnd(12, 20), rnd(-50, -25)], r: rnd(6, 14), sp: rnd(0.08, 0.15), ph: rnd(0, 6) }); }

  ctx.onUpdate((dt, t) => {
    flames.forEach((f, i) => { f.scale.setScalar(0.42 + Math.sin(t * 9 + i * 3) * 0.04 + Math.sin(t * 23 + i) * 0.03); });
    boats.forEach((b, i) => { b.position.x += dt * 0.25 * (i ? -1 : 1); b.rotation.z = Math.sin(t * 0.8 + i) * 0.03; });
    for (const s of gulls) { const u = t * s.sp + s.ph; s.gb.position.set(s.c[0] + Math.cos(u) * s.r, s.c[1] + Math.sin(u * 3) * 0.6, s.c[2] + Math.sin(u) * s.r * 0.5); const fl = Math.sin(t * 4 + s.ph) * 0.5; s.w1.rotation.y = fl; s.w2.rotation.y = -fl; s.gb.lookAt(app0); }
  });
  return { ambience: 'waves', exposure: 1.0 };
}
const app0 = new THREE.Vector3(0, 1.2, 0);
