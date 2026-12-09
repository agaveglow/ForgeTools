// Rig modules are data. A rig is a frame with an engine, drivetrain, body and wheels
// bolted on, plus small parts (battery, exhaust, brakes) and up to five mods.
// Old makes (Kestrel, Halden, Brennan, Varrick) survive only as parts and badges.
// Sizes in metres, mass in kg, force in newtons, speed in m/s. Value in V (1 fuel can = 10 V).

import type { PaletteKey } from '../types';

export interface FrameDef {
  slot: 'frame';
  name: string;
  /** Ladder chassis, a car floorpan cut from a pre-war car, or a welded tube frame. */
  style: 'ladder' | 'floorpan' | 'tube';
  length: number;
  /** Track: distance between left and right wheels. */
  track: number;
  /** Axle positions along the frame (local +Z is forward). */
  frontAxle: number;
  rearAxle: number;
  /** Height of the frame top above the ground. */
  deckHeight: number;
  mass: number;
  /** Fuel tank bolted to this frame, in cans. */
  tank: number;
  /** Front wheel lock, radians. */
  maxSteer: number;
  /** Wheels only fit if their bolt pattern matches the hubs. */
  boltPattern: string;
  value: number;
}

export interface EngineDef {
  slot: 'engine';
  name: string;
  /** Pulling force at full throttle, newtons. */
  force: number;
  mass: number;
  /** Fuel use multiplier: 1 = about one can per 15 minutes of driving. */
  thirst: number;
  value: number;
}

export interface DrivetrainDef {
  slot: 'drivetrain';
  name: string;
  topSpeed: number;
  reverseSpeed: number;
  mass: number;
  value: number;
}

export type BodyStyle = 'boxVan' | 'pickupCab' | 'hatch' | 'estate' | 'lorryCab' | 'mule' | 'buggyCage';
export interface BodyDef {
  slot: 'body';
  name: string;
  style: BodyStyle;
  /** Overall body size; width also sets the rig's width. */
  length: number;
  width: number;
  height: number;
  mass: number;
  value: number;
}

export interface WheelDef {
  slot: 'wheel';
  name: string;
  radius: number;
  width: number;
  grip: number;
  mass: number;
  boltPattern: string;
  /** Hub colour: steel, alloy, etc. */
  hub: PaletteKey;
  value: number;
}

export type ModuleDef = FrameDef | EngineDef | DrivetrainDef | BodyDef | WheelDef;

