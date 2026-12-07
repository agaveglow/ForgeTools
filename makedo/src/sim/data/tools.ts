// The DIY build tools, and what each salvage job needs. All data: the rules that use
// it are in sim/tools.ts. Times are seconds of holding E (first guesses, to tune).

import type { ItemId } from './items';

export type ToolId = 'salvage' | 'grab' | 'weld' | 'bolt';

export interface ToolDef {
  name: string;
  /** What it does, one line for the tool bar. */
  does: string;
}

/** In tool-bar order: key 1 is salvage, 2 grab, 3 weld, 4 bolt. */
export const TOOL_ORDER: ToolId[] = ['salvage', 'grab', 'weld', 'bolt'];

export const TOOLS: Record<ToolId, ToolDef> = {
  salvage: { name: 'Salvage', does: 'Strip parts off wrecks; pull scrap from heaps' },
  grab: { name: 'Grab', does: 'Pick things up and put them down' },
  weld: { name: 'Weld', does: 'Patch holes; weld scrap plate on' },
  bolt: { name: 'Bolt', does: 'Fit what you are holding onto a rig' },
};

/** Things you can take off a rig, what tool each needs, and how long it takes. */
export type SalvageSlot = 'wheel' | 'battery' | 'exhaust' | 'brakePads' | 'caliper' | 'body';

export interface SalvageJob {
  needs: ItemId;
  seconds: number;
}

export const SALVAGE_JOBS: Record<SalvageSlot, SalvageJob> = {
  wheel: { needs: 'wheelBrace', seconds: 3 },
  battery: { needs: 'socketSet', seconds: 2 },
  exhaust: { needs: 'socketSet', seconds: 4 },
  brakePads: { needs: 'socketSet', seconds: 2 },
  caliper: { needs: 'socketSet', seconds: 3 },
  // Cutting one panel out of a wreck's body shell (it takes BODY_SCRAP cuts to strip it).
  body: { needs: 'socketSet', seconds: 2.5 },
};

/** Fitting is the same work as taking off, in reverse (later: plus a torque moment). */
export type BoltSlot = Exclude<SalvageSlot, 'body'>;
export const BOLT_JOBS: Record<BoltSlot, SalvageJob> = {
  wheel: { needs: 'wheelBrace', seconds: 3 },
  battery: { needs: 'socketSet', seconds: 2 },
  exhaust: { needs: 'socketSet', seconds: 4 },
  brakePads: { needs: 'socketSet', seconds: 2 },
  caliper: { needs: 'socketSet', seconds: 3 },
};

/** Welding jobs: how much scrap each burns and how long it takes. */
export type WeldJob = 'patchExhaust' | 'sidePlate';
export const WELD_JOBS: Record<WeldJob, { scrap: number; seconds: number }> = {
  patchExhaust: { scrap: 1, seconds: 5 },
  sidePlate: { scrap: 2, seconds: 8 },
};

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

export const HEAPS: Record<HeapKind, HeapDef> = {
  scrap: { name: 'scrap heap', gives: 'scrapBundle', count: 6, seconds: 2 },
  pallets: { name: 'pallet stack', gives: 'timber', count: 4, seconds: 2 },
  seats: { name: 'pile of old car seats', gives: 'strap', count: 5, seconds: 1.5 },
};

/** Anything heavier than this goes in your hands, not your bag (kg). */
export const BAG_ITEM_LIMIT = 8;
/** Carrying more than this in your hands slows you to a walk (kg). */
export const HEAVY_IN_HANDS = 12;
