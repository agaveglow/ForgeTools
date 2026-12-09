import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  logLevel: 'error',
  server: { middlewareMode: true },
  appType: 'custom',
});

try {
  const [{ WORLD_OBJECTS, instantiateWorldObject }, { createRng }, { generateWorld }] = await Promise.all([
    server.ssrLoadModule('/src/sim/data/worldObjects.ts'),
    server.ssrLoadModule('/src/sim/rng.ts'),
    server.ssrLoadModule('/src/sim/world/generate.ts'),
  ]);

  assert.ok(Object.keys(WORLD_OBJECTS).length >= 5, 'object catalogue should cover several families');
  assert.equal(WORLD_OBJECTS.portableRadio.family, 'gadget');
  assert.equal(WORLD_OBJECTS.cordlessDrill.family, 'tool');
  assert.equal(WORLD_OBJECTS.desktopComputer.family, 'computer');
  assert.equal(WORLD_OBJECTS.securityCamera.family, 'security');
  assert.equal(WORLD_OBJECTS.networkSwitch.family, 'security');
  assert.equal(WORLD_OBJECTS.fieldSidearm.family, 'weapon');

  const worldA = generateWorld(4455);
  const worldARepeat = generateWorld(4455);
  const worldB = generateWorld(4456);
  assert.deepEqual(worldA.blocks, worldARepeat.blocks, 'same seed should reproduce the same authored district dressing');
  assert.notDeepEqual(worldA.blocks, worldB.blocks, 'different seeds should vary the district dressing');

  const a = instantiateWorldObject('portableRadio', 'radio-a', createRng(12345));
  const b = instantiateWorldObject('portableRadio', 'radio-a', createRng(12345));
  assert.deepEqual(a, b, 'same seed and instance ID must produce the same object');
  assert.ok(a.components.length >= 5, 'radio should contain its required physical components');
  assert.ok(a.components.every((part) => part.id.startsWith('radio-a:component:')));
  assert.ok(a.components.every((part) => part.condition >= 0 && part.condition <= 1));
  assert.ok(a.components.every((part) => Array.isArray(part.interfaces) && Array.isArray(part.faults)));
  assert.equal(a.components.some((part) => part.recovered), false);

  const drill = instantiateWorldObject('cordlessDrill', 'drill-b', createRng(6789));
  assert.ok(drill.components.some((part) => part.slot === 'motor'));
  assert.ok(drill.components.some((part) => part.slot === 'gearbox'));

  const computer = instantiateWorldObject('desktopComputer', 'computer-c', createRng(9876));
  assert.ok(computer.components.some((part) => part.slot === 'motherboard'));
  assert.ok(computer.components.some((part) => part.slot === 'power-supply'));

  assert.throws(() => instantiateWorldObject('not-an-object', 'bad', createRng(1)), /Unknown world object archetype/);
  const { Sim } = await server.ssrLoadModule('/src/sim/sim.ts');
  const { createSave, parseSave } = await server.ssrLoadModule('/src/sim/save.ts');
  const sim = await Sim.create(77);
  assert.equal(sim.state.world.objects.length, 6, 'starter yard should contain several salvageable object families');
  assert.deepEqual(sim.state.world.objects.map((item) => item.archetypeId), ['portableRadio', 'cordlessDrill', 'desktopComputer', 'securityCamera', 'networkRecorder', 'networkSwitch']);
  const otherSeed = await Sim.create(78);
  assert.notDeepEqual(sim.state.world.objects, otherSeed.state.world.objects, 'different world seeds should produce different object condition and component variants');
  const radio = sim.state.world.objects.find((item) => item.id === 'yard-radio-001');
  assert.ok(radio, 'the starter world should contain the placed radio');
  sim.state.player.x = radio.x;
  sim.state.player.z = radio.z + 0.5;
  sim.send({ type: 'interact' });
  sim.step();
  assert.equal(radio.opened, true, 'interact should open the nearby radio');
  const inspectionHint = sim.hints().find((hint) => hint.control === 'inspect');
  assert.ok(inspectionHint?.text.includes(radio.components[0].material), 'inspection prompt should reveal component material');
  assert.ok(inspectionHint?.text.includes('interfaces:'), 'inspection prompt should reveal functional interfaces');
  sim.send({ type: 'inspect' });
  sim.step();
  assert.equal(sim.state.player.inventory.recoveredComponents.length, 1, 'inspect should recover exactly one component');
  assert.equal(radio.components.filter((part) => part.recovered).length, 1);
  const saved = parseSave(JSON.stringify(createSave(sim.state, '2026-12-08T00:00:00.000Z')));
  assert.ok(saved, 'opened object and recovered components should survive save validation');
  assert.equal(saved.state.world.objects[0].opened, true);
  assert.equal(saved.state.player.inventory.recoveredComponents.length, 1);

  console.log('World object checks passed: archetype families, seeded determinism, component identity, condition, faults, in-world opening, one-at-a-time recovery and save round-trip.');
} finally {
  await server.close();
}
