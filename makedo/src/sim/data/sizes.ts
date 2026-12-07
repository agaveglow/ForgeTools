// Rough sizes of loose things lying on the ground, for bumping and stacking: how far
// they reach from their middle (r, metres) and how tall they are lying flat (h).
// Data, so mods can add their own. First guesses, matched to the placeholder models.

import { isModuleId, isPartId, type CarryId } from './items';
import { MODULES, PARTS, type WheelDef } from './modules';
import base from '../../../packs/base/sizes.json';

export interface PieceSize {
  r: number;
  h: number;
}

/** By item id, and by part slot (packs/base/sizes.json). */
export const ITEM_SIZES: Record<string, PieceSize> = { ...base.items };

export const PART_SIZES: Record<string, PieceSize> = { ...base.partSlots };

export function pieceSize(id: CarryId): PieceSize {
  if (isModuleId(id)) {
    const m = MODULES[id];
    if (m.slot === 'wheel') {
      const w = m as WheelDef;
      return { r: w.radius, h: w.width }; // wheels lie flat
    }
    return { r: 0.6, h: 0.5 };
  }
  if (isPartId(id)) return PART_SIZES[PARTS[id].slot] ?? { r: 0.2, h: 0.15 };
  return ITEM_SIZES[id] ?? { r: 0.18, h: 0.1 };
}

/** You can shove anything up to this heavy along by walking into it (kg). */
export const PUSHABLE = 16;