export const MODULES = {
  // ── Frames ─────────────────────────────────────────────
  brennanPickupFrame: {
    slot: 'frame', name: 'Brennan pickup chassis', style: 'ladder',
    length: 5.0, track: 1.6, frontAxle: 1.55, rearAxle: -1.45, deckHeight: 0.62,
    mass: 420, tank: 4, maxSteer: 0.6, boltPattern: '5x120', value: 60,
  },
  kestrelFloorpan: {
    slot: 'frame', name: 'Kestrel Hatch floorpan', style: 'floorpan',
    length: 3.9, track: 1.42, frontAxle: 1.25, rearAxle: -1.2, deckHeight: 0.38,
    mass: 260, tank: 3, maxSteer: 0.62, boltPattern: '4x100', value: 30,
  },
  haldenFloorpan: {
    slot: 'frame', name: 'Halden Estate floorpan', style: 'floorpan',
    length: 4.7, track: 1.5, frontAxle: 1.5, rearAxle: -1.3, deckHeight: 0.4,
    mass: 330, tank: 3.5, maxSteer: 0.6, boltPattern: '5x120', value: 35,
  },
  varrickTruckFrame: {
    slot: 'frame', name: 'Varrick truck frame', style: 'ladder',
    length: 6.2, track: 2.0, frontAxle: 2.1, rearAxle: -1.7, deckHeight: 1.0,
    mass: 2400, tank: 10, maxSteer: 0.55, boltPattern: '10x335', value: 120,
  },
  tubeBuggyFrame: {
    slot: 'frame', name: 'Welded tube buggy frame', style: 'tube',
    length: 3.4, track: 1.5, frontAxle: 1.2, rearAxle: -1.1, deckHeight: 0.45,
    mass: 140, tank: 1.5, maxSteer: 0.7, boltPattern: '4x100', value: 40,
  },

  // ── Engines ────────────────────────────────────────────
  brennan24Diesel: { slot: 'engine', name: 'Brennan 2.4 diesel', force: 7600, mass: 230, thirst: 1, value: 80 },
  kestrel13Petrol: { slot: 'engine', name: 'Kestrel 1.3 petrol', force: 4600, mass: 120, thirst: 0.8, value: 45 },
  halden20Petrol: { slot: 'engine', name: 'Halden 2.0 petrol', force: 6400, mass: 160, thirst: 1.3, value: 60 },
  varrick67Diesel: { slot: 'engine', name: 'Varrick 6.7 diesel', force: 21000, mass: 650, thirst: 2.2, value: 150 },

  // ── Drivetrains ────────────────────────────────────────
  brennanRwd5: { slot: 'drivetrain', name: 'Brennan 5-speed, rear drive', topSpeed: 22, reverseSpeed: 5, mass: 110, value: 40 },
  kestrelFwd4: { slot: 'drivetrain', name: 'Kestrel 4-speed, front drive', topSpeed: 24, reverseSpeed: 5, mass: 70, value: 25 },
  haldenRwd5: { slot: 'drivetrain', name: 'Halden 5-speed, rear drive', topSpeed: 23, reverseSpeed: 5, mass: 90, value: 30 },
  varrickTruck6: { slot: 'drivetrain', name: 'Varrick 6-speed truck box', topSpeed: 18, reverseSpeed: 3, mass: 300, value: 70 },

  // ── Bodies ─────────────────────────────────────────────
  boxVanBody: { slot: 'body', name: 'Box-van body', style: 'boxVan', length: 4.8, width: 1.95, height: 2.35, mass: 520, value: 50 },
  pickupCabBody: { slot: 'body', name: 'Pickup cab and bed', style: 'pickupCab', length: 4.9, width: 1.85, height: 1.85, mass: 380, value: 35 },
  kestrelHatchShell: { slot: 'body', name: 'Kestrel Hatch shell', style: 'hatch', length: 3.9, width: 1.7, height: 1.45, mass: 420, value: 20 },
  haldenEstateShell: { slot: 'body', name: 'Halden Estate shell', style: 'estate', length: 4.7, width: 1.8, height: 1.5, mass: 520, value: 25 },
  varrickCab: { slot: 'body', name: 'Varrick lorry cab', style: 'lorryCab', length: 6.2, width: 2.45, height: 3.3, mass: 1900, value: 90 },
  muleFlatbed: { slot: 'body', name: 'Tractor front and flatbed', style: 'mule', length: 4.8, width: 1.9, height: 1.9, mass: 450, value: 40 },
  buggyCage: { slot: 'body', name: 'Tube roll cage and sidecar basket', style: 'buggyCage', length: 3.4, width: 1.6, height: 1.5, mass: 90, value: 25 },

  // ── Wheels ─────────────────────────────────────────────
  brennanSteel15: { slot: 'wheel', name: 'Brennan steel wheel, 15"', radius: 0.36, width: 0.24, grip: 0.82, mass: 22, boltPattern: '5x120', hub: 'slate', value: 6 },
  haldenAlloy15: { slot: 'wheel', name: 'Halden alloy wheel, 15"', radius: 0.34, width: 0.22, grip: 0.84, mass: 18, boltPattern: '5x120', hub: 'gritstone', value: 8 },
  kestrelSteel13: { slot: 'wheel', name: 'Kestrel steel wheel, 13"', radius: 0.3, width: 0.18, grip: 0.84, mass: 14, boltPattern: '4x100', hub: 'slate', value: 4 },
  varrickTruck22: { slot: 'wheel', name: 'Varrick truck wheel, 22"', radius: 0.55, width: 0.3, grip: 0.8, mass: 70, boltPattern: '10x335', hub: 'slate', value: 15 },
  knobblyBuggy: { slot: 'wheel', name: 'Knobbly buggy wheel', radius: 0.33, width: 0.26, grip: 0.88, mass: 12, boltPattern: '4x100', hub: 'terracotta', value: 6 },
} satisfies Record<string, ModuleDef>;

export type ModuleId = keyof typeof MODULES;

/** Smaller parts that make a rig run and stop. These are what the 0.1 faults are about. */
export interface PartDef {
  slot: PartSlot;
  name: string;
  /** Carry weight, kg. */
  weight: number;
  value: number;
}
export type PartSlot = 'battery' | 'exhaust' | 'brakePads' | 'caliper';

export const PARTS = {
  carBattery: { slot: 'battery', name: 'Car battery', weight: 15, value: 25 },
  truckBattery: { slot: 'battery', name: 'Truck battery', weight: 28, value: 35 },
  exhaustSection: { slot: 'exhaust', name: 'Exhaust mid-section', weight: 6, value: 18 },
  brakePadSet: { slot: 'brakePads', name: 'Front brake pad set', weight: 1.5, value: 20 },
  brakeCaliper: { slot: 'caliper', name: 'Front brake caliper', weight: 3, value: 15 },
} satisfies Record<string, PartDef>;

export type PartId = keyof typeof PARTS;

/** Mods bolted to the five slots (front, roof, rear, body, cabin). Looks only, for now. */
export const MODS = {
  antennaMast: { slot: 'roof', name: 'Antenna mast' },
  scaffoldRack: { slot: 'roof', name: 'Scaffold-pole roof rack' },
  cableTiedLights: { slot: 'front', name: 'Cable-tied spotlights' },
  bullBar: { slot: 'front', name: 'Bull bar' },
  sidePlate: { slot: 'body', name: 'Bolted-on side plate' },
} satisfies Record<string, { slot: ModSlot; name: string }>;

export type ModSlot = 'front' | 'roof' | 'rear' | 'body' | 'cabin';
export type ModId = keyof typeof MODS;
