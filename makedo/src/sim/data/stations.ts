// Work stations are data. Colliders are in the station's local space
// (x across, z front-to-back), before the station's rotation is applied.
// The current yard kit includes mechanical and electronics stations. Their data owns names and collision footprints.

import type { StationKind } from '../types';

export interface StationData {
  name: string;
  colliders: { x: number; z: number; w: number; d: number }[];
}

export const STATIONS: Record<StationKind, StationData> = {
  workbench: { name: 'Workbench', colliders: [{ x: 0, z: 0, w: 2.85, d: 0.96 }] },
  deviceWorkbench: { name: 'Device assembly workbench', colliders: [{ x: 0, z: 0, w: 2.85, d: 0.96 }] },
  trolleyJack: { name: 'Trolley jack', colliders: [] },
  generator: { name: 'Salvaged generator', colliders: [{ x: 0, z: 0, w: 1.3, d: 0.8 }] },
  // 0.2
  lift: {
    name: 'Two-post lift',
    colliders: [
      { x: -1.7, z: 0, w: 0.45, d: 0.45 },
      { x: 1.7, z: 0, w: 0.45, d: 0.45 },
    ],
  },
  toolWall: { name: 'Tool wall', colliders: [{ x: 0, z: 0, w: 2.7, d: 0.16 }] },
  partsShelf: { name: 'Parts shelf', colliders: [{ x: 0, z: 0, w: 2.2, d: 0.72 }] },
  electronicsBench: { name: 'Electronics bench', colliders: [{ x: 0, z: 0, w: 2.25, d: 1.0 }] },
};
