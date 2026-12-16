// Moteur 3D : rendu, caméra, groupe « world » qui porte toute l'interface
import * as THREE from '../../lib/three.module.js';
import { app } from '../core/app.js';

export function initScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.xr.enabled = true;
  renderer.xr.setFoveation?.(0.5);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(72, 1, 0.03, 400);
  camera.rotation.order = 'YXZ';
  // rig : l'utilisateur (caméra + manettes) ; space : le lieu et l'interface, recentrés ensemble
  const rig = new THREE.Group(); rig.name = 'rig'; rig.add(camera); scene.add(rig);
  const space = new THREE.Group(); space.name = 'space'; scene.add(space);
  const world = new THREE.Group(); world.name = 'world'; space.add(world);
  Object.assign(app, { THREE, renderer, scene, camera, world, rig, space });

  const resize = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();

  const clock = new THREE.Clock();
  renderer.setAnimationLoop((t, frame) => {
    const dt = Math.min(clock.getDelta(), 0.1), time = clock.elapsedTime;
    for (const fn of app.updaters) { try { fn(dt, time, frame); } catch (e) { console.error(e); } }
    renderer.render(scene, camera);
  });
  return app;
}

// Position de la tête dans le monde (écran ou casque)
const _v = new THREE.Vector3(), _q = new THREE.Quaternion();
export function headPos(out = new THREE.Vector3()) {
  if (app.inXR()) return app.renderer.xr.getCamera().getWorldPosition(out);
  return app.camera.getWorldPosition(out);
}
export function headDir(out = new THREE.Vector3()) {
  const cam = app.inXR() ? app.renderer.xr.getCamera() : app.camera;
  cam.getWorldQuaternion(_q); return out.set(0, 0, -1).applyQuaternion(_q);
}
export { THREE, _v };
