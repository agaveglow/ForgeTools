// Work stations are data (packs/base/stations.json). Colliders are in the station's local space
// (x across, z front-to-back), before the station's rotation is applied.
// 0.1 builds the workbench, trolley jack and generator; lift, tool wall and parts shelf come in 0.2.

import type { StationKind } from '../types';
import base from '../../../packs/base/stations.json';

export interface StationData {
  name: string;
  colliders: { x: number; z: number; w: number; d: number }[];
}

export const STATIONS = { ...base } as Record<StationKind, StationData>;
