// Draws a rig from its modules: frame rails, body, engine (if you can see it),
// each wheel (they don't have to match), and bolt-on mods. Placeholder blocks.

import * as THREE from 'three';
import { bodyDef, frameDef, rigStats, wheelDef } from '../sim/rig';
import type { PaletteKey, Vehicle } from '../sim/types';
import { box, outlined } from './clearLine';
import { addVehicleDetails } from './vehicleDetails';

export interface RigObject {
  object: THREE.Group;
  /** Pivots for the two front wheels (they turn when steering). */
  frontWheels: THREE.Object3D[];
  /** The rev this was built from; rebuild when the sim's rev changes. */
  rev: number;
}

export function buildRig(v: Vehicle): RigObject {
  const g = new THREE.Group();
  const body = new THREE.Group(); // everything that sags when a wheel is missing
  g.add(body);
  const f = frameDef(v.frame);
  const stats = rigStats(v);
  const add = (o: THREE.Object3D, x: number, y: number, z: number) => {
    o.position.set(x, y, z);
    body.add(o);
    return o;
  };
  const frameColor = v.frame.paint ?? 'ink';
  const deck = f.deckHeight;
  const halfTrack = f.track / 2;

  // ── Frame ─────────────────────────────────────────────
  if (f.style === 'tube') {
    for (const side of [-1, 1]) add(box(0.08, 0.08, f.length, frameColor), side * (halfTrack - 0.15), deck - 0.08, 0);
    for (const z of [-f.length / 2 + 0.2, 0, f.length / 2 - 0.2]) add(box(f.track - 0.3, 0.08, 0.08, frameColor), 0, deck - 0.08, z);
  } else if (f.style === 'ladder') {
    for (const side of [-1, 1]) add(box(0.12, 0.18, f.length, frameColor), side * (halfTrack - 0.25), deck - 0.18, 0);
    for (const z of [-f.length / 2 + 0.15, -0.6, 0.8, f.length / 2 - 0.15]) add(box(f.track - 0.5, 0.1, 0.1, frameColor), 0, deck - 0.16, z);
  } else {
    add(box(f.track + 0.1, 0.12, f.length - 0.2, frameColor), 0, deck - 0.14, 0); // floorpan
  }

  // ── Body ──────────────────────────────────────────────
  const glass: PaletteKey = v.wreck ? 'ink' : 'sky';
  if (v.body) {
    const b = bodyDef(v.body);
    const paint = v.body.paint ?? 'sand';
    const W = b.width;
    const L = b.length;
    const H = b.height;
    const top = deck + H - 0.4; // roof height
    switch (b.style) {
      case 'boxVan': {
        // Cab at the front, a taller box behind, one door panel that doesn't match.
        const cabL = 1.5;
        add(box(W - 0.1, top - deck - 0.35, cabL, paint), 0, deck, L / 2 - cabL / 2);
        add(box(W * 0.84, 0.6, 0.05, glass), 0, top - 1.0, L / 2 + 0.01); // windscreen
        add(box(W, top - deck, L - cabL, paint), 0, deck, -cabL / 2);
        add(box(0.04, 1.0, 1.0, 'terracotta'), W / 2 + 0.02, deck + 0.2, L / 2 - cabL / 2); // odd door
        add(box(0.04, 1.0, 1.0, 'terracotta'), -W / 2 - 0.02, deck + 0.2, L / 2 - cabL / 2);
        add(box(W + 0.02, 0.16, L - cabL - 0.4, 'teal'), 0, deck + 0.9, -cabL / 2); // stripe of a different van
        // Back: split doors, lights, bumper.
        add(box(0.04, top - deck - 0.3, 0.04, 'ink'), 0, deck + 0.1, -L / 2 - 0.02);
        for (const s of [-1, 1]) add(box(0.22, 0.35, 0.05, 'terracotta'), s * (W / 2 - 0.2), deck + 0.15, -L / 2 - 0.02);
        add(box(W + 0.04, 0.2, 0.2, 'slate'), 0, deck - 0.25, -L / 2 - 0.05);
        break;
      }
      case 'pickupCab': {
        const cabL = 1.8;
        add(box(W, 0.55, L * 0.32, paint), 0, deck, L / 2 - L * 0.16); // bonnet
        add(box(W, top - deck, cabL, paint), 0, deck, L / 2 - L * 0.32 - cabL / 2);
        add(box(W * 0.84, 0.55, 0.05, glass), 0, top - 0.75, L / 2 - L * 0.32 + 0.01);
        const bedL = L - L * 0.32 - cabL;
        for (const s of [-1, 1]) add(box(0.06, 0.55, bedL, paint), s * (W / 2 - 0.03), deck, -L / 2 + bedL / 2);
        add(box(W, 0.55, 0.06, paint), 0, deck, -L / 2 + 0.03);
        add(box(W, 0.05, bedL, 'slate'), 0, deck, -L / 2 + bedL / 2);
        break;
      }
      case 'hatch':
      case 'estate': {
        const lowH = (H - 0.4) * 0.5;
        add(box(W, lowH, L, paint), 0, deck, 0);
        const cabL = b.style === 'estate' ? L * 0.62 : L * 0.5;
        const cabZ = b.style === 'estate' ? -L * 0.08 : -L * 0.05;
        add(box(W * 0.9, top - deck - lowH, cabL, paint), 0, deck + lowH, cabZ);
        add(box(W * 0.8, (top - deck - lowH) * 0.7, 0.05, glass), 0, deck + lowH + 0.05, cabZ + cabL / 2 + 0.01);
        break;
      }
      case 'lorryCab': {
        add(box(W, top - deck, L * 0.42, paint), 0, deck, L * 0.29);
        add(box(W * 0.85, 0.75, 0.05, glass), 0, top - 1.0, L / 2 + 0.01);
        add(box(0.5, 0.3, 0.5, 'slate'), 0, deck, -L * 0.3); // fifth wheel
        break;
      }
      case 'mule': {
        // Tractor-style narrow bonnet, an open seat, and a flat deck welded on the back.
        add(box(0.8, 0.9, 1.4, paint), 0, deck, L / 2 - 0.7);
        add(box(0.5, 0.5, 0.5, 'ink'), 0, deck, L / 2 - 1.8); // seat
        add(box(0.06, 1.1, 0.06, 'ink'), 0.35, deck, L / 2 - 1.5); // steering column
        add(box(W, 0.12, L * 0.55, 'sand'), 0, deck, -L / 2 + L * 0.275);
        break;
      }
      case 'buggyCage': {
        // Roll cage out of tube, and a basket on one side.
        const h = H - 0.4;
        for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
          add(box(0.07, h, 0.07, paint), x * (W / 2 - 0.35), deck, z * 0.6);
        }
        for (const z of [-0.6, 0.6]) add(box(W - 0.6, 0.07, 0.07, paint), 0, deck + h, z);
        for (const x of [-1, 1]) add(box(0.07, 0.07, 1.27, paint), x * (W / 2 - 0.35), deck + h, 0);
        add(box(0.6, 0.45, 1.2, 'moor'), W / 2 + 0.1, deck, -0.3); // sidecar basket
        break;
      }
    }
  }

  // ── Engine: seen when there's no body over it ─────────
  if (v.engine && (!v.body || ['mule', 'buggyCage'].includes(bodyDef(v.body).style))) {
    add(box(0.6, 0.5, 0.7, 'slate'), 0, deck, f.length / 2 - 0.7);
  }

  // ── Wheels: FL, FR, RL, RR. Left is +X (the vehicle faces +Z). ─
  const frontWheels: THREE.Object3D[] = [];
  const corners: [number, number][] = [
    [halfTrack, f.frontAxle],
    [-halfTrack, f.frontAxle],
    [halfTrack, f.rearAxle],
    [-halfTrack, f.rearAxle],
  ];
  let sagX = 0;
  let sagZ = 0;
  corners.forEach(([x, z], i) => {
    const w = v.wheels[i];
    const pivot = new THREE.Group();
    if (w) {
      const wd = wheelDef(w);
      const tyreGeo = new THREE.CylinderGeometry(wd.radius, wd.radius, wd.width, 10);
      tyreGeo.rotateZ(Math.PI / 2);
      pivot.add(outlined(tyreGeo, 'ink'));
      const hubGeo = new THREE.CylinderGeometry(wd.radius * 0.55, wd.radius * 0.55, wd.width + 0.02, 8);
      hubGeo.rotateZ(Math.PI / 2);
      pivot.add(outlined(hubGeo, wd.hub));
      pivot.position.set(x, wd.radius, z);
    } else {
      // Bare hub where a wheel should be; that corner drops.
      const hubGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.12, 8);
      hubGeo.rotateZ(Math.PI / 2);
      pivot.add(outlined(hubGeo, 'rust'));
      pivot.position.set(x - Math.sign(x) * 0.05, 0.2, z);
      sagX += Math.sign(x);
      sagZ += Math.sign(z);
    }
    body.add(pivot);
    if (i < 2) frontWheels.push(pivot);
  });
  // Sit lower on the missing corners.
  body.rotation.z = -sagX * 0.05;
  body.rotation.x = sagZ * 0.04;
  body.position.y = -(Math.abs(sagX) + Math.abs(sagZ)) * 0.04;

  // ── Mods ──────────────────────────────────────────────
  const roofY = stats.height;
  if (v.mods.roof === 'antennaMast') {
    add(box(0.08, 2.4, 0.08, 'ink'), 0.5, roofY, -0.8);
    add(box(0.9, 0.05, 0.05, 'ink'), 0.5, roofY + 1.9, -0.8);
    add(box(0.6, 0.05, 0.05, 'ink'), 0.5, roofY + 2.25, -0.8);
  } else if (v.mods.roof === 'scaffoldRack') {
    for (const s of [-1, 1]) add(box(0.06, 0.06, stats.length * 0.5, 'slate'), s * (stats.width / 2 - 0.15), roofY + 0.25, -0.2);
    for (const z of [-0.9, 0.5]) add(box(stats.width - 0.2, 0.06, 0.06, 'slate'), 0, roofY + 0.25, z);
  }
  if (v.mods.front === 'cableTiedLights') {
    for (const s of [-1, 1]) add(box(0.22, 0.22, 0.12, 'cream'), s * 0.45, roofY - 0.25, stats.length / 2 - 0.3);
  } else if (v.mods.front === 'bullBar') {
    add(box(stats.width * 0.8, 0.08, 0.08, 'ink'), 0, deck + 0.15, stats.length / 2 + 0.1);
    add(box(stats.width * 0.8, 0.08, 0.08, 'ink'), 0, deck + 0.55, stats.length / 2 + 0.1);
  }
  if (v.mods.body === 'sidePlate') {
    add(box(0.04, 0.8, 1.6, 'slate'), stats.width / 2 + 0.03, deck + 0.3, 0.5);
  }

  addVehicleDetails(body, v, { width: stats.width, length: stats.length, height: stats.height, deck });

  return { object: g, frontWheels, rev: v.rev };
}
