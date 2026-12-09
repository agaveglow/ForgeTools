import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const { instantiateWorldObject } = await server.ssrLoadModule('/src/sim/data/worldObjects.ts');
  const { createRng } = await server.ssrLoadModule('/src/sim/rng.ts');
  const { createDeviceAssembly, addAssemblyComponent, connectAssemblyComponents } = await server.ssrLoadModule('/src/sim/deviceAssembly.ts');
  const { validateRegionalMachineAssembly } = await server.ssrLoadModule('/src/sim/regionalReconstruction.ts');
  const { previewRegionalMachineOperation, executeRegionalMachineOperation } = await server.ssrLoadModule('/src/sim/regionalMachineOperation.ts');
  const { buildGarageStreet } = await server.ssrLoadModule('/src/sim/world/garageStreet.ts');

  const computer = instantiateWorldObject('desktopComputer', 'machine-computer', createRng(1101));
  const radio = instantiateWorldObject('portableRadio', 'machine-radio', createRng(2202));
  const part = (object, slot) => {
    const found = object.components.find((item) => item.slot === slot);
    assert.ok(found, `Expected source object component slot: ${slot}`);
    return { ...found, recovered: true, condition: 0.9, faults: [] };
  };
  const parts = [
    part(computer, 'motherboard'),
    part(computer, 'processor'),
    part(radio, 'receiver-board'),
    part(radio, 'battery-contacts'),
    part(radio, 'aerial'),
  ];
  let assembly = createDeviceAssembly('regional-controller-test', 'Regional reconstruction controller');
  for (const component of parts) {
    const added = addAssemblyComponent(assembly, component);
    assert.deepEqual(added.issues, []);
    assembly = added.assembly;
  }
  const link = (aId, aInterface, bId, bInterface) => {
    const connected = connectAssemblyComponents(assembly,
      { componentId: aId, interfaceId: aInterface },
      { componentId: bId, interfaceId: bInterface });
    assert.deepEqual(connected.issues, []);
    assembly = connected.assembly;
  };
  link(parts[0].id, 'compute.socket', parts[1].id, 'compute.socket');
  link(parts[0].id, 'power.dc', parts[3].id, 'power.input');
  link(parts[2].id, 'power.dc', parts[3].id, 'power.input');
  link(parts[2].id, 'signal.receive', parts[4].id, 'rf.receive');

  const report = validateRegionalMachineAssembly(assembly);
  assert.equal(report.readyForPrototype, true, report.issues.join(' '));
  assert.deepEqual(report.issues, []);
  assert.ok(report.availableInterfaces.includes('compute.socket'));
  assert.ok(report.availableInterfaces.includes('power.dc'));
  assert.ok(report.availableInterfaces.includes('signal.receive'));

  const damaged = {
    ...assembly,
    components: assembly.components.map((item) => item.id === parts[0].id ? { ...item, faults: ['burnt VRM'] } : item),
  };
  const damagedReport = validateRegionalMachineAssembly(damaged);
  assert.equal(damagedReport.readyForPrototype, false);
  assert.ok(damagedReport.issues.some((issue) => issue.includes('Component condition and fault inspection')));

  const disconnected = { ...assembly, connections: assembly.connections.slice(1) };
  assert.equal(validateRegionalMachineAssembly(disconnected).readyForPrototype, false);
  const state = {
    world: buildGarageStreet(551),
    player: { x: 0, z: 0, rot: 0, speed: 0, inventory: { scrap: 100, timber: 0, components: 100, fuel: 0, parts: [], modules: [], recoveredComponents: [] } },
    clock: 8,
    circuit: { components: [], connections: [], sourceIndex: 0, targetIndex: 0 },
    generator: { running: true, fuelHours: 2 },
    surveys: [],
    deviceAssemblies: [structuredClone(assembly)],
  };
  const operation = { id: 'machine-test', centre: { x: 0, z: 0 }, radius: 12, profile: 'moorland', seed: 88 };
  const preview = previewRegionalMachineOperation(state, assembly.id, operation);
  assert.equal(preview.feasible, true, preview.diagnostics.join(' '));
  assert.ok(preview.cellsToGenerate > 0);
  assert.equal(state.player.inventory.scrap, 100, 'preview must not consume resources');
  assert.equal(state.generator.fuelHours, 2, 'preview must not consume generator fuel');
  const completed = executeRegionalMachineOperation(state, assembly.id, operation);
  assert.equal(completed.ok, true, completed.message);
  assert.equal(state.player.inventory.scrap, 100 - preview.cost.scrap);
  assert.equal(state.player.inventory.components, 100 - preview.cost.components);
  assert.equal(state.generator.fuelHours, 2 - preview.cost.generatorFuelHours);
  assert.ok(state.world.ground.some((item) => item.id.startsWith('regional-ground:machine-test:')));

  const poorState = {
    ...state,
    world: buildGarageStreet(551),
    player: { ...state.player, inventory: { ...state.player.inventory, scrap: 0, components: 0 } },
    generator: { running: true, fuelHours: 2 },
  };
  const beforeWorld = poorState.world;
  const beforeFuel = poorState.generator.fuelHours;
  const rejected = executeRegionalMachineOperation(poorState, assembly.id, operation);
  assert.equal(rejected.ok, false);
  assert.equal(poorState.world, beforeWorld, 'failed operations must not mutate world geometry');
  assert.equal(poorState.generator.fuelHours, beforeFuel, 'failed operations must not consume fuel');
  assert.equal(poorState.player.inventory.scrap, 0, 'failed operations must not consume materials');

  const stoppedState = { ...state, world: buildGarageStreet(551), generator: { running: false, fuelHours: 2 } };
  assert.equal(previewRegionalMachineOperation(stoppedState, assembly.id, operation).feasible, false,
    'the field machine must not operate with the generator stopped');
  console.log('Regional machine checks passed: recovered PC/radio interfaces, connected topology, component inspection and fault rejection.');
} finally {
  await server.close();
}
