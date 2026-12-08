import test from 'node:test';
import assert from 'node:assert/strict';
import { isBuildAssemblySnapshot, validateSavedAssemblies } from '../src/sim/save.ts';
import {
  addPieceToAssembly,
  assemblyFromPieces,
  componentWorldPosition,
  connectComponents,
  connectedGroups,
  disconnectComponents,
  removeComponentFromAssembly,
  nearbyPieceCluster,
  recogniseAssembly,
  assessGenerator,
  nextAssemblySequence,
  nearestAssemblyComponent,
  repairAssemblyComponent,
  replaceComponentInAssembly,
} from '../src/sim/building.ts';

function piece(id, x, z, rot = 0, y = 0) {
  return {
    id,
    thing: { def: 'scrapBundle', condition: 1 },
    x,
    y,
    z,
    rot,
  };
}

test('assemblyFromPieces requires at least two loose pieces', () => {
  assert.throws(() => assemblyFromPieces('build-1', 'p1', [piece('a', 0, 0)]), /at least two/);
});

test('assemblyFromPieces preserves world positions in root-relative coordinates', () => {
  const assembly = assemblyFromPieces('build-1', 'p1', [
    piece('a', 10, 20, 0, 1),
    piece('b', 12, 23, 0, 1.5),
  ]);
  assert.deepEqual(
    assembly.components.map(({ x, y, z }) => ({ x, y, z })),
    [{ x: 0, y: 0, z: 0 }, { x: 2, y: 0.5, z: 3 }],
  );
  assert.deepEqual(componentWorldPosition(assembly, assembly.components[1]), {
    x: 12, y: 1.5, z: 23, rot: 0,
  });
});

test('component transforms remain correct when the assembly is rotated', () => {
  const assembly = assemblyFromPieces('build-rotated', 'p1', [
    piece('a', 0, 0, Math.PI / 2),
    piece('b', 2, 0, Math.PI / 2),
  ]);
  const world = componentWorldPosition(assembly, assembly.components[1]);
  assert.ok(Math.abs(world.x - 2) < 1e-9);
  assert.ok(Math.abs(world.z) < 1e-9);
  assert.ok(Math.abs(world.rot - Math.PI / 2) < 1e-9);
});

test('connections validate membership, prevent self-links and duplicates, and increment revision', () => {
  const assembly = assemblyFromPieces('build-links', 'p1', [
    piece('a', 0, 0), piece('b', 1, 0), piece('c', 2, 0),
  ]);
  const connected = connectComponents(assembly, 'build-links-part-1', 'build-links-part-2', 'bolt');
  assert.equal(connected.connections.length, 1);
  assert.equal(connected.rev, assembly.rev + 1);
  assert.throws(() => connectComponents(connected, 'build-links-part-1', 'build-links-part-1', 'weld'), /itself/);
  assert.throws(() => connectComponents(connected, 'build-links-part-1', 'missing', 'weld'), /belong/);
  assert.throws(() => connectComponents(connected, 'build-links-part-2', 'build-links-part-1', 'weld'), /already connected/);
});

test('connectedGroups separates unconnected components and joins linked components', () => {
  const assembly = assemblyFromPieces('build-groups', 'p1', [
    piece('a', 0, 0), piece('b', 1, 0), piece('c', 2, 0), piece('d', 3, 0),
  ]);
  const first = connectComponents(assembly, 'build-groups-part-1', 'build-groups-part-2', 'bolt');
  const second = connectComponents(first, 'build-groups-part-3', 'build-groups-part-4', 'weld');
  assert.deepEqual(connectedGroups(second).map((group) => group.length), [2, 2]);
});

test('disconnectComponents removes only the selected link and preserves components', () => {
  const assembly = assemblyFromPieces('build-disconnect', 'p1', [
    piece('a', 0, 0), piece('b', 1, 0), piece('c', 2, 0),
  ]);
  const connected = connectComponents(assembly, 'build-disconnect-part-1', 'build-disconnect-part-2', 'bolt');
  const linkId = connected.connections[0].id;
  const disconnected = disconnectComponents(connected, linkId);
  assert.equal(disconnected.connections.length, 0);
  assert.equal(disconnected.components.length, 3);
  assert.equal(disconnected.rev, connected.rev + 1);
  assert.equal(disconnectComponents(disconnected, 'missing'), disconnected);
  const welded = connectComponents(assembly, 'build-disconnect-part-1', 'build-disconnect-part-2', 'weld');
  const cut = disconnectComponents(welded, welded.connections[0].id);
  assert.equal(cut.connections.length, 0);
  assert.equal(cut.components.length, assembly.components.length);
});

