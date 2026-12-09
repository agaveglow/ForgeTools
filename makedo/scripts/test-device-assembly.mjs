import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const {
    createDeviceAssembly, addAssemblyComponent, connectAssemblyComponents,
    removeAssemblyComponent, installRecoveredComponent, returnAssemblyComponent, compatibleInterfacePairs,
    validateDeviceAssembly, toBuildInstance,
  } = await server.ssrLoadModule('/src/sim/deviceAssembly.ts');

  const recovered = (id, interfaces, overrides = {}) => ({
    id, slot: id, def: id, name: id, material: 'circuit-board',
    interfaces, condition: 0.8, faults: [], recovered: true, ...overrides,
  });
  const board = recovered('receiver-board', ['power.dc', 'signal.receive']);
  const speaker = recovered('speaker', ['audio.input']);
  const aerial = recovered('aerial', ['rf.receive']);

  let assembly = createDeviceAssembly('bench-build-001', 'Radio experiment');
  let result = addAssemblyComponent(assembly, board);
  assert.deepEqual(result.issues, []);
  assembly = result.assembly;
  assembly = addAssemblyComponent(assembly, speaker).assembly;
  assembly = addAssemblyComponent(assembly, aerial).assembly;
  assert.equal(validateDeviceAssembly(assembly).some((issue) => issue.includes('disconnected')), true);

  result = addAssemblyComponent(assembly, board);
  assert.match(result.issues.join(' '), /already in this assembly/);
  result = addAssemblyComponent(assembly, recovered('installed', ['power.dc'], { recovered: false }));
  assert.match(result.issues.join(' '), /still installed/);

  result = connectAssemblyComponents(assembly,
    { componentId: board.id, interfaceId: 'power.dc' },
    { componentId: speaker.id, interfaceId: 'audio.output' });
  assert.match(result.issues.join(' '), /Interface mismatch/);
  assert.equal(assembly.connections.length, 0, 'failed connections must not mutate the original assembly');

  result = connectAssemblyComponents(assembly,
    { componentId: board.id, interfaceId: 'signal.receive' },
    { componentId: aerial.id, interfaceId: 'rf.receive' });
  assert.deepEqual(result.issues, [], 'RF receive output should connect to the receiver signal input');
  assembly = result.assembly;
  assert.equal(assembly.connections[0].a.interfaceId, 'signal.receive');
  assert.equal(assembly.connections[0].b.interfaceId, 'rf.receive');

  const input = recovered('input-control', ['input.analog']);
  assembly = addAssemblyComponent(assembly, input).assembly;
  result = connectAssemblyComponents(assembly,
    { componentId: board.id, interfaceId: 'power.dc' },
    { componentId: input.id, interfaceId: 'input.analog' });
  assert.equal(result.issues.length, 1);
  assert.match(result.issues[0], /Interface mismatch/);

  const powerModule = recovered('power-module', ['power.dc']);
  assembly = addAssemblyComponent(assembly, powerModule).assembly;
  result = connectAssemblyComponents(assembly,
    { componentId: board.id, interfaceId: 'power.dc' },
    { componentId: powerModule.id, interfaceId: 'power.dc' });
  assert.deepEqual(result.issues, []);
  assembly = result.assembly;
  assert.equal(assembly.connections.length, 2);
  assert.equal(validateDeviceAssembly(assembly).some((issue) => issue.includes('disconnected')), true);

  assembly = removeAssemblyComponent(assembly, 'speaker');
  assert.equal(assembly.components.some((component) => component.id === 'speaker'), false);
  assert.equal(assembly.connections.some((connection) => connection.a.componentId === 'speaker' || connection.b.componentId === 'speaker'), false);



  const radioAssembly = createDeviceAssembly('radio-build', 'Portable radio reconstruction');
  const radioParts = [
    recovered('radio-board', ['power.dc', 'signal.receive', 'audio.output', 'input.analog', 'mounting.surface']),
    recovered('radio-speaker', ['audio.input']),
    recovered('radio-aerial', ['rf.receive']),
    recovered('radio-controls', ['input.analog']),
    recovered('radio-battery-contacts', ['power.input']),
    recovered('radio-casing', ['mounting.surface']),
  ];
  let radio = radioAssembly;
  for (const part of radioParts) radio = addAssemblyComponent(radio, part).assembly;
  const radioLinks = [
    ['radio-board', 'audio.output', 'radio-speaker', 'audio.input'],
    ['radio-board', 'signal.receive', 'radio-aerial', 'rf.receive'],
    ['radio-board', 'power.dc', 'radio-battery-contacts', 'power.input'],
    ['radio-board', 'input.analog', 'radio-controls', 'input.analog'],
    ['radio-board', 'mounting.surface', 'radio-casing', 'mounting.surface'],
  ];
  for (const [aId, aInterface, bId, bInterface] of radioLinks) {
    const link = connectAssemblyComponents(radio,
      { componentId: aId, interfaceId: aInterface },
      { componentId: bId, interfaceId: bInterface });
    assert.deepEqual(link.issues, [], 'radio interface pair should be connectable');
    radio = link.assembly;
  }
  assert.equal(compatibleInterfacePairs(['power.dc'], ['power.input']).length, 1);
  assert.deepEqual(validateDeviceAssembly(radio), [], 'a complete radio component set should form one connected structural assembly');
  assert.ok(toBuildInstance(radio).capabilities.every((capability) => capability.available), 'connected, fault-free radio interfaces should be available to build validation');

  const loose = [board, powerModule];
  const transferDraft = createDeviceAssembly('transfer-test', 'Inventory transfer');
  const installed = installRecoveredComponent(transferDraft, loose, board.id);
  assert.deepEqual(installed.issues, []);
  assert.equal(installed.inventory.length, 1, 'installed part must leave loose inventory');
  assert.equal(installed.assembly.components[0].id, board.id, 'assembly must retain the original component identity');
  const missing = installRecoveredComponent(installed.assembly, installed.inventory, board.id);
  assert.match(missing.issues.join(' '), /not in loose inventory/);
  const returned = returnAssemblyComponent(installed.assembly, installed.inventory, board.id);
  assert.deepEqual(returned.issues, []);
  assert.equal(returned.inventory.length, 2, 'returned part must re-enter inventory');
  assert.equal(returned.inventory[1].id, board.id, 'returned part keeps its original identity');
  assert.equal(returned.assembly.components.length, 0);
  const duplicateReturn = returnAssemblyComponent(installed.assembly, [board], board.id);
  assert.match(duplicateReturn.issues.join(' '), /already exists in loose inventory/);

  const connectedPair = createDeviceAssembly('connected-pair', 'Connected pair');
  let pair = addAssemblyComponent(connectedPair, board).assembly;
  pair = addAssemblyComponent(pair, powerModule).assembly;
  pair = connectAssemblyComponents(pair,
    { componentId: board.id, interfaceId: 'power.dc' },
    { componentId: powerModule.id, interfaceId: 'power.dc' }).assembly;
  assert.deepEqual(validateDeviceAssembly(pair), []);
  const build = toBuildInstance(pair);
  assert.equal(build.capabilities.some((capability) => capability.capability === 'signal.receive' && capability.available), false, 'an unconnected interface must not be advertised as available');
  assert.equal(build.capabilities.some((capability) => capability.capability === 'power.dc' && capability.available), true);
  assert.deepEqual(build.structuralIssues, []);

  const faulty = createDeviceAssembly('faulty', 'Faulty');
  const badBoard = recovered('bad-board', ['signal.receive'], { faults: ['burnt trace'] });
  const bad = addAssemblyComponent(faulty, badBoard).assembly;
  assert.equal(toBuildInstance(bad).capabilities[0].available, false);
  console.log('Device assembly checks passed: inventory ownership transfers, duplicate prevention, interface compatibility, radio assembly connectivity, inventory ownership, removal and build validation.');
} finally {
  await server.close();
}
