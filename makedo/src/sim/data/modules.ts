// Rig modules are data (packs/base/modules.json, parts.json, mods.json); this file gives them their shape.
// Rig modules: A rig is a frame with an engine, drivetrain, body and wheels
// bolted on, plus small parts (battery, exhaust, brakes) and up to five mods.
// Old makes (Kestrel, Halden, Brennan, Varrick) survive only as parts and badges.
// Sizes in metres, mass in kg, force in newtons, speed in m/s. Value in V (1 fuel can = 10 V).

import type { PaletteKey } from '../types';
import baseModules from '../../../packs/base/modules.json';
import baseParts from '../../../packs/base/parts.json';
import baseMods from '../../../packs/base/mods.json';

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

/** Every rig module, by id: the base pack plus any mod packs (see content.ts). */
export const MODULES: Record<string, ModuleDef> = { ...(baseModules as Record<string, ModuleDef>) };

/** A module's id, e.g. 'brennanSteel15'. Any string, because packs can add new ones. */
export type ModuleId = string;

/** Smaller parts that make a rig run and stop. These are what the 0.1 faults are about. */
export interface PartDef {
  slot: PartSlot;
  name: string;
  /** Carry weight, kg. */
  weight: number;
  value: number;
}
export type PartSlot = 'battery' | 'exhaust' | 'brakePads' | 'caliper';

export const PARTS: Record<string, PartDef> = { ...(baseParts as Record<string, PartDef>) };

export type PartId = string;

/** Mods bolted to the five slots (front, roof, rear, body, cabin). Looks only, for now. */
export interface ModDef {
  slot: ModSlot;
  name: string;
}
export const MODS: Record<string, ModDef> = { ...(baseMods as Record<string, ModDef>) };

export type ModSlot = 'front' | 'roof' | 'rear' | 'body' | 'cabin';
export type ModId = string;
