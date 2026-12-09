import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const { WORLD_SEED_LIBRARY_KEY, parseWorldSeedConfig, readWorldSeedLibrary, saveWorldSeedConfig, deleteWorldSeedConfig, writeWorldSeedLibrary } = await server.ssrLoadModule('/src/sim/worldSeeds.ts');
  const storage = { values: new Map(), getItem(key) { return this.values.get(key) ?? null; }, setItem(key, value) { this.values.set(key, value); } };
  const valid = { version: 1, id: 'seed-test-1', name: 'Graft test', seed: 41021, mapId: 'graft', startLocationId: 'graft-yard', createdAt: '2026-12-08T12:00:00.000Z' };
  assert.deepEqual(parseWorldSeedConfig(JSON.stringify(valid)), valid, 'valid seed JSON parses');
  assert.ok(parseWorldSeedConfig(JSON.stringify({ ...valid, startLocationId: 'prefer-people' })), 'preference-based starts can be saved and imported');
  assert.equal(parseWorldSeedConfig('{broken'), undefined, 'invalid JSON is rejected');
  assert.equal(parseWorldSeedConfig(JSON.stringify({ ...valid, seed: 0 })), undefined, 'zero seed is rejected');
  assert.equal(parseWorldSeedConfig(JSON.stringify({ ...valid, mapId: 'unknown' })), undefined, 'unknown map is rejected');
  assert.equal(parseWorldSeedConfig(JSON.stringify({ ...valid, startLocationId: 'not-a-site' })), undefined, 'unknown start site is rejected');
  assert.equal(parseWorldSeedConfig(JSON.stringify({ ...valid, version: 2 })), undefined, 'unsupported configuration versions are rejected');
  assert.deepEqual(readWorldSeedLibrary(storage), [], 'empty library starts empty');
  assert.deepEqual(saveWorldSeedConfig(storage, valid), { ok: true }, 'valid configuration saves');
  assert.deepEqual(readWorldSeedLibrary(storage), [valid], 'saved configuration can be read');
  const second = { ...valid, id: 'seed-test-2', name: 'Moor test', mapId: 'moorland-depot', startLocationId: 'moor-wreck-yard', seed: 90210 };
  assert.deepEqual(saveWorldSeedConfig(storage, second), { ok: true }, 'second map configuration saves');
  assert.equal(readWorldSeedLibrary(storage).length, 2, 'library stores multiple configurations');
  assert.deepEqual(deleteWorldSeedConfig(storage, valid.id), { ok: true }, 'configuration deletes cleanly');
  assert.deepEqual(readWorldSeedLibrary(storage), [second], 'delete preserves other configurations');
  assert.deepEqual(writeWorldSeedLibrary(storage, [second, second]), { ok: false, error: 'The seed library contains an invalid or duplicate configuration.' }, 'duplicate IDs are rejected');
  storage.values.set(WORLD_SEED_LIBRARY_KEY, 'not-json');
  assert.deepEqual(readWorldSeedLibrary(storage), [], 'corrupt library storage recovers as empty');
  console.log('World seed checks passed: JSON validation, map/start validation, library CRUD, duplicate rejection and corrupt-storage recovery.');
} finally { await server.close(); }
