// Things you can carry are data: goods, materials and tools. Parts (battery, exhaust,
// brakes) live in modules.ts and can be carried too. Every item has a weight (kg)
// and a trade value in V (1 fuel can = 10 V). Players never see V: only the
// trade screen's balance meter uses it. Numbers are first guesses from the design doc.

import { MODULES, PARTS, type ModuleId, type PartId } from './modules';

export type ItemKind = 'good' | 'material' | 'tool' | 'part' | 'module';

export interface ItemDef {
  kind: ItemKind;
  name: string;
  /** Carry weight, kg. */
  weight: number;
  value: number;
  /** One line about what it's for, shown in the bag. */
  note?: string;
}

export const ITEMS = {
  // ── Goods (what people trade) ──────────────────────────
  fuelCan: { kind: 'good', name: 'Fuel can', weight: 10, value: 10, note: 'What the van runs on. Everyone takes fuel.' },
  foodCrate: { kind: 'good', name: 'Food crate', weight: 5, value: 8, note: 'Good to trade.' },
  scrapBundle: { kind: 'material', name: 'Scrap metal bundle', weight: 4, value: 2, note: 'Builds machines; trades at the market.' },
  timber: { kind: 'material', name: 'Timber', weight: 4, value: 2, note: 'Old pallets and planks. Builds machines.' },
  strap: { kind: 'material', name: 'Salvaged strap', weight: 0.5, value: 1, note: 'Seat belts and ratchet straps. Makes a tow rope.' },

  // ── Tools (owned from the start) ───────────────────────
  wheelBrace: { kind: 'tool', name: 'Wheel brace', weight: 1.5, value: 6, note: 'Undoes wheel nuts.' },
  socketSet: { kind: 'tool', name: 'Socket set', weight: 3, value: 12, note: 'Undoes most bolts.' },
  multimeter: { kind: 'tool', name: 'Multimeter', weight: 0.5, value: 10, note: 'Measures battery voltage.' },

  // ── Tools found in the hollow ──────────────────────────
  // Power: for now it runs off its own salvaged cells; once the generator exists, it needs that.
  buzzWelder: { kind: 'tool', name: 'Buzz-box welder', weight: 7, value: 30, note: 'Welds patches and plate. Burns scrap as filler.' },
} satisfies Record<string, ItemDef>;

export type ItemId = keyof typeof ITEMS;

/** Anything you can carry or leave lying about: an item, a loose part, or a whole module (a wheel). */
export type CarryId = ItemId | PartId | ModuleId;

/** Name, weight, value and kind for anything you can carry. */
export function carryDef(id: CarryId): ItemDef {
  if (id in ITEMS) return ITEMS[id as ItemId];
  if (id in PARTS) {
    const p = PARTS[id as PartId];
    return { kind: 'part', name: p.name, weight: p.weight, value: p.value };
  }
  const m = MODULES[id as ModuleId];
  return { kind: 'module', name: m.name, weight: m.mass, value: m.value };
}

export const isModuleId = (id: CarryId): id is ModuleId => id in MODULES;
export const isPartId = (id: CarryId): id is PartId => id in PARTS;
