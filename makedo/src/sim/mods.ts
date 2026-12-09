// Strict, data-only content mod format. Mod files are JSON; this module never
// evaluates scripts, imports modules or loads executable code from a pack.

import type { ObjectFamily, ObjectMaterial, WorldObjectArchetype } from './data/worldObjects';

export const MOD_FORMAT_VERSION = 1;
export const MOD_GAME_VERSION = '0.3.0';

export interface ModDependency {
  id: string;
  minVersion?: string;
}

export interface ContentModManifest {
  format: typeof MOD_FORMAT_VERSION;
  id: string;
  name: string;
  author: string;
  version: string;
  gameVersion: string;
  description: string;
  dependencies: ModDependency[];
  conflicts: string[];
}

export interface ContentModPack {
  manifest: ContentModManifest;
  content: {
    worldObjects: WorldObjectArchetype[];
  };
}

export type ModPackResult =
  | { ok: true; pack: ContentModPack }
  | { ok: false; error: string };

const FAMILY = new Set<ObjectFamily>(['gadget', 'tool', 'computer', 'security', 'weapon', 'machinery']);
const MATERIAL = new Set<ObjectMaterial>([
  'steel', 'aluminium', 'copper', 'plastic', 'rubber', 'glass',
  'circuit-board', 'ceramic', 'composite',
]);
const VERSION = /^\d+\.\d+\.\d+$/;
const MOD_ID = /^[a-z0-9][a-z0-9.-]{1,63}$/;

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function onlyKeys(value: Record<string, unknown>, allowed: string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

function text(value: unknown, max: number, min = 1): value is string {
  return typeof value === 'string' && value.trim().length >= min && value.length <= max;
}

function stringList(value: unknown, maxItems: number, maxLength: number): value is string[] {
  return Array.isArray(value) && value.length <= maxItems &&
    value.every((item) => text(item, maxLength));
}

function validateArchetype(value: unknown, modId: string): value is WorldObjectArchetype {
  if (!record(value) || !onlyKeys(value, ['id', 'name', 'family', 'description', 'dimensions', 'materials', 'components', 'possibleDamage'])) return false;
  if (typeof value.id !== 'string' || !value.id.startsWith(modId + ':') || !text(value.id, 96)) return false;
  if (!text(value.name, 48) || !FAMILY.has(value.family as ObjectFamily) || !text(value.description, 240)) return false;
  if (!record(value.dimensions) || !onlyKeys(value.dimensions, ['width', 'height', 'depth'])) return false;
  for (const key of ['width', 'height', 'depth']) {
    const size = value.dimensions[key];
    if (typeof size !== 'number' || !Number.isFinite(size) || size < 0.01 || size > 5) return false;
  }
  if (!Array.isArray(value.materials) || value.materials.length < 1 || value.materials.length > MATERIAL.size ||
      !value.materials.every((item) => MATERIAL.has(item as ObjectMaterial))) return false;
  if (!Array.isArray(value.components) || value.components.length < 1 || value.components.length > 12) return false;
  const slots = new Set<string>();
  const definitions = new Set<string>();
  for (const slot of value.components) {
    if (!record(slot) || !onlyKeys(slot, ['slot', 'required', 'options']) ||
        !text(slot.slot, 40) || slots.has(slot.slot) || typeof slot.required !== 'boolean' ||
        !Array.isArray(slot.options) || slot.options.length < 1 || slot.options.length > 8) return false;
    slots.add(slot.slot);
    for (const option of slot.options) {
      if (!record(option) || !onlyKeys(option, ['def', 'name', 'material', 'interfaces', 'condition', 'possibleFaults'])) return false;
      if (typeof option.def !== 'string' || !option.def.startsWith(modId + ':') || !text(option.def, 96) || definitions.has(option.def)) return false;
      definitions.add(option.def);
      if (!text(option.name, 64) || !MATERIAL.has(option.material as ObjectMaterial)) return false;
      if (!stringList(option.interfaces, 12, 48)) return false;
      if (!Array.isArray(option.condition) || option.condition.length !== 2 ||
          !option.condition.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1) ||
          option.condition[0] > option.condition[1]) return false;
      if (option.possibleFaults !== undefined && !stringList(option.possibleFaults, 12, 80)) return false;
    }
  }
  return stringList(value.possibleDamage, 16, 80);
}

