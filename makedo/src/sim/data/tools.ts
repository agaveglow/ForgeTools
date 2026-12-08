// The DIY build tools, and what each salvage job needs. The job numbers are in
// packs/base/jobs.json: the rules that use
// it are in sim/tools.ts. Times are seconds of holding E (first guesses, to tune).

import type { ItemId } from './items';
import base from '../../../packs/base/jobs.json';

export type ToolId = 'salvage' | 'grab' | 'siphon' | 'weld' | 'bolt';

export interface ToolDef {
  name: string;
  /** What it does, one line for the tool bar. */
  does: string;
}

/** In tool-bar order: salvage, grab, siphon, weld and bolt. */
export const TOOL_ORDER: ToolId[] = ['salvage', 'grab', 'siphon', 'weld', 'bolt'];

export const TOOLS: Record<ToolId, ToolDef> = {
  salvage: { name: 'Salvage', does: 'Strip parts off wrecks; pull scrap from heaps' },
  grab: { name: 'Grab', does: 'Pick things up and put them down' },
  siphon: { name: 'Siphon', does: 'Recover fuel from wrecks into a fuel can' },
  weld: { name: 'Weld', does: 'Patch holes; weld scrap plate on' },
  bolt: { name: 'Bolt', does: 'Fit what you are holding onto a rig' },
};

/** Things you can take off a rig, what tool each needs, and how long it takes. */
export type SalvageSlot = 'wheel' | 'battery' | 'exhaust' | 'brakePads' | 'caliper' | 'alternator' | 'engine' | 'body';

export interface SalvageJob {
  needs: ItemId;
  seconds: number;
  /** The fixings that hold it on (four wheel nuts), undone one after another as you hold. */
  fixings?: Fixings;
}

export interface Fixings {
  count: number;
  name: string;
  names: string;
}

/**
 * The torque moment: after fitting a part, each fixing is tightened by holding E while a
 * marker climbs, and letting go in the green zone. `seconds` is how long it takes to reach
 * `strip` (too tight: the thread strips). Under the green it's loose (the test drive shows it).
 */
export interface TorqueDef {
  seconds: number;
  green: [number, number];
  strip: number;
  /** The wider zone for the relaxed torque setting (accessibility). */
  relaxedGreen: [number, number];
}
export const TORQUE = base.torque as TorqueDef;

export const SALVAGE_JOBS = { ...base.salvage } as Record<SalvageSlot, SalvageJob>;

/** Fitting is the same work as taking off, in reverse (later: plus a torque moment). */
export type BoltSlot = Exclude<SalvageSlot, 'body' | 'engine'>;
export const BOLT_JOBS = { ...base.bolt } as Record<BoltSlot, SalvageJob>;

/** Welding jobs: how much scrap each burns and how long it takes. */
export type WeldJob = 'patchExhaust' | 'sidePlate';
export const WELD_JOBS = { ...base.weld } as Record<WeldJob, { scrap: number; seconds: number }>;

/**
 * Breaking up a wreck's body shell: each hold of Salvage cuts one hole and a scrap bundle
 * falls out. This many cuts and the shell is gone. Each hole is this big (radius, metres).
 */
export const BODY_SCRAP = 3;
export const CUT_RADIUS = 0.45;

/** Junk heaps: what each gives, how many, and how long each pull takes. */
export type HeapKind = 'scrap' | 'pallets' | 'seats';

export interface HeapDef {
  name: string;
  gives: ItemId;
  count: number;
  seconds: number;
}

export const HEAPS = { ...base.heaps } as Record<HeapKind, HeapDef>;

/** Anything heavier than this goes in your hands, not your bag (kg). */
export const BAG_ITEM_LIMIT = 8;
/** Carrying more than this in your hands slows you to a walk (kg). */
export const HEAVY_IN_HANDS = 12;