test('addPieceToAssembly preserves the new piece world transform and links it to the chosen component', () => {
  const assembly = assemblyFromPieces('build-add', 'p1', [
    piece('a', 10, 20, Math.PI / 2, 1),
    piece('b', 12, 20, Math.PI / 2, 1),
  ]);
  const added = addPieceToAssembly(
    assembly,
    piece('c', 12, 22, Math.PI / 2, 1.4),
    'extra-part',
    'build-add-part-2',
    'bolt',
  );
  assert.equal(added.components.length, 3);
  assert.equal(added.connections.length, 1);
  assert.equal(added.connections[0].a, 'build-add-part-2');
  assert.equal(added.connections[0].b, 'extra-part');
  assert.equal(added.rev, assembly.rev + 1);
  assert.deepEqual(componentWorldPosition(added, added.components[2]), {
    x: 12, y: 1.4, z: 22, rot: Math.PI / 2,
  });
});

test('nearestAssemblyComponent uses composed section transforms rather than component array order', async () => {
  const { addBuildSection, moveComponentToSection } = await import('../src/sim/building.ts');
  let assembly = assemblyFromPieces('nearest-part', 'p1', [
    piece('far', 0, 0),
    piece('near', 8, 0),
  ]);
  assembly = addBuildSection(assembly, {
    id: 'offset', parentId: null, name: 'Offset', x: 8, y: 0, z: 0, rot: 0, condition: 1,
  });
  assembly = moveComponentToSection(assembly, assembly.components[1].id, 'offset');
  const nearest = nearestAssemblyComponent(assembly, { x: 8, y: 0, z: 0 });
  assert.equal(nearest.id, assembly.components[1].id);
});

test('addPieceToAssembly rejects duplicate ids and invalid connection targets', () => {
  const assembly = assemblyFromPieces('build-add-invalid', 'p1', [
    piece('a', 0, 0), piece('b', 1, 0),
  ]);
  assert.throws(() => addPieceToAssembly(assembly, piece('c', 2, 0), 'build-add-invalid-part-1', 'build-add-invalid-part-2', 'bolt'), /already exists/);
  assert.throws(() => addPieceToAssembly(assembly, piece('c', 2, 0), 'extra-part', 'missing', 'weld'), /target/);
});

