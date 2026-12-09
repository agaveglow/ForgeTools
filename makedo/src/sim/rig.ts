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
import type { ModuleRef, Vehicle } from './types';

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
  /** Effective grip at each axle, including individual tyre wear. */
  frontGrip: number;
  rearGrip: number;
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
  // Grip is derived from each installed tyre, its wear and whether it fits the hub.
  const axleGrip = (indices: number[]) => {
    const values = indices.map((i) => {
      const ref = v.wheels[i];
      if (!ref) return 0.12;
      const def = wheelDef(ref);
      const fit = def.boltPattern === f.boltPattern ? 1 : 0.62;
      return def.grip * (0.3 + 0.7 * ref.condition) * fit;
    });
    return values.reduce((sum, value) => sum + value, 0) / values.length;
  };
  const frontGrip = axleGrip([0, 1]);
  const rearGrip = axleGrip([2, 3]);
  const radii = wheels.map((w) => w.radius);
  const mismatch = radii.length > 1 && Math.max(...radii) - Math.min(...radii) > 0.01 ? 0.06 : 0;
  const grip = Math.max(0.12, (frontGrip + rearGrip) / 2 - mismatch);
  const padCondition = v.parts.brakePads ? Math.max(0.18, v.parts.brakePads.condition) : 0.28;
  const caliperCondition = v.parts.caliper ? (v.parts.caliper.seized ? 0.08 : Math.max(0.35, v.parts.caliper.condition)) : 0.42;
  // The current pad/caliper assembly acts on the front axle, so front tyre grip
  // limits how much braking force can be put into the ground without locking up.
  const brake = 9 * padCondition * caliperCondition * Math.max(0.45, Math.min(1, frontGrip / 0.82));

  return {
    length: Math.max(f.length, body?.length ?? 0),
    width: Math.max(f.track + 0.3, body?.width ?? 0),
    height: f.deckHeight + (body ? body.height - 0.4 : 0.3),
    mass,
    accel: force / mass,
    brake,
    topSpeed: dt?.topSpeed ?? 0,
    reverseSpeed: dt?.reverseSpeed ?? 0,
    wheelbase: f.frontAxle - f.rearAxle,
    maxSteer: f.maxSteer,
    grip,
    frontGrip,
    rearGrip,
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
  | 'exhaustMissing';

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
