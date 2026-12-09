// Storage-agnostic save slots. The browser is only one possible storage adapter.
// Keep slot metadata separate from simulation rules so desktop/cloud storage can
// implement the same small interface later.

import { parseSave, type SaveFile } from './save';
import type { WorldMapId } from './types';

export const SAVE_SLOT_PREFIX = 'makedo.slot.v1.';

export interface StorageLike {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SaveSlotMetadata {
  id: string;
  name: string;
  savedAt: string;
  worldName: string;
  seed: number;
  playerX: number;
  playerZ: number;
  /** Required content packs, stored dependency-first. */
  modIds: string[];
  mapId: WorldMapId;
}

interface SaveSlotDocument {
  format: 1;
  metadata: SaveSlotMetadata;
  save: SaveFile;
}

function slotKey(id: string): string {
  if (!/^[a-zA-Z0-9_-]{1,48}$/.test(id)) throw new Error('Invalid save slot ID');
  return SAVE_SLOT_PREFIX + id;
}

function readDocument(storage: StorageLike, id: string): SaveSlotDocument | undefined {
  let raw: string | null;
  try {
    raw = storage.getItem(slotKey(id));
  } catch {
    return undefined;
  }
  if (!raw) return undefined;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return undefined;
    const doc = value as Partial<SaveSlotDocument>;
    if (doc.format !== 1 || !doc.metadata || typeof doc.metadata !== 'object') return undefined;
    if (typeof doc.metadata.id !== 'string' || doc.metadata.id !== id ||
        typeof doc.metadata.name !== 'string' || typeof doc.metadata.savedAt !== 'string' ||
        typeof doc.metadata.worldName !== 'string' || !Number.isFinite(doc.metadata.seed) ||
        !Number.isFinite(doc.metadata.playerX) || !Number.isFinite(doc.metadata.playerZ) ||
        (doc.metadata.modIds !== undefined && (!Array.isArray(doc.metadata.modIds) || !doc.metadata.modIds.every((id) => typeof id === 'string'))) ||
        (doc.metadata.mapId !== undefined && !['graft', 'moorland-depot'].includes(doc.metadata.mapId))) return undefined;
    const save = parseSave(JSON.stringify(doc.save));
    if (!save) return undefined;
    const metadata: SaveSlotMetadata = { ...doc.metadata, modIds: doc.metadata.modIds ?? save.state.world.modIds ?? [], mapId: doc.metadata.mapId ?? save.state.world.mapId ?? 'graft' };
    return { format: 1, metadata, save };
  } catch {
    return undefined;
  }
}

/** List valid slots only; malformed or unrelated storage entries are ignored. */
export function listSaveSlots(storage: StorageLike): SaveSlotMetadata[] {
  const ids: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key?.startsWith(SAVE_SLOT_PREFIX)) ids.push(key.slice(SAVE_SLOT_PREFIX.length));
  }
  return ids.map((id) => readDocument(storage, id)?.metadata)
    .filter((item): item is SaveSlotMetadata => !!item)
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

/** Persist a detached, validated save snapshot to a named slot. */
export function writeSaveSlot(
  storage: StorageLike,
  id: string,
  name: string,
  save: SaveFile,
): SaveSlotMetadata {
  const key = slotKey(id);
  const validated = parseSave(JSON.stringify(save));
  if (!validated) throw new Error('Cannot save an invalid MakeDo snapshot');
  const cleanName = name.trim();
  if (!cleanName || cleanName.length > 48) throw new Error('Save slot name must be 1–48 characters');
  const metadata: SaveSlotMetadata = {
    id,
    name: cleanName,
    savedAt: validated.savedAt,
    worldName: validated.state.world.name,
    seed: validated.state.world.seed,
    playerX: validated.state.player.x,
    playerZ: validated.state.player.z,
    modIds: [...(validated.state.world.modIds ?? [])],
    mapId: validated.state.world.mapId ?? 'graft',
  };
  const document: SaveSlotDocument = { format: 1, metadata, save: validated };
  storage.setItem(key, JSON.stringify(document));
  return metadata;
}

/** Load and validate a slot before returning it to the simulation. */
export function readSaveSlot(storage: StorageLike, id: string): SaveFile | undefined {
  return readDocument(storage, id)?.save;
}

export function renameSaveSlot(storage: StorageLike, id: string, name: string): SaveSlotMetadata | undefined {
  const document = readDocument(storage, id);
  if (!document) return undefined;
  const cleanName = name.trim();
  if (!cleanName || cleanName.length > 48) throw new Error('Save slot name must be 1–48 characters');
  document.metadata.name = cleanName;
  storage.setItem(slotKey(id), JSON.stringify(document));
  return document.metadata;
}

export function deleteSaveSlot(storage: StorageLike, id: string): boolean {
  const key = slotKey(id);
  if (!readDocument(storage, id)) return false;
  storage.removeItem(key);
  return true;
}
