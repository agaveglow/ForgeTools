import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  logLevel: 'error',
  server: { middlewareMode: true },
  appType: 'custom',
});

try {
  const { newCircuitBoard, connectCircuitComponents, testCircuit } =
    await server.ssrLoadModule('/src/sim/data/electronics.ts');
  const { advanceGenerator } = await server.ssrLoadModule('/src/sim/data/generator.ts');
  const { parseSave, SAVE_VERSION } = await server.ssrLoadModule('/src/sim/save.ts');

  function buildBoard({ closed = true, resistance = 470, reversedLed = false } = {}) {
    const board = newCircuitBoard();
    board.components = [
      { id: 'battery', kind: 'battery', condition: 1, charge: 1 },
      { id: 'switch', kind: 'switch', condition: 1, closed },
      { id: 'fuse', kind: 'fuse', condition: 1 },
      { id: 'resistor', kind: 'resistor', condition: 1, resistanceOhms: resistance },
      { id: 'led', kind: 'led', condition: 1 },
    ];
    const connect = (from, to) => {
      board.sourceIndex = board.components.findIndex((part) => part.id === from);
      board.targetIndex = board.components.findIndex((part) => part.id === to);
      assert.equal(connectCircuitComponents(board), true, `could not connect ${from} to ${to}`);
    };
    connect('battery', 'switch');
    connect('switch', 'fuse');
    connect('fuse', 'resistor');
    if (reversedLed) {
      connect('led', 'battery');
      connect('resistor', 'led');
    } else {
      connect('resistor', 'led');
      connect('led', 'battery');
    }
    return board;
  }

  const live = testCircuit(buildBoard(), 8);
  assert.equal(live.status, 'powered');
  assert.match(live.message, /21\.3 mA/);

  const openSwitch = testCircuit(buildBoard({ closed: false }), 8);
  assert.equal(openSwitch.status, 'open');
  assert.match(openSwitch.message, /Switch is open/);

  const reversed = testCircuit(buildBoard({ reversedLed: true }), 8);
  assert.equal(reversed.status, 'reversed');

  const overloadBoard = buildBoard({ resistance: 47 });
  const overload = testCircuit(overloadBoard, 8);
  assert.equal(overload.status, 'open');
  assert.equal(overloadBoard.components.find((part) => part.kind === 'fuse').condition, 0);
  assert.match(overload.message, /fuse has blown/);

  const missingWireBoard = buildBoard();
  missingWireBoard.connections.pop();
  assert.equal(testCircuit(missingWireBoard, 8).status, 'open');

  const incomplete = testCircuit(newCircuitBoard(), 8);
  assert.equal(incomplete.status, 'incomplete');

  const disconnectBoard = buildBoard();
  disconnectBoard.sourceIndex = 0;
  disconnectBoard.targetIndex = 1;
  assert.equal(connectCircuitComponents(disconnectBoard), true);
  assert.equal(disconnectBoard.connections.length, 4);
  assert.equal(testCircuit(disconnectBoard, 8).status, 'open');

  const generator = { running: true, fuelHours: 2 };
  const battery = { id: 'battery', kind: 'battery', condition: 1, charge: 0 };
  advanceGenerator(generator, battery, 1, false);
  assert.equal(battery.charge, 0.5);
  assert.equal(generator.fuelHours, 1);
  assert.equal(generator.running, true);
  advanceGenerator(generator, battery, 1, false);
  assert.equal(battery.charge, 1);
  assert.equal(generator.fuelHours, 0);
  assert.equal(generator.running, false);

  const runningGenerator = { running: true, fuelHours: 2 };
  const liveBattery = { id: 'battery-live', kind: 'battery', condition: 1, charge: 0.5 };
  advanceGenerator(runningGenerator, liveBattery, 1, true);
  assert.equal(liveBattery.charge, 0.85);
  assert.equal(runningGenerator.fuelHours, 1);

  const idleGenerator = { running: false, fuelHours: 2 };
  const drainingBattery = { id: 'battery-draining', kind: 'battery', condition: 1, charge: 0.5 };
  advanceGenerator(idleGenerator, drainingBattery, 1, true);
  assert.equal(drainingBattery.charge, 0.35);
  assert.equal(idleGenerator.fuelHours, 2);

  const baseWorld = {
    seed: 1,
    name: 'Test yard',
    bounds: { minX: -10, maxX: 10, minZ: -10, maxZ: 10 },
    ground: [],
    blocks: [],
    places: [],
    plots: [],
    stations: [],
    vehicles: [],
    npcs: [],
    salvage: [],
    spawn: { x: 0, z: 0, rot: 0 },
  };
  const legacyInventory = { scrap: 0, timber: 0, components: 0, parts: [] };
  for (const version of [3, 4, 5]) {
    const inventory = { ...legacyInventory, ...(version >= 4 ? { modules: [] } : {}) };
    const state = {
      world: baseWorld,
      player: { x: 0, z: 0, inventory },
      clock: 8,
      ...(version >= 5 ? { circuit: newCircuitBoard() } : {}),
    };
    const migrated = parseSave(JSON.stringify({ version, savedAt: '2026-12-08T00:00:00.000Z', state }));
    assert.equal(migrated.version, SAVE_VERSION);
    assert.equal(migrated.state.player.inventory.fuel, 0);
    assert.deepEqual(migrated.state.circuit.components, []);
    assert.equal(migrated.state.generator.running, false);
    assert.equal(migrated.state.generator.fuelHours, 0);
  }

  const currentState = {
    world: baseWorld,
    player: { x: 0, z: 0, inventory: { ...legacyInventory, fuel: 2, modules: [] } },
    clock: 8,
    circuit: newCircuitBoard(),
    generator: { running: true, fuelHours: 1.5 },
  };
  const currentSave = parseSave(JSON.stringify({ version: 6, savedAt: '2026-12-08T00:00:00.000Z', state: currentState }));
  assert.equal(currentSave.state.player.inventory.fuel, 2);
  assert.equal(currentSave.state.generator.fuelHours, 1.5);


  const versionSeven = parseSave(JSON.stringify({ version: 7, savedAt: '2026-12-08T00:00:00.000Z', state: currentState }));
  assert.ok(versionSeven);
  assert.deepEqual(versionSeven.state.deviceAssemblies, [], 'v7 saves migrate with an empty device assembly list');

  const assemblyState = structuredClone(currentState);
  assemblyState.deviceAssemblies = [{
    id: 'assembly-save-test',
    name: 'Saved prototype',
    components: [{
      id: 'saved-part-001', slot: 'receiver', def: 'receiver-board', name: 'Receiver board',
      material: 'circuit-board', interfaces: ['power.dc'], condition: 0.8, faults: [], recovered: true,
    }],
    connections: [],
    tests: [],
  }];
  assemblyState.deviceAssemblies.push({ id: 'assembly-second', name: 'Second draft', components: [], connections: [], tests: [] });
  const versionEight = parseSave(JSON.stringify({ version: 8, savedAt: '2026-12-08T00:00:00.000Z', state: assemblyState }));
  assert.ok(versionEight);
  assert.equal(versionEight.state.deviceAssemblies[0].components[0].id, 'saved-part-001');
  assert.equal(versionEight.state.deviceAssemblies.length, 2, 'multiple assembly projects should persist');
  const invalidAssembly = structuredClone(assemblyState);
  invalidAssembly.deviceAssemblies[0].components[0].condition = 1.5;
  assert.equal(parseSave(JSON.stringify({ version: 8, savedAt: '2026-12-08T00:00:00.000Z', state: invalidAssembly })), undefined);
  const duplicateOwnership = structuredClone(assemblyState);
  duplicateOwnership.player.inventory.recoveredComponents = [structuredClone(duplicateOwnership.deviceAssemblies[0].components[0])];
  assert.equal(parseSave(JSON.stringify({ version: 8, savedAt: '2026-12-08T00:00:00.000Z', state: duplicateOwnership })), undefined,
    'a component cannot be both loose inventory and installed in an assembly');

  const invalidGenerator = structuredClone(currentState);
  invalidGenerator.generator = { running: true, fuelHours: 0 };
  assert.equal(parseSave(JSON.stringify({ version: 6, savedAt: '2026-12-08T00:00:00.000Z', state: invalidGenerator })), undefined);

  console.log('Regression checks passed: circuit continuity/faults, reversible wiring, generator fuel/charging/drain, and v3–v7 migration, v8 assembly persistence and validation.');


} finally {
  await server.close();
}
