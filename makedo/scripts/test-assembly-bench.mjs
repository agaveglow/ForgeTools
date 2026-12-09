import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const { createDeviceAssembly, addAssemblyComponent, connectAssemblyComponents } = await server.ssrLoadModule('/src/sim/deviceAssembly.ts');
  const { runAssemblyBenchTests } = await server.ssrLoadModule('/src/sim/assemblyBenchTests.ts');
  const component = (id, interfaces, overrides = {}) => ({
    id, slot: id, def: id, name: id, material: 'circuit-board',
    interfaces, condition: 0.9, faults: [], recovered: true, ...overrides,
  });
  let assembly = createDeviceAssembly('bench-radio', 'Radio continuity test');
  const parts = [
    component('board', ['power.dc', 'signal.receive', 'audio.output']),
    component('battery', ['power.input']),
    component('aerial', ['rf.receive']),
    component('speaker', ['audio.input']),
  ];
  for (const part of parts) assembly = addAssemblyComponent(assembly, part).assembly;
  const link = (a, ai, b, bi) => {
    const result = connectAssemblyComponents(assembly,
      { componentId: a, interfaceId: ai }, { componentId: b, interfaceId: bi });
    assert.deepEqual(result.issues, []);
    assembly = result.assembly;
  };
  link('board', 'power.dc', 'battery', 'power.input');
  link('board', 'signal.receive', 'aerial', 'rf.receive');
  link('board', 'audio.output', 'speaker', 'audio.input');
  let tests = runAssemblyBenchTests(assembly);
  assert.equal(tests.length, 6);
  assert.ok(tests.every((test) => test.passed));
  assert.match(tests.find((test) => test.id === 'bench-rf-path').detail, /signal.receive/);

  const missingPath = { ...assembly, connections: assembly.connections.filter((connection) => connection.a.interfaceId !== 'audio.output' && connection.b.interfaceId !== 'audio.output') };
  tests = runAssemblyBenchTests(missingPath);
  assert.equal(tests.find((test) => test.id === 'bench-audio-path').passed, false);

  const faulty = { ...assembly, components: assembly.components.map((part) => part.id === 'board' ? { ...part, faults: ['burnt trace'] } : part) };
  tests = runAssemblyBenchTests(faulty);
  assert.equal(tests.find((test) => test.id === 'bench-component-inspection').passed, false);

  const lowCondition = { ...assembly, components: assembly.components.map((part) => part.id === 'board' ? { ...part, condition: 0.3 } : part) };
  assert.equal(runAssemblyBenchTests(lowCondition).find((test) => test.id === 'bench-component-inspection').passed, false);

  const disconnected = { ...assembly, connections: [] };
  tests = runAssemblyBenchTests(disconnected);
  assert.equal(tests.find((test) => test.id === 'bench-structure').passed, false);
  assert.equal(tests.find((test) => test.id === 'bench-power-path').passed, false);

  console.log('Assembly bench tests passed: structure, compatible continuity, power/RF/audio paths, faults and condition thresholds.');
} finally {
  await server.close();
}
