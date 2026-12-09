import type { WorldMapId } from './types';
import { getStartingLocations, isStartPreferenceId } from './world/startLocations';

export const WORLD_SEED_LIBRARY_KEY = 'makedo.world-seeds.v1';
export const WORLD_SEED_CONFIG_VERSION = 1;
export interface WorldSeedConfig {
  version: 1;
  id: string;
  name: string;
  seed: number;
  mapId: WorldMapId;
  startLocationId: string;
  createdAt: string;
}
export interface SeedStorage { getItem(key: string): string | null; setItem(key: string, value: string): void; }

export function validateWorldSeedConfig(value: unknown): value is WorldSeedConfig {
  if (!value || typeof value !== 'object') return false;
  const config = value as Partial<WorldSeedConfig>;
  if (config.version !== WORLD_SEED_CONFIG_VERSION || typeof config.id !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(config.id) ||
      typeof config.name !== 'string' || !config.name.trim() || config.name.length > 48 ||
      !Number.isInteger(config.seed) || config.seed! < 1 || config.seed! > 2_147_483_647 ||
      (config.mapId !== 'graft' && config.mapId !== 'moorland-depot') || typeof config.startLocationId !== 'string' ||
      typeof config.createdAt !== 'string' || !Number.isFinite(Date.parse(config.createdAt))) return false;
  return config.startLocationId === 'generator' || isStartPreferenceId(config.startLocationId) || getStartingLocations(config.mapId).some((site) => site.id === config.startLocationId);
}

export function parseWorldSeedConfig(raw: string): WorldSeedConfig | undefined {
  try { const value: unknown = JSON.parse(raw); return validateWorldSeedConfig(value) ? value : undefined; }
  catch { return undefined; }
}

export function readWorldSeedLibrary(storage: SeedStorage): WorldSeedConfig[] {
  try {
    const raw = storage.getItem(WORLD_SEED_LIBRARY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    return parsed.filter((item): item is WorldSeedConfig => {
      if (!validateWorldSeedConfig(item) || seen.has(item.id)) return false;
      seen.add(item.id); return true;
    }).slice(0, 100);
  } catch { return []; }
}

export function writeWorldSeedLibrary(storage: SeedStorage, configs: WorldSeedConfig[]): { ok: boolean; error?: string } {
  if (configs.length > 100) return { ok: false, error: 'The seed library can contain at most 100 configurations.' };
  if (!configs.every(validateWorldSeedConfig) || new Set(configs.map((item) => item.id)).size !== configs.length) return { ok: false, error: 'The seed library contains an invalid or duplicate configuration.' };
  try { storage.setItem(WORLD_SEED_LIBRARY_KEY, JSON.stringify(configs)); return { ok: true }; }
  catch { return { ok: false, error: 'Browser storage is unavailable or full; the seed library was not changed.' }; }
}

export function saveWorldSeedConfig(storage: SeedStorage, config: WorldSeedConfig): { ok: boolean; error?: string } {
  if (!validateWorldSeedConfig(config)) return { ok: false, error: 'This seed configuration is invalid.' };
  const library = readWorldSeedLibrary(storage);
  const index = library.findIndex((item) => item.id === config.id);
  if (index < 0 && library.length >= 100) return { ok: false, error: 'The seed library is full. Delete a configuration before saving another.' };
  if (index < 0) library.push(config); else library[index] = config;
  return writeWorldSeedLibrary(storage, library);
}

export function deleteWorldSeedConfig(storage: SeedStorage, id: string): { ok: boolean; error?: string } {
  return writeWorldSeedLibrary(storage, readWorldSeedLibrary(storage).filter((item) => item.id !== id));
}
