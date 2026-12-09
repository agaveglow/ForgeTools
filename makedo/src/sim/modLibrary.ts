import { parseContentMod, resolveModLoadOrder, type ContentModPack } from './mods';

export const MOD_LIBRARY_KEY = 'makedo.mod-library.v1';
export const ENABLED_MODS_KEY = 'makedo.enabled-mods.v1';

export interface ModLibraryEntry {
  pack: ContentModPack;
  installedAt: string;
}

export type ModLibraryResult =
  | { ok: true; entries: ModLibraryEntry[]; enabledIds: string[] }
  | { ok: false; error: string };

/** Read locally installed JSON packs. Invalid/corrupt entries are reported, never executed. */
export function readModLibrary(storage: Pick<Storage, 'getItem'>): ModLibraryResult {
  try {
    const raw = storage.getItem(MOD_LIBRARY_KEY);
    const values: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(values)) return { ok: false, error: 'The local mod library is damaged.' };
    const entries: ModLibraryEntry[] = [];
    const ids = new Set<string>();
    for (const value of values) {
      if (!value || typeof value !== 'object' || typeof (value as { raw?: unknown }).raw !== 'string') {
        return { ok: false, error: 'A stored mod entry is damaged. Export or clear the browser data only if you understand the consequences.' };
      }
      const entry = value as { raw: string; installedAt?: unknown };
      const parsed = parseContentMod(entry.raw);
      if (!parsed.ok) return { ok: false, error: 'A stored mod is no longer valid: ' + parsed.error };
      const id = parsed.pack.manifest.id;
      if (ids.has(id)) return { ok: false, error: 'Duplicate installed mod ID: ' + id };
      ids.add(id);
      entries.push({ pack: parsed.pack, installedAt: typeof entry.installedAt === 'string' ? entry.installedAt : '' });
    }
    const enabledRaw = storage.getItem(ENABLED_MODS_KEY);
    const enabled: unknown = enabledRaw ? JSON.parse(enabledRaw) : [];
    if (!Array.isArray(enabled) || !enabled.every((id) => typeof id === 'string')) {
      return { ok: false, error: 'The enabled mod list is damaged.' };
    }
    return { ok: true, entries, enabledIds: enabled as string[] };
  } catch {
    return { ok: false, error: 'Browser storage is unavailable or the mod library could not be read.' };
  }
}

/** Install a validated pack. Existing IDs require an explicit replacement choice. */
export function installModPack(storage: Pick<Storage, 'getItem' | 'setItem'>, raw: string, replace = false): ModLibraryResult {
  const parsed = parseContentMod(raw);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const current = readModLibrary(storage);
  if (!current.ok) return current;
  const id = parsed.pack.manifest.id;
  const index = current.entries!.findIndex((entry) => entry.pack.manifest.id === id);
  if (index >= 0 && !replace) return { ok: false, error: 'A mod with this ID is already installed. Choose Replace to update it.' };
  const entries = [...current.entries!];
  entries[index >= 0 ? index : entries.length] = {
    pack: parsed.pack,
    installedAt: new Date().toISOString(),
  };
  const enabledIds = current.enabledIds!;
  const validation = resolveModLoadOrder(entries.map((entry) => entry.pack), enabledIds);
  if (!validation.ok) return { ok: false, error: 'This update would break the enabled mod set: ' + validation.error };
  try {
    storage.setItem(MOD_LIBRARY_KEY, JSON.stringify(entries.map((entry) => ({
      raw: JSON.stringify(entry.pack),
      installedAt: entry.installedAt,
    }))));
    return { ok: true, entries, enabledIds };
  } catch {
    return { ok: false, error: 'The mod could not be stored. Browser storage may be full or unavailable.' };
  }
}

/** Enable or disable a pack only when the resulting set has a valid dependency order. */
export function setModEnabled(storage: Pick<Storage, 'getItem' | 'setItem'>, id: string, enabled: boolean): ModLibraryResult {
  const current = readModLibrary(storage);
  if (!current.ok) return current;
  if (!current.entries!.some((entry) => entry.pack.manifest.id === id)) return { ok: false, error: 'This mod is not installed.' };
  const ids = new Set(current.enabledIds!);
  if (enabled) ids.add(id); else ids.delete(id);
  const enabledIds = [...ids].sort();
  const validation = resolveModLoadOrder(current.entries!.map((entry) => entry.pack), enabledIds);
  if (!validation.ok) return { ok: false, error: validation.error };
  try {
    storage.setItem(ENABLED_MODS_KEY, JSON.stringify(enabledIds));
    return { ok: true, entries: current.entries, enabledIds };
  } catch {
    return { ok: false, error: 'The enabled mod list could not be saved.' };
  }
}

/** Restore the exact mod set recorded by a world, validating all packs and dependencies first. */
export function setEnabledModSet(storage: Pick<Storage, 'getItem' | 'setItem'>, requestedIds: string[]): ModLibraryResult {
  const current = readModLibrary(storage);
  if (!current.ok) return current;
  if (!Array.isArray(requestedIds) || requestedIds.length > 64 ||
      !requestedIds.every((id) => typeof id === 'string') ||
      new Set(requestedIds).size !== requestedIds.length) {
    return { ok: false, error: 'The world contains an invalid mod dependency list.' };
  }
  const validation = resolveModLoadOrder(current.entries.map((entry) => entry.pack), requestedIds);
  if (!validation.ok) return { ok: false, error: validation.error };
  const enabledIds = validation.packs.map((pack) => pack.manifest.id);
  try {
    storage.setItem(ENABLED_MODS_KEY, JSON.stringify(enabledIds));
    return { ok: true, entries: current.entries, enabledIds };
  } catch {
    return { ok: false, error: 'The required mod set could not be saved to browser storage.' };
  }
}

/** Uninstall only when no currently enabled pack depends on the removed pack. */
export function removeModPack(storage: Pick<Storage, 'getItem' | 'setItem'>, id: string): ModLibraryResult {
  const current = readModLibrary(storage);
  if (!current.ok) return current;
  const entries = current.entries!.filter((entry) => entry.pack.manifest.id !== id);
  if (entries.length === current.entries!.length) return { ok: false, error: 'This mod is not installed.' };
  const enabledIds = current.enabledIds!.filter((item) => item !== id);
  const validation = resolveModLoadOrder(entries.map((entry) => entry.pack), enabledIds);
  if (!validation.ok) return { ok: false, error: 'Disable dependent mods before uninstalling: ' + validation.error };
  try {
    storage.setItem(MOD_LIBRARY_KEY, JSON.stringify(entries.map((entry) => ({
      raw: JSON.stringify(entry.pack),
      installedAt: entry.installedAt,
    }))));
    storage.setItem(ENABLED_MODS_KEY, JSON.stringify(enabledIds));
    return { ok: true, entries, enabledIds };
  } catch {
    return { ok: false, error: 'The mod could not be removed from browser storage.' };
  }
}

/** Return the validated dependency-first load order for the enabled local packs. */
export function getEnabledModLoadOrder(storage: Pick<Storage, 'getItem' | 'setItem'>) {
  const current = readModLibrary(storage);
  if (!current.ok) return current;
  const result = resolveModLoadOrder(current.entries!.map((entry) => entry.pack), current.enabledIds!);
  return result.ok ? { ok: true as const, entries: current.entries!, enabledIds: current.enabledIds!, packs: result.packs } : { ok: false as const, error: result.error };
}
