import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const { installModPack, readModLibrary, setModEnabled, setEnabledModSet, removeModPack, getEnabledModLoadOrder } = await server.ssrLoadModule('/src/sim/modLibrary.ts');
  const values = new Map();
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const makePack = (id, dependencies = []) => JSON.stringify({
    manifest: { format: 1, id, name: id, author: 'Test', version: '1.0.0', gameVersion: '0.3.x', description: '', dependencies, conflicts: [] },
    content: { worldObjects: [] },
  });

  assert.equal(installModPack(storage, '{broken').ok, false, 'invalid packs must not install');
  assert.equal(installModPack(storage, makePack('base-pack')).ok, true);
  assert.equal(installModPack(storage, makePack('addon-pack', [{ id: 'base-pack' }])).ok, true);
  assert.equal(installModPack(storage, makePack('base-pack')).ok, false, 'duplicate IDs require explicit replacement');
  assert.equal(setModEnabled(storage, 'addon-pack', true).ok, false, 'dependencies must be enabled first');
  assert.equal(setModEnabled(storage, 'base-pack', true).ok, true);
  assert.equal(setModEnabled(storage, 'addon-pack', true).ok, true);
  assert.equal(setEnabledModSet(storage, ['addon-pack']).ok, false, 'save mod set cannot omit a required dependency');
  const restoredSet = setEnabledModSet(storage, ['addon-pack', 'base-pack']);
  assert.equal(restoredSet.ok, true);
  assert.deepEqual(restoredSet.enabledIds, ['base-pack', 'addon-pack'], 'save mod sets restore in dependency-first order');
  const loaded = getEnabledModLoadOrder(storage);
  assert.equal(loaded.ok, true);
  assert.deepEqual(loaded.packs.map((pack) => pack.manifest.id), ['base-pack', 'addon-pack']);
  assert.equal(setModEnabled(storage, 'base-pack', false).ok, false, 'cannot disable a required dependency');
  assert.equal(removeModPack(storage, 'base-pack').ok, false, 'cannot uninstall a dependency of an enabled pack');
  assert.equal(setModEnabled(storage, 'addon-pack', false).ok, true);
  assert.equal(removeModPack(storage, 'addon-pack').ok, true);
  assert.equal(removeModPack(storage, 'base-pack').ok, true);
  assert.equal(readModLibrary(storage).entries.length, 0);
  console.log('Mod library checks passed: validated installation, duplicate protection, dependency-safe enable/disable, save mod-set restoration, load order and uninstall.');
} finally {
  await server.close();
}
