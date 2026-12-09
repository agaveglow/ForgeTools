// Small, consistent construction details that make each vehicle read as
// an assembled machine rather than a single painted body shell.
import * as THREE from 'three';
import type { Vehicle } from '../sim/types';
import { box } from './clearLine';

export interface VehicleDetailDimensions {
  width: number;
  length: number;
  height: number;
  deck: number;
}

export function addVehicleDetails(
  root: THREE.Group,
  vehicle: Vehicle,
  size: VehicleDetailDimensions,
): void {
  const { width, length, height, deck } = size;
  const halfW = width / 2;
  const front = length / 2;
  const rear = -length / 2;
  const add = (mesh: THREE.Object3D, x: number, y: number, z: number) => {
    mesh.position.set(x, y, z);
    root.add(mesh);
  };

  // Exposed lower rails and bolted-on corner guards reinforce the modular build.
  for (const side of [-1, 1]) {
    add(box(0.07, 0.12, length * 0.72, '#303746'), side * (halfW + 0.025), deck + 0.12, 0);
    add(box(0.11, 0.32, 0.42, '#96533F'), side * (halfW + 0.035), deck + 0.18, front * 0.56);
    add(box(0.11, 0.28, 0.36, '#454D5C'), side * (halfW + 0.035), deck + 0.16, rear * 0.62);
    // Small cyan service markers: readable accents, not glowing neon everywhere.
    add(box(0.035, 0.055, 0.22, '#39A9B5'), side * (halfW + 0.09), deck + 0.34, 0.12);
  }

  // Front assembly: separated lamps and a slatted, replaceable grille cassette.
  const lampY = Math.max(deck + 0.2, height * 0.48);
  for (const side of [-1, 1]) {
    add(box(0.24, 0.16, 0.07, '#D5D0C1'), side * (width * 0.34), lampY, front + 0.035);
    add(box(0.12, 0.07, 0.075, '#39A9B5'), side * (width * 0.34), lampY - 0.13, front + 0.04);
  }
  add(box(width * 0.34, 0.22, 0.055, '#242A39'), 0, deck + 0.48, front + 0.035);
  for (let i = -2; i <= 2; i++) {
    add(box(0.035, 0.17, 0.065, '#718C83'), i * 0.12, deck + 0.505, front + 0.07);
  }

  // Rear service lights and a deliberately visible tow/recovery crossmember.
  for (const side of [-1, 1]) {
    add(box(0.2, 0.13, 0.06, '#B76550'), side * (width * 0.36), deck + 0.2, rear - 0.035);
  }
  add(box(width * 0.72, 0.12, 0.16, '#454D5C'), 0, deck - 0.12, rear - 0.08);

  // A few access plates make the side panels feel replaceable and serviceable.
  for (const side of [-1, 1]) {
    add(box(0.045, 0.28, 0.52, vehicle.wreck ? '#454D5C' : '#777B7B'),
      side * (halfW + 0.045), deck + 0.52, -0.18);
    add(box(0.055, 0.045, 0.08, '#D5D0C1'),
      side * (halfW + 0.08), deck + 0.64, -0.34);
    add(box(0.055, 0.045, 0.08, '#D5D0C1'),
      side * (halfW + 0.08), deck + 0.64, -0.02);
  }
}
