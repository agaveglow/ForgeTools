// Things you can carry are data: goods, materials and tools. The numbers live in the
// content packs (packs/base/items.json); this file gives them their shape. Parts (battery, exhaust,
// brakes) live in modules.ts and can be carried too. Every item has a weight (kg)
// Carry weight and item descriptions are gameplay properties. Exchange has no fixed value or currency.

import base from '../../../packs/base/items.json';
import { MODULES, PARTS, type ModuleId, type PartId } from './modules';

export type ItemKind = 'good' | 'material' | 'tool' | 'part' | 'module';

export interface ItemDef {
  kind: ItemKind;
  name: string;
  /** Carry weight, kg. */
  weight: number;
  /** One line about what it's for, shown in the bag. */
  note?: string;
}

/** Every carryable item, by id: the base pack plus any mod packs (see content.ts). */
export const ITEMS: Record<string, ItemDef> = { ...(base as Record<string, ItemDef>) };

/** An item's id, e.g. 'fuelCan'. Any string, because packs can add new ones. */
export type ItemId = string;

/** Anything you can carry or leave lying about: an item, a loose part, or a whole module (a wheel). */
export type CarryId = ItemId | PartId | ModuleId;

/** Name, weight and kind for anything you can carry. */
export function carryDef(id: CarryId): ItemDef {
  if (id in ITEMS) return ITEMS[id];
  if (id in PARTS) {
    const p = PARTS[id];
    return { kind: 'part', name: p.name, weight: p.weight };
  }
  const m = MODULES[id];
  return { kind: 'module', name: m.name, weight: m.mass };
}

export const isModuleId = (id: CarryId): id is ModuleId => id in MODULES;
export const isPartId = (id: CarryId): id is PartId => id in PARTS;
