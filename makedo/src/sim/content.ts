// Content packs: all the game's things (items, rig modules, parts, mods, stations, salvage
// jobs, junk heaps, piece sizes) come from packs, not code. The base game is itself a
// pack (packs/base/). A mod is another pack with the same files, all optional:
//
//   packs/<id>/pack.json      id, name, version, description
//   packs/<id>/items.json     new items, or changes to base ones (same id = override)
//   packs/<id>/modules.json   frames, engines, drivetrains, bodies, wheels
//   packs/<id>/parts.json     batteries, exhausts, brake parts
//   packs/<id>/mods.json      bolt-on mods (front, roof, rear, body, cabin)
//   packs/<id>/stations.json  work stations
//   packs/<id>/jobs.json      { salvage, bolt, weld, heaps, torque }: times, tools, fixings, yields
//   packs/<id>/sizes.json     { items, partSlots }: how big loose pieces are
//
// Packs are applied in order at start-up, before the world is made, so later packs win.
// A world remembers which packs it was made with (GameState.packs).

import basePack from '../../packs/base/pack.json';
import { ITEMS, type ItemDef } from './data/items';
import { MODS, MODULES, PARTS, type ModDef, type ModuleDef, type PartDef } from './data/modules';
import { ITEM_SIZES, PART_SIZES, type PieceSize } from './data/sizes';
import { STATIONS, type StationData } from './data/stations';
import { BOLT_JOBS, HEAPS, SALVAGE_JOBS, TORQUE, WELD_JOBS, type HeapDef, type SalvageJob, type TorqueDef } from './data/tools';

export interface PackInfo {
  id: string;
  name: string;
  version: string;
  description?: string;
}

export interface ContentPack {
  info: PackInfo;
  items?: Record<string, ItemDef>;
  modules?: Record<string, ModuleDef>;
  parts?: Record<string, PartDef>;
  mods?: Record<string, ModDef>;
  stations?: Record<string, StationData>;
  jobs?: {
    salvage?: Record<string, SalvageJob>;
    bolt?: Record<string, SalvageJob>;
    weld?: Record<string, { scrap: number; seconds: number }>;
    heaps?: Record<string, HeapDef>;
    torque?: Partial<TorqueDef>;
  };
  sizes?: { items?: Record<string, PieceSize>; partSlots?: Record<string, PieceSize> };
}

/** The base game (already loaded: its files are read by the data tables themselves). */
export const BASE_PACK: PackInfo = basePack;

/** Packs in use, in the order they were applied. */
export const loadedPacks: PackInfo[] = [BASE_PACK];

/** Add a pack's things on top of what's loaded. Same id = the pack's version replaces it. */
export function applyPack(pack: ContentPack) {
  if (loadedPacks.some((p) => p.id === pack.info.id)) return;
  Object.assign(ITEMS, pack.items);
  Object.assign(MODULES, pack.modules);
  Object.assign(PARTS, pack.parts);
  Object.assign(MODS, pack.mods);
  Object.assign(STATIONS, pack.stations);
  Object.assign(SALVAGE_JOBS, pack.jobs?.salvage);
  Object.assign(BOLT_JOBS, pack.jobs?.bolt);
  Object.assign(WELD_JOBS, pack.jobs?.weld);
  Object.assign(HEAPS, pack.jobs?.heaps);
  Object.assign(TORQUE, pack.jobs?.torque);
  Object.assign(ITEM_SIZES, pack.sizes?.items);
  Object.assign(PART_SIZES, pack.sizes?.partSlots);
  loadedPacks.push(pack.info);
}

const PACK_FILES = ['items', 'modules', 'parts', 'mods', 'stations', 'jobs', 'sizes'] as const;

/**
 * Read a pack from a folder, given a way to read one of its files (fetch in the browser,
 * the file system on a server). Missing files are fine: a pack can change just one thing.
 */
export async function readPack(readFile: (name: string) => Promise<string | undefined>): Promise<ContentPack> {
  const info = await readFile('pack.json');
  if (!info) throw new Error('A pack needs a pack.json');
  const pack: ContentPack = { info: JSON.parse(info) };
  for (const f of PACK_FILES) {
    const text = await readFile(`${f}.json`);
    if (text) (pack as unknown as Record<string, unknown>)[f] = JSON.parse(text);
  }
  return pack;
}