function compareVersion(a: string, b: string): number {
  const left = a.split('.').map(Number);
  const right = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const difference = (left[i] ?? 0) - (right[i] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

/** Parse and validate an untrusted JSON content pack. Unknown/executable fields are rejected. */
export function parseContentMod(raw: string): ModPackResult {
  let value: unknown;
  try { value = JSON.parse(raw); }
  catch { return { ok: false, error: 'The mod file is not valid JSON.' }; }
  if (!record(value) || !onlyKeys(value, ['manifest', 'content']) || !record(value.manifest) || !record(value.content)) {
    return { ok: false, error: 'A mod pack must contain only manifest and content objects.' };
  }
  const manifest = value.manifest;
  if (!onlyKeys(manifest, ['format', 'id', 'name', 'author', 'version', 'gameVersion', 'description', 'dependencies', 'conflicts'])) {
    return { ok: false, error: 'The mod manifest contains unsupported fields.' };
  }
  if (manifest.format !== MOD_FORMAT_VERSION || typeof manifest.id !== 'string' || !MOD_ID.test(manifest.id)) {
    return { ok: false, error: 'Unsupported mod format or invalid mod ID.' };
  }
  if (!text(manifest.name, 48) || !text(manifest.author, 48) ||
      typeof manifest.version !== 'string' || !VERSION.test(manifest.version) ||
      manifest.gameVersion !== '0.3.x' ||
      !text(manifest.description, 240, 0)) {
    return { ok: false, error: 'The mod metadata is invalid or targets an incompatible game version.' };
  }
  if (!Array.isArray(manifest.dependencies) || manifest.dependencies.length > 24 ||
      !manifest.dependencies.every((item) => record(item) &&
        onlyKeys(item, ['id', 'minVersion']) && typeof item.id === 'string' && MOD_ID.test(item.id) &&
        (item.minVersion === undefined || (typeof item.minVersion === 'string' && VERSION.test(item.minVersion))))) {
    return { ok: false, error: 'The mod dependency list is invalid.' };
  }
  const conflicts = manifest.conflicts as string[];
  if (!stringList(conflicts, 24, 64) || !conflicts.every((id) => MOD_ID.test(id))) {
    return { ok: false, error: 'The mod conflict list is invalid.' };
  }
  const modId = manifest.id as string;
  if (!onlyKeys(value.content, ['worldObjects']) || !Array.isArray(value.content.worldObjects) ||
      value.content.worldObjects.length > 40 ||
      !value.content.worldObjects.every((item) => validateArchetype(item, modId))) {
    return { ok: false, error: 'The mod content is invalid. Only namespaced world-object archetypes are currently supported.' };
  }
  const worldObjects = value.content.worldObjects as WorldObjectArchetype[];
  const dependencies = manifest.dependencies as ModDependency[];
  const ids = worldObjects.map((item) => item.id);
  if (new Set(ids).size !== ids.length) return { ok: false, error: 'The mod contains duplicate world-object IDs.' };
  return {
    ok: true,
    pack: {
      manifest: {
        format: MOD_FORMAT_VERSION,
        id: manifest.id,
        name: manifest.name,
        author: manifest.author,
        version: manifest.version,
        gameVersion: manifest.gameVersion,
        description: manifest.description,
        dependencies: dependencies.map((item) => ({ ...item })),
        conflicts: [...conflicts],
      },
      content: { worldObjects },
    },
  };
}

export type ModLoadOrderResult =
  | { ok: true; packs: ContentModPack[] }
  | { ok: false; error: string };

/** Resolve dependencies and conflicts, returning deterministic dependency-first load order. */
export function resolveModLoadOrder(installed: ContentModPack[], enabledIds: string[]): ModLoadOrderResult {
  const byId = new Map<string, ContentModPack>();
  for (const pack of installed) {
    if (byId.has(pack.manifest.id)) return { ok: false, error: 'Duplicate installed mod ID: ' + pack.manifest.id };
    byId.set(pack.manifest.id, pack);
  }
  const enabled = new Set(enabledIds);
  if (enabled.size !== enabledIds.length) return { ok: false, error: 'The enabled mod list contains duplicate IDs.' };
  for (const id of enabled) if (!byId.has(id)) return { ok: false, error: 'Missing enabled mod: ' + id };
  for (const id of enabled) {
    const pack = byId.get(id)!;
    for (const dependency of pack.manifest.dependencies) {
      const target = byId.get(dependency.id);
      if (!enabled.has(dependency.id) || !target) return { ok: false, error: pack.manifest.name + ' requires enabled mod ' + dependency.id + '.' };
      if (dependency.minVersion && compareVersion(target.manifest.version, dependency.minVersion) < 0) {
        return { ok: false, error: pack.manifest.name + ' requires ' + dependency.id + ' version ' + dependency.minVersion + ' or newer.' };
      }
    }
    for (const conflict of pack.manifest.conflicts) {
      if (enabled.has(conflict)) return { ok: false, error: pack.manifest.name + ' conflicts with ' + conflict + '.' };
    }
  }
  const ordered: ContentModPack[] = [];
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const visit = (id: string): string | undefined => {
    if (visiting.has(id)) return 'Mod dependency cycle includes ' + id + '.';
    if (visited.has(id)) return undefined;
    visiting.add(id);
    const pack = byId.get(id)!;
    for (const dependency of pack.manifest.dependencies) {
      const error = visit(dependency.id);
      if (error) return error;
    }
    visiting.delete(id);
    visited.add(id);
    ordered.push(pack);
    return undefined;
  };
  for (const id of [...enabled].sort()) {
    const error = visit(id);
    if (error) return { ok: false, error };
  }
  return { ok: true, packs: ordered };
}
