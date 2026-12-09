import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const { parseContentMod, resolveModLoadOrder } = await server.ssrLoadModule('/src/sim/mods.ts');
  const { buildGarageStreet } = await server.ssrLoadModule('/src/sim/world/garageStreet.ts');
  const archetype = (id = 'radio-pack:field-radio') => ({
    id,
    name: 'Field radio',
    family: 'gadget',
    description: 'A portable receiver assembled from recovered components.',
    dimensions: { width: 0.24, height: 0.16, depth: 0.09 },
    materials: ['plastic', 'circuit-board'],
    components: [{
      slot: 'receiver',
      required: true,
      options: [{
        def: 'radio-pack:receiver-board',
        name: 'Receiver board',
        material: 'circuit-board',
        interfaces: ['power.dc', 'signal.receive'],
        condition: [0.2, 1],
        possibleFaults: ['corroded contacts'],
      }],
    }],
    possibleDamage: ['cracked casing'],
  });
  const pack = (id, dependencies = [], conflicts = [], version = '1.0.0') => ({
    manifest: {
      format: 1, id, name: id, author: 'Test', version,
      gameVersion: '0.3.x', description: 'Test content pack',
      dependencies, conflicts,
    },
    content: { worldObjects: id === 'radio-pack' ? [archetype()] : [] },
  });
  const parsed = parseContentMod(JSON.stringify(pack('radio-pack')));
  assert.equal(parsed.ok, true, 'valid data-only world-object pack should load: ' + (parsed.ok ? 'ok' : parsed.error));
  assert.equal(parsed.pack.manifest.id, 'radio-pack');
  assert.equal(parsed.pack.content.worldObjects[0].id, 'radio-pack:field-radio');
  const modWorld = buildGarageStreet(77123, parsed.pack.content.worldObjects);
  const modObject = modWorld.objects.find((item) => item.archetypeId === 'radio-pack:field-radio');
  assert.ok(modObject, 'enabled mod archetypes should spawn as recoverable world objects');
  assert.equal(modObject.components[0].def, 'radio-pack:receiver-board');
  const repeatedModWorld = buildGarageStreet(77123, parsed.pack.content.worldObjects);
  const repeatedModObject = repeatedModWorld.objects.find((item) => item.archetypeId === 'radio-pack:field-radio');
  assert.equal(repeatedModObject.condition, modObject.condition, 'mod object condition must be deterministic for a world seed');
  const manyArchetypes = Array.from({ length: 13 }, (_, index) => ({
    ...archetype(`radio-pack:field-radio-${index}`),
    components: [{
      slot: 'receiver',
      required: true,
      options: [{
        def: `radio-pack:receiver-board-${index}`,
        name: 'Receiver board',
        material: 'circuit-board',
        interfaces: ['power.dc', 'signal.receive'],
        condition: [0.2, 1],
      }],
    }],
  }));
  const boundedWorld = buildGarageStreet(77123, manyArchetypes);
  assert.equal(boundedWorld.objects.filter((item) => item.archetypeId.startsWith('radio-pack:field-radio-')).length, 12,
    'world generation caps mod object spawns to protect scene size');

  assert.equal(parseContentMod('{not-json').ok, false, 'malformed JSON should be rejected');
  assert.equal(parseContentMod(JSON.stringify({ ...pack('radio-pack'), script: 'alert(1)' })).ok, false, 'unknown executable fields must be rejected');
  assert.equal(parseContentMod(JSON.stringify({ ...pack('Bad ID'), manifest: { ...pack('radio-pack').manifest, id: 'Bad ID' } })).ok, false);
  assert.equal(parseContentMod(JSON.stringify({ ...pack('radio-pack'), content: { worldObjects: [archetype('base:radio')] } })).ok, false, 'content IDs must be namespaced to their pack');
  const unsafe = pack('radio-pack');
  unsafe.content.worldObjects[0].dimensions.width = 999;
  assert.equal(parseContentMod(JSON.stringify(unsafe)).ok, false, 'out-of-range dimensions must be rejected');
  const duplicate = pack('radio-pack');
  duplicate.content.worldObjects.push(archetype());
  assert.equal(parseContentMod(JSON.stringify(duplicate)).ok, false, 'duplicate content IDs must be rejected');

  const core = parseContentMod(JSON.stringify(pack('core-pack'))).pack;
  const addon = parseContentMod(JSON.stringify(pack('addon-pack', [{ id: 'core-pack', minVersion: '1.2.0' }]))).pack;
  const optional = parseContentMod(JSON.stringify(pack('optional-pack'))).pack;
  assert.equal(resolveModLoadOrder([core, addon], ['addon-pack']).ok, false, 'required mods must also be enabled');
  assert.equal(resolveModLoadOrder([core, addon], ['core-pack', 'addon-pack']).ok, false, 'minimum dependency versions must be enforced');
  const newerCore = parseContentMod(JSON.stringify(pack('core-pack', [], [], '1.2.0'))).pack;
  const order = resolveModLoadOrder([addon, newerCore, optional], ['addon-pack', 'core-pack', 'optional-pack']);
  assert.equal(order.ok, true);
  assert.deepEqual(order.packs.map((item) => item.manifest.id), ['core-pack', 'addon-pack', 'optional-pack'], 'dependencies load before dependants in deterministic order');
  assert.equal(resolveModLoadOrder([newerCore, parseContentMod(JSON.stringify(pack('conflict-pack', [], ['core-pack']))).pack], ['core-pack', 'conflict-pack']).ok, false);
  const cycleA = parseContentMod(JSON.stringify(pack('cycle-a', [{ id: 'cycle-b' }]))).pack;
  const cycleB = parseContentMod(JSON.stringify(pack('cycle-b', [{ id: 'cycle-a' }]))).pack;
  const cycle = resolveModLoadOrder([cycleA, cycleB], ['cycle-a', 'cycle-b']);
  assert.equal(cycle.ok, false);
  assert.match(cycle.error, /cycle/i);
  assert.equal(resolveModLoadOrder([newerCore, newerCore], ['core-pack']).ok, false, 'duplicate installed IDs must be rejected');

  console.log('Mod checks passed: strict JSON schema, namespaced content, generated salvage objects, deterministic conditions, safe field rejection, dependency/version/conflict validation and load order.');
} finally {
  await server.close();
}
