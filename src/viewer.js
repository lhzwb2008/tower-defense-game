// Debug lineup of every tower level and enemy (open with ?view=models).
import * as THREE from 'three';
import { buildTower } from './gfx/models/towers.js';
import { EnemyLayer, HeroView } from './gfx/layers.js';
import { TOWER_ORDER, ENEMIES } from './core/defs.js';
import { THEMES } from './gfx/themes.js';
import { vcMat, U } from './gfx/materials.js';

export function modelViewer(gfx, rig) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#9fc8e8');
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.6);
  sun.position.set(-10, 20, 8); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 60 });
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
  scene.add(sun, new THREE.HemisphereLight(0xcfe8ff, 0x5d7d3f, 0.8));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.MeshStandardMaterial({ color: '#7cb850', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  scene.add(ground);
  TOWER_ORDER.forEach((t, i) => {
    for (let lv = 0; lv < 3; lv++) {
      const m = buildTower(t, lv);
      m.group.position.set(-13 + i * 3.6, 0, -6 + lv * 3.4);
      if (m.head) m.head.rotation.y = 0.5;
      scene.add(m.group);
    }
  });
  const lay = { heightAt: () => 0 };
  const layer = new EnemyLayer(scene, lay);
  const types = Object.keys(ENEMIES);
  const fake = types.map((type, i) => ({
    type, def: ENEMIES[type], alive: true, x: -13 + (i % 6) * 3.6 + (i >= 6 ? 1.8 : 0), z: 5.5 + Math.floor(i / 6) * 3.6, y: ENEMIES[type].flying ? 1.2 : 0,
    dx: 0, dz: 1, dist: 0, phase: i, flash: 0, slowT: 0, frozen: 0, burnT: 0, stunT: 0, elite: false, flying: ENEMIES[type].flying,
  }));
  const hero = new HeroView(scene);
  const b = { x: 11, z: 9, vx: 0, vz: 0, dir: 0.4, state: 'idle', dwell: 0 };
  rig.target.set(0, 0, 3);
  return {
    scene,
    update(dt) {
      U.time.value += dt;
      for (const e of fake) e.dist += dt * e.def.speed;
      layer.update(dt, fake, U.time.value);
      hero.update(dt, b, lay, null, null);
      const a = U.time.value * 0.05;
      rig.place(Math.sin(a) * 3, 26, 24, 0, 0, 2);
    },
  };
}
