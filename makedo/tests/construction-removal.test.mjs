import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.ts';
import { assemblyFromPieces, connectComponents, componentWorldPosition } from '../src/sim/building.ts';

function piece(id, x, z, y = 0) {
  return {
    id,
    thing: { def: 'scrapBundle', condition: 0.8 },
    x, y, z, rot: 0,
  };
}

async function makeAssembly(sim, id, count) {
  const player = sim.player();
  const parts = Array.from({ length: count }, (_, i) => piece(
    `${id}-loose-${i}`,
    player.x + i * 0.25,
    player.z,
    sim.groundY(player.x + i * 0.25, player.z),
  ));
  let assembly = assemblyFromPieces(id, player.id, parts);
  for (let i = 1; i < count; i++) {
    assembly = connectComponents(assembly, assembly.components[i - 1].id, assembly.components[i].id, 'bolt');
  }
  sim.state.world.assemblies.push(assembly);
  return assembly;
}

test('removing a fitted component returns it to the world and preserves the connected remainder', async () => {
  const sim = await Sim.create(4101);
  const assembly = await makeAssembly(sim, 'remove-safe', 3);
  const removed = assembly.components[0];
  const before = componentWorldPosition(assembly, removed);

  const result = sim.removeAssemblyComponent(assembly.id, removed.id);

  assert.equal(result.components.length, 2);
  assert.equal(result.connections.length, 1);
  assert.equal(sim.state.world.assemblies.find((item) => item.id === assembly.id).components.length, 2);
  const loose = sim.state.world.pieces.find((item) => item.thing.def === removed.thing.def);
  assert.ok(loose);
  assert.ok(Math.abs(loose.x - before.x) < 1e-9);
  assert.ok(Math.abs(loose.z - before.z) < 1e-9);
  assert.equal(loose.rot, before.rot);
});

test('component removal refuses to silently split the remaining construction', async () => {
  const sim = await Sim.create(4102);
  const assembly = await makeAssembly(sim, 'remove-split', 3);
  // The middle component is the only bridge between the two outer parts.
  const middle = assembly.components[1];
  const beforePieceCount = sim.state.world.pieces.length;

  assert.throws(
    () => sim.removeAssemblyComponent(assembly.id, middle.id),
    /Undo the surrounding bolt connections first/,
  );
  assert.equal(sim.state.world.pieces.length, beforePieceCount);
  assert.equal(sim.state.world.assemblies.find((item) => item.id === assembly.id).components.length, 3);
});

test('removing a component from a two-part construction returns both loose parts and dissolves the assembly', async () => {
  const sim = await Sim.create(4103);
  const assembly = await makeAssembly(sim, 'remove-dissolve', 2);

  sim.removeAssemblyComponent(assembly.id, assembly.components[0].id);

  assert.equal(sim.state.world.assemblies.some((item) => item.id === assembly.id), false);
  assert.equal(sim.state.world.pieces.length, 2);
});
