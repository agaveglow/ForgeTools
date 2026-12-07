// How a rig behaves follows from what it's built from. All rules, no drawing.

import {
  MODULES,
  type BodyDef,
  type DrivetrainDef,
  type EngineDef,
  type FrameDef,
  type ModuleId,
  type WheelDef,
} from './data/modules';
import { BOLT_JOBS, type BoltSlot } from './data/tools';
import type { Fixed, ModuleRef, Vehicle } from './types';

export const frameDef = (m: ModuleRef) => MODULES[m.def as ModuleId] as FrameDef;
export const engineDef = (m: ModuleRef) => MODULES[m.def as ModuleId] as EngineDef;
export const drivetrainDef = (m: ModuleRef) => MODULES[m.def as ModuleId] as DrivetrainDef;
export const bodyDef = (m: ModuleRef) => MODULES[m.def as ModuleId] as BodyDef;
export const wheelDef = (m: ModuleRef) => MODULES[m.def as ModuleId] as WheelDef;

export interface RigStats {
  length: number;
  width: number;
  height: number;
  mass: number;
  /** Forward acceleration at full throttle on its own, m/s². */
  accel: number;
  brake: number;
  topSpeed: number;
  reverseSpeed: number;
  wheelbase: number;
  maxSteer: number;
  grip: number;
  fuelCapacity: number;
  thirst: number;
}

/** Size, weight and handling, worked out from the modules. */
export function rigStats(v: Vehicle): RigStats {
  const f = frameDef(v.frame);
  const body = v.body ? bodyDef(v.body) : undefined;
  const eng = v.engine ? engineDef(v.engine) : undefined;
  const dt = v.drivetrain ? drivetrainDef(v.drivetrain) : undefined;
  const wheels = v.wheels.filter((w): w is ModuleRef => !!w).map(wheelDef);

  const mass =
    f.mass + (body?.mass ?? 0) + (eng?.mass ?? 0) + (dt?.mass ?? 0) + wheels.reduce((s, w) => s + w.mass, 0);
  // Worn engines pull less.
  const force = eng ? eng.force * (0.6 + 0.4 * (v.engine?.condition ?? 1)) : 0;
  // Mismatched wheels grip worse than a matched set.
  const radii = wheels.map((w) => w.radius);
  const mismatch = radii.length > 1 && Math.max(...radii) - Math.min(...radii) > 0.01 ? 0.05 : 0;
  const grip = wheels.length ? wheels.reduce((s, w) => s + w.grip, 0) / wheels.length - mismatch : 0.5;

  return {
    length: Math.max(f.length, body?.length ?? 0),
    width: Math.max(f.track + 0.3, body?.width ?? 0),
    height: f.deckHeight + (body ? body.height - 0.4 : 0.3),
    mass,
    accel: force / mass,
    brake: 9,
    topSpeed: dt?.topSpeed ?? 0,
    reverseSpeed: dt?.reverseSpeed ?? 0,
    wheelbase: f.frontAxle - f.rearAxle,
    maxSteer: f.maxSteer,
    grip,
    fuelCapacity: f.tank,
    thirst: eng?.thirst ?? 1,
  };
}

export type RigProblem =
  | 'noEngine'
  | 'noDrivetrain'
  | 'batteryMissing'
  | 'batteryFlat'
  | 'tankEmpty'
  | 'wheelMissing'
  | 'wheelWontFit'
  | 'brakesSeized'
  | 'brakesWorn'
  | 'exhaustHoled'
  | 'exhaustMissing'
  // Missed or loose fixings: it still goes, but the test drive shows it.
  | 'wheelLoose'
  | 'brakesLoose'
  | 'batteryLoose'
  | 'exhaustLoose';

/** Is something bolted on less than properly tight (fixings not torqued, or left loose)? */
export function isLoose(ref: Fixed | null | undefined, slot: BoltSlot): boolean {
  if (!ref || ref.torqued === undefined) return false;
  return ref.torqued < (BOLT_JOBS[slot].fixings?.count ?? 0) || (ref.under ?? 0) > 0;
}

/** Driving on something loose: you feel it (a wobble, a rattle), so you know to check it. */
export function feelLoose(v: Vehicle) {
  v.wheels.forEach((w) => w && isLoose(w, 'wheel') && (w.felt = true));
  const { battery, exhaust, caliper } = v.parts;
  if (isLoose(battery, 'battery')) battery!.felt = true;
  if (isLoose(exhaust, 'exhaust')) exhaust!.felt = true;
  if (isLoose(caliper, 'caliper')) caliper!.felt = true;
}

/** How badly the wheels are held on: 0 (all tight) and up, one for each loose or missing nut. */
export function wheelLooseness(v: Vehicle): number {
  const n = BOLT_JOBS.wheel.fixings?.count ?? 4;
  let loose = 0;
  for (const w of v.wheels) {
    if (!w || w.torqued === undefined) continue;
    loose += n - w.torqued + (w.under ?? 0);
  }
  return loose;
}

/**
 * What's wrong with a rig, as facts. The player doesn't see this list directly:
 * they find each problem by inspecting (inspect mode comes next).
 */
export function rigProblems(v: Vehicle): RigProblem[] {
  const out: RigProblem[] = [];
  const f = frameDef(v.frame);
  if (!v.engine) out.push('noEngine');
  if (!v.drivetrain) out.push('noDrivetrain');
  const bat = v.parts.battery;
  if (!bat) out.push('batteryMissing');
  else if ((bat.charge ?? 0) < 0.5) out.push('batteryFlat');
  if (v.fuel <= 0.01) out.push('tankEmpty');
  if (v.wheels.some((w) => !w)) out.push('wheelMissing');
  if (v.wheels.some((w) => w && wheelDef(w).boltPattern !== f.boltPattern)) out.push('wheelWontFit');
  const cal = v.parts.caliper;
  if (!cal || cal.seized) out.push('brakesSeized');
  const pads = v.parts.brakePads;
  if (!pads || pads.condition < 0.1) out.push('brakesWorn');
  const ex = v.parts.exhaust;
  if (!ex) out.push('exhaustMissing');
  else if (ex.holed) out.push('exhaustHoled');
  if (v.wheels.some((w) => isLoose(w, 'wheel'))) out.push('wheelLoose');
  if (isLoose(cal, 'caliper')) out.push('brakesLoose');
  if (isLoose(bat, 'battery')) out.push('batteryLoose');
  if (isLoose(ex, 'exhaust')) out.push('exhaustLoose');
  return out;
}

/** Will the engine fire? */
export function canStart(v: Vehicle): boolean {
  const p = rigProblems(v);
  return !p.some((x) => x === 'noEngine' || x === 'batteryMissing' || x === 'batteryFlat' || x === 'tankEmpty');
}

/** Can it roll at all (pushed, towed or driven)? Needs all four wheels and brakes that let go. */
export function canRoll(v: Vehicle): boolean {
  const p = rigProblems(v);
  return !p.some((x) => x === 'wheelMissing' || x === 'brakesSeized');
}

/** Can you drive it away under its own power? */
export function canDrive(v: Vehicle): boolean {
  return canStart(v) && canRoll(v) && !!v.drivetrain;
}
