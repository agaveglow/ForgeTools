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

import type { BuildAssembly, NoteEntry, PlayerState, TowLink, World } from './types';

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

/**
 * Validate a saved construction before it enters the live simulation.
 * Missing sections remain valid for older snapshots; malformed parent trees and
 * dangling component/connection references are rejected before rendering or editing.
 */
export function isBuildAssemblySnapshot(value: unknown): value is BuildAssembly {
  if (!value || typeof value !== 'object') return false;
  const assembly = value as Partial<BuildAssembly>;
  const finite = (number: unknown) => typeof number === 'number' && Number.isFinite(number);
  if (typeof assembly.id !== 'string' || !assembly.id
    || typeof assembly.owner !== 'string'
    || !finite(assembly.x) || !finite(assembly.y) || !finite(assembly.z) || !finite(assembly.rot)
    || !finite(assembly.rev)
    || !['unclassified', 'workbench', 'trolleyJack', 'generator'].includes(assembly.function ?? '')
    || !Array.isArray(assembly.components) || !Array.isArray(assembly.connections)) return false;

  const componentIds = new Set<string>();
  for (const component of assembly.components) {
    if (!component || typeof component !== 'object'
      || typeof component.id !== 'string' || !component.id || componentIds.has(component.id)
      || !component.thing || typeof component.thing.def !== 'string'
      || !finite(component.thing.condition) || component.thing.condition < 0 || component.thing.condition > 1
      || (component.thing.charge !== undefined
        && (!finite(component.thing.charge) || component.thing.charge < 0 || component.thing.charge > 1))
      || (component.thing.fuel !== undefined
        && (!finite(component.thing.fuel) || component.thing.fuel < 0 || component.thing.fuel > 1))
      || (component.tilt !== undefined
        && (!Array.isArray(component.tilt) || component.tilt.length !== 2 || !component.tilt.every(finite)))
      || (component.parentId != null && typeof component.parentId !== 'string')
      || !finite(component.x) || !finite(component.y) || !finite(component.z) || !finite(component.rot)) return false;
    componentIds.add(component.id);
  }

  const sections = assembly.sections ?? [];
  if (!Array.isArray(sections)) return false;
  const sectionById = new Map<string, { parentId: string | null }>();
  for (const section of sections) {
    if (!section || typeof section !== 'object'
      || typeof section.id !== 'string' || !section.id || sectionById.has(section.id)
      || componentIds.has(section.id)
      || (section.parentId !== null && typeof section.parentId !== 'string')
      || typeof section.name !== 'string'
      || !finite(section.x) || !finite(section.y) || !finite(section.z) || !finite(section.rot)
      || !finite(section.condition) || section.condition < 0 || section.condition > 1) return false;
    sectionById.set(section.id, { parentId: section.parentId });
  }
  for (const component of assembly.components) {
    if (component.parentId != null && !sectionById.has(component.parentId)) return false;
  }
  for (const [id, section] of sectionById) {
    const seen = new Set<string>([id]);
    let parentId = section.parentId;
    while (parentId) {
      if (seen.has(parentId)) return false;
      seen.add(parentId);
      const parent = sectionById.get(parentId);
      if (!parent) return false;
      parentId = parent.parentId;
    }
  }

  const connectionIds = new Set<string>();
  for (const connection of assembly.connections) {
    if (!connection || typeof connection !== 'object'
      || typeof connection.id !== 'string' || !connection.id || connectionIds.has(connection.id)
      || typeof connection.a !== 'string' || typeof connection.b !== 'string'
      || connection.a === connection.b
      || !componentIds.has(connection.a) || !componentIds.has(connection.b)
      || !['bolt', 'weld', 'hinge', 'axle', 'rope', 'wire'].includes(connection.method)) return false;
    connectionIds.add(connection.id);
  }
  return true;
}

/** Validate carried-item state in player inventories before loading a world. */
export function validateSavedInventories(value: unknown): boolean {
  if (!Array.isArray(value)) return false;
  const finite = (number: unknown): number is number => typeof number === 'number' && Number.isFinite(number);
  const validItem = (item: unknown): boolean => {
    if (!item || typeof item !== 'object') return false;
    const carried = item as Record<string, unknown>;
    return typeof carried.def === 'string'
      && finite(carried.condition) && carried.condition >= 0 && carried.condition <= 1
      && (carried.charge === undefined || (finite(carried.charge) && carried.charge >= 0 && carried.charge <= 1))
      && (carried.fuel === undefined || (finite(carried.fuel) && carried.fuel >= 0 && carried.fuel <= 1))
      && (carried.seized === undefined || typeof carried.seized === 'boolean')
      && (carried.holed === undefined || typeof carried.holed === 'boolean')
      && (carried.paint === undefined || typeof carried.paint === 'string');
  };
  return value.every((player) => {
    if (!player || typeof player !== 'object') return false;
    const state = player as Record<string, unknown>;
    return Array.isArray(state.bag)
      && state.bag.every(validItem)
      && (state.hands === undefined || state.hands === null || validItem(state.hands));
  });
}

/** Validate all saved constructions together before a world is allowed into the simulation. */
export function validateSavedAssemblies(value: unknown): boolean {
  if (!Array.isArray(value)) return false;
  const ids = new Set<string>();
  for (const assembly of value) {
    if (!isBuildAssemblySnapshot(assembly) || ids.has(assembly.id)) return false;
    ids.add(assembly.id);
  }
  return true;
}

/** A deep copy through JSON: what's saved is exactly what would be written to disk. */
export const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));
