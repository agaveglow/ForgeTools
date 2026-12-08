// Saves come in two halves, so they can move to cloud saves later without a rewrite:
//
//   Profile ─ who you are, and goes with you to any world: your name, and later your
//             skills, unlocks, blueprints, favour ledger and rig/weapon designs.
//   World   ─ one world: its seed (the generator rebuilds the land, walls and buildings
//             from it), the packs it uses, the clock, and everything players have changed
//             (rigs, loose pieces, heaps, stations, plots), plus where each player is and
//             what they're carrying in it.
//
// Both are plain data (JSON), keyed by stable ids. Storing them (on the device, in the
// cloud) is the client's job; the sim only makes and reads them.

import type { NoteEntry, PlayerState, TowLink, World } from './types';

export const SAVE_VERSION = 1;

export interface ProfileSave {
  version: number;
  /** The player's id: the same in every world they join. */
  id: string;
  name: string;
  /** Skill family to level 1 to 5 (from 0.4). */
  skills: Record<string, number>;
  /** Saved creations (from 0.3). */
  blueprints: unknown[];
  /** Favours owed and owing (from Tomasz's job). */
  favours: unknown[];
}

/** One player as they are in one world. */
export type WorldPlayer = Pick<PlayerState, 'id' | 'x' | 'z' | 'rot' | 'inVehicle' | 'bag' | 'hands' | 'tool' | 'holdingAssembly'> & {
  notebook: NoteEntry[];
};

export interface WorldSave {
  version: number;
  seed: number;
  /** Content packs in use, in order. Loading warns if one is missing. */
  packs: string[];
  clock: number;
  /** Everything that changes as you play; the rest of the world comes from the seed. */
  changed: Pick<World, 'vehicles' | 'pieces' | 'heaps' | 'stations' | 'plots' | 'assemblies' | 'nextAssemblyId'>;
  players: WorldPlayer[];
  tow?: Omit<TowLink, 'tension'>;
  /** Counter for new piece ids, so loaded and new pieces never share one. */
  nextPiece: number;
}

/** A deep copy through JSON: what's saved is exactly what would be written to disk. */
export const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));