test('connection ids remain unique after an earlier connection is removed', () => {
  const assembly = assemblyFromPieces('build-id', 'p1', [
    piece('a', 0, 0), piece('b', 1, 0), piece('c', 2, 0),
  ]);
  const first = connectComponents(assembly, 'build-id-part-1', 'build-id-part-2', 'bolt');
  const second = connectComponents(first, 'build-id-part-2', 'build-id-part-3', 'bolt');
  const withoutFirst = disconnectComponents(second, first.connections[0].id);
  const third = connectComponents(withoutFirst, 'build-id-part-1', 'build-id-part-3', 'weld');
  const ids = third.connections.map((connection) => connection.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('replacing a fitted component preserves its identity, transform, parent and connections', () => {
  let assembly = connectedAssembly('replace-part', [piece('engine', 0, 0), piece('frame', 1, 0)]);
  assembly = {
    ...assembly,
    sections: [{ id: 'engine-section', parentId: null, name: 'Engine', x: 0, y: 0, z: 0, rot: 0, condition: 1 }],
    components: assembly.components.map((part, index) => index === 0 ? { ...part, parentId: 'engine-section' } : part),
  };
  const before = assembly.components[0];
  const changed = replaceComponentInAssembly(assembly, before.id, { def: 'replacementEngine', condition: 0.85 });
  const after = changed.components.find((part) => part.id === before.id);
  assert.equal(after.thing.def, 'replacementEngine');
  assert.equal(after.thing.condition, 0.85);
  assert.equal(after.parentId, before.parentId);
  assert.deepEqual(
    { x: after.x, y: after.y, z: after.z, rot: after.rot },
    { x: before.x, y: before.y, z: before.z, rot: before.rot },
  );
  assert.deepEqual(changed.connections, assembly.connections);
  assert.equal(changed.rev, assembly.rev + 1);
  assert.throws(() => replaceComponentInAssembly(assembly, 'missing', { def: 'scrapBundle', condition: 1 }), /belong/);
});

test('removeComponentFromAssembly removes attached links and invalidates the recognised function', () => {
  const assembly = assemblyFromPieces('build-remove', 'p1', [
    piece('a', 0, 0), piece('b', 1, 0), piece('c', 2, 0),
  ]);
  const first = connectComponents(assembly, 'build-remove-part-1', 'build-remove-part-2', 'bolt');
  const second = connectComponents(first, 'build-remove-part-2', 'build-remove-part-3', 'weld');
  const removed = removeComponentFromAssembly(second, 'build-remove-part-2');
  assert.equal(removed.components.length, 2);
  assert.equal(removed.connections.length, 0);
  assert.equal(removed.function, 'unclassified');
  assert.equal(removed.rev, second.rev + 1);
  assert.equal(removeComponentFromAssembly(removed, 'missing'), removed);
});

test('removing a leaf component preserves the world transform of the returned part and one connected remainder', () => {
  const assembly = connectedAssembly('remove-leaf', [
    piece('base', 10, 20),
    piece('middle', 10.5, 20),
    piece('outer', 11, 20),
  ]);
  const removed = assembly.components[0];
  const pose = componentWorldPosition(assembly, removed);
  const changed = removeComponentFromAssembly(assembly, removed.id);
  assert.equal(changed.components.length, 2);
  assert.equal(connectedGroups(changed).length, 1);
  assert.deepEqual(pose, componentWorldPosition(assembly, removed));
  assert.equal(changed.connections.length, 1);
});

test('removing a bridge component is detected before a construction can be split implicitly', () => {
  const assembly = connectedAssembly('remove-bridge', [
    piece('left', 0, 0),
    piece('bridge', 0.5, 0),
    piece('right', 1, 0),
  ]);
  const changed = removeComponentFromAssembly(assembly, assembly.components[1].id);
  assert.equal(changed.components.length, 2);
  assert.equal(connectedGroups(changed).length, 2);
  assert.deepEqual(changed.connections, []);
});

test('removing one part from a two-component assembly leaves one loose component to restore', () => {
  const assembly = connectedAssembly('remove-final', [piece('a', 0, 0), piece('b', 1, 0)]);
  const changed = removeComponentFromAssembly(assembly, assembly.components[0].id);
  assert.equal(changed.components.length, 1);
  assert.equal(connectedGroups(changed).length, 1);
});

test('nextAssemblySequence never reuses an id already present in a saved world', () => {
  const assemblies = [
    { id: 'assembly-1-1' },
    { id: 'assembly-1-3' },
    { id: 'custom-assembly' },
  ];
  assert.equal(nextAssemblySequence(assemblies, 1), 4);
  assert.equal(nextAssemblySequence(assemblies, 8), 8);
  assert.equal(nextAssemblySequence([], 0), 1);
});

test('nearbyPieceCluster selects only settled pieces physically connected to the nearest cluster', () => {
  const pieces = [
    piece('a', 0, 0),
    piece('b', 1, 0),
    piece('c', 2, 0),
    piece('unrelated', 0, 1.7),
    { ...piece('moving', 0.5, 0), vel: [1, 0, 0] },
  ];
  assert.deepEqual(
    nearbyPieceCluster(pieces, 0, 0, 2.1, 1.1, 6).map((part) => part.id),
    ['a', 'b', 'c'],
  );
});

test('nearbyPieceCluster honours its maximum component count', () => {
  const pieces = [0, 0.5, 1, 1.5, 2, 2.5, 3].map((x, i) => piece(String(i), x, 0));
  assert.equal(nearbyPieceCluster(pieces, 0, 0, 2, 1, 4).length, 4);
});

test('componentWorldPosition preserves pitch and roll when restoring a built part', () => {
  const tipped = { ...piece('tipped', 1, 2, 0.4), tilt: [Math.PI / 2, -0.2] };
  const assembly = assemblyFromPieces('build-restore-tilt', 'p1', [
    piece('base', 0, 0, Math.PI / 2),
    tipped,
  ]);
  const pose = componentWorldPosition(assembly, assembly.components[1]);
  assert.ok(Math.abs(pose.x - 1) < 1e-9);
  assert.ok(Math.abs(pose.z - 2) < 1e-9);
  assert.ok(Math.abs(pose.rot - 0.4) < 1e-9);
  assert.deepEqual(pose.tilt, [Math.PI / 2, -0.2]);
});

test('assembly creation preserves loose-piece pitch and roll', () => {
  const tipped = { ...piece('tipped', 1, 2, 0.4), tilt: [Math.PI / 2, 0.2] };
  const assembly = assemblyFromPieces('build-tilt', 'p1', [
    piece('base', 0, 0),
    tipped,
  ]);
  assert.deepEqual(assembly.components[1].tilt, [Math.PI / 2, 0.2]);
});

function connectedAssembly(id, components) {
  let assembly = assemblyFromPieces(id, 'p1', components);
  for (let i = 1; i < assembly.components.length; i++) {
    assembly = connectComponents(assembly, assembly.components[i - 1].id, assembly.components[i].id, 'bolt');
  }
  return assembly;
}

test('recogniseAssembly identifies a connected workbench from a level top and two upright supports', () => {
  const assembly = connectedAssembly('bench', [
    { ...piece('top', 0, 0), thing: { def: 'timber', condition: 1 }, y: 0.75 },
    { ...piece('leg-a', -0.65, 0), thing: { def: 'timber', condition: 1 }, tilt: [Math.PI / 2, 0] },
    { ...piece('leg-b', 0.65, 0), thing: { def: 'timber', condition: 1 }, tilt: [Math.PI / 2, 0] },
  ]);
  assert.equal(recogniseAssembly(assembly), 'workbench');
});

test('recogniseAssembly identifies a connected generator frame with engine and alternator', () => {
  const assembly = connectedAssembly('generator', [
    { ...piece('engine', 0, 0), thing: { def: 'halden20Petrol', condition: 0.7 } },
    { ...piece('alternator', 0.5, 0), thing: { def: 'alternator', condition: 0.8 } },
    { ...piece('base', -0.5, 0), thing: { def: 'timber', condition: 1 } },
  ]);
  assert.equal(recogniseAssembly(assembly, { halden20Petrol: { slot: 'engine' } }), 'generator');
});

test('generator assessment distinguishes complete, disconnected and incomplete assemblies', () => {
  const modules = { halden20Petrol: { slot: 'engine' } };
  const assembly = connectedAssembly('assessed-generator', [
    { ...piece('engine', 0, 0), thing: { def: 'halden20Petrol', condition: 1 } },
    { ...piece('alternator', 0.5, 0), thing: { def: 'alternator', condition: 1 } },
    { ...piece('base', -0.5, 0), thing: { def: 'timber', condition: 1 } },
  ]);
  assert.equal(assessGenerator(assembly, modules).status, 'ready');
  const wireOnly = {
    ...assembly,
    connections: assembly.connections.map((joint) => ({ ...joint, method: 'wire' })),
  };
  assert.equal(assessGenerator(wireOnly, modules).status, 'disconnected');
  const disconnected = {
    ...assembly,
    connections: assembly.connections.filter((joint) => joint.a !== assembly.components[0].id
      && joint.b !== assembly.components[0].id),
  };
  assert.equal(assessGenerator(disconnected, modules).status, 'disconnected');
  const incomplete = { ...assembly, components: assembly.components.filter((part) => part.thing.def !== 'alternator') };
  assert.equal(assessGenerator(incomplete, modules).status, 'incomplete');
  assert.ok(assessGenerator(incomplete, modules).reasons.includes('No alternator fitted'));
});

test('generator assessment propagates component and nested section damage without pretending it is running', async () => {
  const { organiseGeneratorSections, setBuildSectionCondition } = await import('../src/sim/building.ts');
  const modules = { halden20Petrol: { slot: 'engine' } };
  let assembly = connectedAssembly('damaged-generator', [
    { ...piece('engine', 0, 0), thing: { def: 'halden20Petrol', condition: 0.9 } },
    { ...piece('alternator', 0.5, 0), thing: { def: 'alternator', condition: 1 } },
    { ...piece('base', -0.5, 0), thing: { def: 'timber', condition: 1 } },
  ]);
  assembly = organiseGeneratorSections({ ...assembly, function: 'generator' }, modules);
  const engineSection = assembly.sections.find((section) => section.name === 'Engine');
  assembly = setBuildSectionCondition(assembly, engineSection.id, 0.5);
  const assessment = assessGenerator(assembly, modules);
  assert.equal(assessment.status, 'degraded');
  assert.ok(Math.abs(assessment.engineCondition - 0.45) < 1e-9);
  assert.ok(assessment.reasons[0].includes('repair'));
  assert.equal(assessment.structuralCondition, 0.45);
  const engine = assembly.components.find((part) => part.thing.def === 'halden20Petrol');
  const repaired = repairAssemblyComponent(assembly, engine.id, 0.25);
  const afterRepair = assessGenerator(repaired, modules);
  assert.equal(afterRepair.engineCondition, 0.5);
  assert.ok(afterRepair.structuralCondition > assessment.structuralCondition);
});

test('recogniseAssembly rejects disconnected arrangements', () => {
  const assembly = assemblyFromPieces('loose-bench', [
    'p1',
  ][0], [
    { ...piece('top', 0, 0), thing: { def: 'timber', condition: 1 }, y: 0.75 },
    { ...piece('leg-a', -0.65, 0), thing: { def: 'timber', condition: 1 }, tilt: [Math.PI / 2, 0] },
    { ...piece('leg-b', 0.65, 0), thing: { def: 'timber', condition: 1 }, tilt: [Math.PI / 2, 0] },
  ]);
  assert.equal(recogniseAssembly(assembly), 'unclassified');
});

test('recogniseAssembly identifies a connected trolley jack frame', () => {
  const assembly = connectedAssembly('jack', [
    { ...piece('wheel', 0, 0), thing: { def: 'brennanSteel15', condition: 1 } },
    { ...piece('upright', 0, 0), thing: { def: 'timber', condition: 1 }, y: 0.5, tilt: [Math.PI / 2, 0] },
    { ...piece('head', 0, 0), thing: { def: 'scrapBundle', condition: 1 }, y: 0.8 },
  ]);
  assert.equal(recogniseAssembly(assembly, { brennanSteel15: { slot: 'wheel' } }), 'trolleyJack');
});


test('saved construction validation accepts valid and legacy flat assemblies and survives JSON round-trip', async () => {
  const { addBuildSection, moveComponentToSection } = await import('../src/sim/building.ts');
  let assembly = connectedAssembly('save-valid', [piece('a', 0, 0), piece('b', 1, 0)]);
  assembly = addBuildSection(assembly, {
    id: 'saved-engine', parentId: null, name: 'Engine', x: 0.2, y: 0.1, z: -0.3, rot: 0.4, condition: 0.85,
  });
  assembly = moveComponentToSection(assembly, assembly.components[0].id, 'saved-engine');
  assert.equal(isBuildAssemblySnapshot(assembly), true);
  const expectedSnapshot = JSON.parse(JSON.stringify(assembly));
  const restored = JSON.parse(JSON.stringify(expectedSnapshot));
  assert.equal(isBuildAssemblySnapshot(restored), true);
  assert.deepEqual(restored, expectedSnapshot);
  const legacy = connectedAssembly('save-valid-legacy', [piece('old-a', 0, 0), piece('old-b', 1, 0)]);
  delete legacy.sections;
  assert.equal(isBuildAssemblySnapshot(legacy), true);
});

test('saved construction collection validation rejects duplicate assembly ids', () => {
  const assembly = connectedAssembly('save-duplicate', [piece('a', 0, 0), piece('b', 1, 0)]);
  assert.equal(validateSavedAssemblies([assembly]), true);
  assert.equal(validateSavedAssemblies([{ ...assembly, sections: undefined }]), true);
  assert.equal(validateSavedAssemblies([assembly, { ...assembly }]), false);
  assert.equal(validateSavedAssemblies([assembly, { ...assembly, id: 'another-id' }]), true);
  assert.equal(validateSavedAssemblies([assembly, { ...assembly, components: [{ ...assembly.components[0], parentId: 'missing' }] }]), false);
  assert.equal(validateSavedAssemblies({ not: 'an array' }), false);
});

test('saved construction validation rejects dangling references and cyclic section trees', () => {
  const assembly = connectedAssembly('save-invalid', [piece('a', 0, 0), piece('b', 1, 0)]);
  const [a, b] = assembly.components;
  const withSection = {
    ...assembly,
    sections: [
      { id: 'outer', parentId: null, name: 'Outer', x: 0, y: 0, z: 0, rot: 0, condition: 1 },
      { id: 'inner', parentId: 'outer', name: 'Inner', x: 0, y: 0, z: 0, rot: 0, condition: 1 },
    ],
    components: [{ ...a, parentId: 'inner' }, b],
  };
  assert.equal(isBuildAssemblySnapshot(withSection), true);
  assert.equal(isBuildAssemblySnapshot({
    ...withSection,
    components: [{ ...a, parentId: 'missing' }, b],
  }), false);
  assert.equal(isBuildAssemblySnapshot({
    ...withSection,
    sections: [
      { ...withSection.sections[0], parentId: 'inner' },
      withSection.sections[1],
    ],
  }), false);
  assert.equal(isBuildAssemblySnapshot({
    ...assembly,
    connections: [{ id: 'bad-joint', a: a.id, b: 'missing', method: 'bolt' }],
  }), false);
  assert.equal(isBuildAssemblySnapshot({
    ...assembly,
    components: [{ ...a, thing: { ...a.thing, condition: 1.2 } }, b],
  }), false);
  assert.equal(isBuildAssemblySnapshot({
    ...assembly,
    components: [{ ...a, tilt: [0, Number.NaN] }, b],
  }), false);
  assert.equal(isBuildAssemblySnapshot({
    ...assembly,
    components: [{ ...a, thing: { ...a.thing, fuel: 1.2 } }, b],
  }), false);
  assert.equal(isBuildAssemblySnapshot({
    ...withSection,
    sections: [{ ...withSection.sections[0], condition: -0.1 }, withSection.sections[1]],
  }), false);
});

test('new assemblies begin with explicit hierarchy metadata for their components', () => {
  const assembly = assemblyFromPieces('nested-start', 'p1', [piece('a', 0, 0), piece('b', 1, 0)]);
  assert.deepEqual(assembly.sections, []);
  assert.ok(assembly.components.every((part) => part.parentId === undefined));
});

test('sections can be nested and component transforms compose through their parents', async () => {
  const { addBuildSection, moveComponentToSection } = await import('../src/sim/building.ts');
  let assembly = assemblyFromPieces('nested-transform', 'p1', [piece('a', 0, 0), piece('b', 2, 1)]);
  assembly = addBuildSection(assembly, {
    id: 'engine', parentId: null, name: 'Engine', x: 1, y: 0.5, z: 1, rot: Math.PI / 2, condition: 1,
  });
  assembly = addBuildSection(assembly, {
    id: 'fuel', parentId: 'engine', name: 'Fuel system', x: 0.5, y: 0, z: 0, rot: 0, condition: 0.8,
  });
  assembly = moveComponentToSection(assembly, 'nested-transform-part-2', 'fuel');
  const world = componentWorldPosition(assembly, assembly.components[1]);
  assert.ok(Math.abs(world.x - 2) < 1e-9);
  assert.ok(Math.abs(world.z - 1) < 1e-9);
  assert.equal(world.y, 0);
  assert.equal(world.rot, 0);
});

test('moving a component into and out of a section preserves its world transform', async () => {
  const { addBuildSection, moveComponentToSection } = await import('../src/sim/building.ts');
  const assembly = assemblyFromPieces('reparent-preserve', 'p1', [piece('a', 10, 20), piece('b', 12, 22)]);
  const before = componentWorldPosition(assembly, assembly.components[1]);
  const sectioned = addBuildSection(assembly, {
    id: 'frame', parentId: null, name: 'Frame', x: 1, y: 0.25, z: 1, rot: 0.6, condition: 1,
  });
  const nested = moveComponentToSection(sectioned, assembly.components[1].id, 'frame');
  const after = componentWorldPosition(nested, nested.components[1]);
  assert.ok(Math.abs(after.x - before.x) < 1e-9);
  assert.ok(Math.abs(after.y - before.y) < 1e-9);
  assert.ok(Math.abs(after.z - before.z) < 1e-9);
  const rootAgain = moveComponentToSection(nested, assembly.components[1].id, null);
  const final = componentWorldPosition(rootAgain, rootAgain.components[1]);
  assert.ok(Math.abs(final.x - before.x) < 1e-9);
  assert.ok(Math.abs(final.y - before.y) < 1e-9);
  assert.ok(Math.abs(final.z - before.z) < 1e-9);
});

test('section creation rejects duplicate ids and missing parents', async () => {
  const { addBuildSection } = await import('../src/sim/building.ts');
  const assembly = assemblyFromPieces('section-validation', 'p1', [piece('a', 0, 0), piece('b', 1, 0)]);
  const section = { id: 'engine', parentId: null, name: 'Engine', x: 0, y: 0, z: 0, rot: 0, condition: 1 };
  const first = addBuildSection(assembly, section);
  assert.throws(() => addBuildSection(first, section), /unique/);
  assert.throws(() => addBuildSection(assembly, { ...section, id: 'fuel', parentId: 'missing' }), /Parent section/);
});


test('recognition evaluates component positions after nested section transforms', async () => {
  const { addBuildSection, moveComponentToSection } = await import('../src/sim/building.ts');
  const modules = {};
  let assembly = connectedAssembly('transformed-bench', [
    { ...piece('top', 0, 0), thing: { def: 'timber', condition: 1 }, y: 0.75 },
    { ...piece('leg-a', -0.65, 0), thing: { def: 'timber', condition: 1 }, tilt: [Math.PI / 2, 0] },
    { ...piece('leg-b', 0.65, 0), thing: { def: 'timber', condition: 1 }, tilt: [Math.PI / 2, 0] },
  ]);
  assembly = addBuildSection(assembly, {
    id: 'shifted-leg', parentId: null, name: 'Shifted leg', x: 0, y: 0, z: 0, rot: 0, condition: 1,
  });
  assembly = moveComponentToSection(assembly, 'transformed-bench-part-3', 'shifted-leg');
  assembly = {
    ...assembly,
    sections: assembly.sections.map((section) => section.id === 'shifted-leg' ? { ...section, x: 5 } : section),
  };
  assert.equal(recogniseAssembly(assembly, modules), 'unclassified');
});

test('section transform resolution rejects a missing ancestor instead of flattening the hierarchy', async () => {
  const { sectionAssemblyPosition } = await import('../src/sim/building.ts');
  const assembly = assemblyFromPieces('missing-ancestor', 'p1', [piece('a', 0, 0), piece('b', 1, 0)]);
  assembly.sections = [
    { id: 'child', parentId: 'missing', name: 'Child', x: 0, y: 0, z: 0, rot: 0, condition: 1 },
  ];
  assert.throws(() => sectionAssemblyPosition(assembly, 'child'), /missing parent/);
});

test('repairing a fitted component restores condition without changing its connections', () => {
  const assembly = connectedAssembly('repair-part', [
    { ...piece('frame', 0, 0), thing: { def: 'scrapBundle', condition: 0.4 } },
    piece('support', 1, 0),
  ]);
  const repaired = repairAssemblyComponent(assembly, assembly.components[0].id, 0.25);
  assert.equal(repaired.components[0].thing.condition, 0.65);
  assert.deepEqual(repaired.connections, assembly.connections);
  assert.equal(repaired.rev, assembly.rev + 1);
  const toppedUp = repairAssemblyComponent(repaired, assembly.components[0].id, 1);
  assert.equal(toppedUp.components[0].thing.condition, 1);
  assert.throws(() => repairAssemblyComponent(toppedUp, assembly.components[0].id), /good condition/);
  assert.throws(() => repairAssemblyComponent(assembly, assembly.components[0].id, 0), /positive finite/);
  assert.throws(() => repairAssemblyComponent(assembly, 'missing'), /belong/);
});

test('section creation rejects non-finite transforms and clamps its starting condition', async () => {
  const { addBuildSection } = await import('../src/sim/building.ts');
  const assembly = assemblyFromPieces('section-finite', 'p1', [piece('a', 0, 0), piece('b', 1, 0)]);
  const section = { id: 'frame', parentId: null, name: 'Frame', x: 0, y: 0, z: 0, rot: 0, condition: 2 };
  assert.equal(addBuildSection(assembly, section).sections[0].condition, 1);
  assert.throws(() => addBuildSection(assembly, { ...section, id: 'bad', x: Number.NaN }), /finite numbers/);
});

test('section condition reflects local component and child-section condition and can be repaired', async () => {
  const { addBuildSection, moveComponentToSection, effectiveSectionCondition, setBuildSectionCondition, repairBuildSection } = await import('../src/sim/building.ts');
  let assembly = assemblyFromPieces('condition-tree', 'p1', [
    { ...piece('engine', 0, 0), thing: { def: 'scrapBundle', condition: 0.8 } },
    { ...piece('alternator', 1, 0), thing: { def: 'scrapBundle', condition: 0.4 } },
  ]);
  assembly = addBuildSection(assembly, {
    id: 'powertrain', parentId: null, name: 'Powertrain', x: 0, y: 0, z: 0, rot: 0, condition: 1,
  });
  assembly = addBuildSection(assembly, {
    id: 'engine-section', parentId: 'powertrain', name: 'Engine', x: 0, y: 0, z: 0, rot: 0, condition: 0.9,
  });
  assembly = moveComponentToSection(assembly, 'condition-tree-part-1', 'engine-section');
  assembly = moveComponentToSection(assembly, 'condition-tree-part-2', 'powertrain');
  assert.ok(Math.abs(effectiveSectionCondition(assembly, 'engine-section') - 0.72) < 1e-9);
  assert.ok(Math.abs(effectiveSectionCondition(assembly, 'powertrain') - 0.56) < 1e-9);
  const damaged = setBuildSectionCondition(assembly, 'engine-section', 0.5);
  assert.ok(Math.abs(effectiveSectionCondition(damaged, 'engine-section') - 0.4) < 1e-9);
  assert.equal(effectiveSectionCondition(damaged, 'powertrain'), 0.4);
  const repaired = repairBuildSection(damaged, 'engine-section', 0.25);
  assert.equal(repaired.sections.find((section) => section.id === 'engine-section').condition, 0.75);
  assert.ok(Math.abs(effectiveSectionCondition(repaired, 'engine-section') - 0.6) < 1e-9);
  assert.throws(() => repairBuildSection(repaired, 'engine-section', 0), /positive finite/);
  assert.throws(() => setBuildSectionCondition(assembly, 'missing', 0.5), /belong/);
});


test('recognised generator can be organised into nested serviceable sections without moving parts', async () => {
  const { organiseGeneratorSections } = await import('../src/sim/building.ts');
  let assembly = connectedAssembly('serviceable-generator', [
    { ...piece('engine', 0, 0), thing: { def: 'halden20Petrol', condition: 0.7 } },
    { ...piece('alternator', 0.5, 0), thing: { def: 'alternator', condition: 0.8 } },
    { ...piece('base', -0.5, 0), thing: { def: 'timber', condition: 1 } },
  ]);
  const modules = { halden20Petrol: { slot: 'engine' } };
  const before = assembly.components.map((part) => componentWorldPosition(assembly, part));
  assembly = { ...assembly, function: 'generator' };
  const organised = organiseGeneratorSections(assembly, modules);
  assert.equal(organised.sections.length, 4);
  assert.equal(organised.sections.find((s) => s.name === 'Engine').parentId, 'serviceable-generator-section-power-unit');
  assert.equal(organised.components.find((p) => p.thing.def === 'halden20Petrol').parentId, 'serviceable-generator-section-engine');
  assert.equal(organised.components.find((p) => p.thing.def === 'alternator').parentId, 'serviceable-generator-section-alternator');
  organised.components.forEach((part, i) => {
    const after = componentWorldPosition(organised, part);
    assert.ok(Math.abs(after.x - before[i].x) < 1e-9);
    assert.ok(Math.abs(after.y - before[i].y) < 1e-9);
    assert.ok(Math.abs(after.z - before[i].z) < 1e-9);
  });
  const refreshed = organiseGeneratorSections(organised, modules);
  assert.equal(refreshed.sections.length, organised.sections.length);
  assert.deepEqual(refreshed.components.map((part) => part.parentId), organised.components.map((part) => part.parentId));
});
