// Draws the tow rope between the two tow eyes: it sags when slack and pulls straight when tight.

import * as THREE from 'three';
import type { Sim } from '../sim/sim';
import { flat } from './clearLine';

const EYE_HEIGHT = 0.45;
const SEGMENTS = 12;

export class RopeView {
  private mesh: THREE.Mesh;
  private points = Array.from({ length: SEGMENTS + 1 }, () => new THREE.Vector3());

  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), flat('terracotta'));
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  update(sim: Sim) {
    const tow = sim.state.tow;
    if (!tow) {
      this.mesh.visible = false;
      return;
    }
    const a = sim.towEye(sim.vehicle(tow.towing)!, 'rear');
    const b = sim.towEye(sim.vehicle(tow.towed)!, 'front');
    const span = Math.hypot(a.x - b.x, a.z - b.z);
    // Sag: how much spare rope there is, drooping towards the ground when slack.
    const spare = Math.max(0, tow.length - span);
    const sag = Math.min(EYE_HEIGHT - 0.03, Math.sqrt(spare * tow.length) * 0.35) * (1 - tow.tension);
    for (let i = 0; i <= SEGMENTS; i++) {
      const t = i / SEGMENTS;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      this.points[i].set(x, sim.groundY(x, z) + EYE_HEIGHT - sag * 4 * t * (1 - t), z);
    }
    const curve = new THREE.CatmullRomCurve3(this.points);
    this.mesh.geometry.dispose();
    this.mesh.geometry = new THREE.TubeGeometry(curve, SEGMENTS, 0.035, 5, false);
    this.mesh.visible = true;
  }
}
