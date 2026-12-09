import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const { createDeviceAssembly, addAssemblyComponent, connectAssemblyComponents } =
    await server.ssrLoadModule('/src/sim/deviceAssembly.ts');
  const { simulateRadio } = await server.ssrLoadModule('/src/sim/deviceOperation.ts');
  const part = (id, interfaces, overrides = {}) => ({
    id, slot: id, def: id, name: id, material: 'circuit-board',
    interfaces, condition: 0.9, faults: [], recovered: true, ...overrides,
  });
  let assembly = createDeviceAssembly('operational-radio', 'Operational radio');
  const parts = [
    part('receiver', ['power.dc', 'signal.receive', 'audio.output', 'input.analog']),
    part('battery-contacts', ['power.input']),
    part('aerial', ['rf.receive']),
    part('speaker', ['audio.input']),
    part('controls', ['input.analog']),
  ];
  for (const item of parts) assembly = addAssemblyComponent(assembly, item).assembly;
  const link = (a, ai, b, bi) => {
    const result = connectAssemblyComponents(assembly,
      { componentId: a, interfaceId: ai }, { componentId: b, interfaceId: bi });
    assert.deepEqual(result.issues, []);
    assembly = result.assembly;
  };
  link('receiver', 'power.dc', 'battery-contacts', 'power.input');
  link('receiver', 'signal.receive', 'aerial', 'rf.receive');
  link('receiver', 'audio.output', 'speaker', 'audio.input');
  link('receiver', 'input.analog', 'controls', 'input.analog');

  const tuned = simulateRadio(assembly, {
    tunedFrequencyMHz: 99.5, volume: 0.8, supplyVoltage: 6,
    signal: { stationId: 'graft-local', name: 'Graft Local', frequencyMHz: 99.5, strength: 0.9 },
  });
  assert.equal(tuned.state, 'receiving');
  assert.equal(tuned.stationName, 'Graft Local');
  assert.equal(tuned.powered, true);
  assert.ok(tuned.audioLevel > 0.5);
  assert.ok(tuned.powerDrawWatts > 0);

  const offStation = simulateRadio(assembly, {
    tunedFrequencyMHz: 101.2, volume: 0.8, supplyVoltage: 6,
    signal: { stationId: 'graft-local', name: 'Graft Local', frequencyMHz: 99.5, strength: 0.9 },
  });
  assert.equal(offStation.state, 'searching');
  assert.equal(offStation.stationName, null);
  assert.equal(offStation.audioLevel, 0);

  const noPower = simulateRadio(assembly, {
    tunedFrequencyMHz: 99.5, volume: 0.8, supplyVoltage: 1.5,
    signal: { stationId: 'graft-local', name: 'Graft Local', frequencyMHz: 99.5, strength: 0.9 },
  });
  assert.equal(noPower.state, 'unpowered');
  assert.equal(noPower.audioLevel, 0);

  const weak = simulateRadio(assembly, {
    tunedFrequencyMHz: 99.5, volume: 1, supplyVoltage: 6,
    signal: { stationId: 'distant', name: 'Distant Relay', frequencyMHz: 99.5, strength: 0.15 },
  });
  assert.equal(weak.state, 'weak-signal');

  const broken = {
    ...assembly,
    components: assembly.components.map((item) => item.id === 'aerial'
      ? { ...item, faults: ['broken connection'] } : item),
  };
  const failed = simulateRadio(broken, {
    tunedFrequencyMHz: 99.5, volume: 1, supplyVoltage: 6,
    signal: { stationId: 'graft-local', name: 'Graft Local', frequencyMHz: 99.5, strength: 1 },
  });
  assert.notEqual(failed.state, 'receiving');
  assert.equal(failed.audioLevel, 0);
  assert.ok(failed.faults.some((fault) => fault.includes('healthy component')));

  console.log('Device operation tests passed: radio power, tuning, reception, weak signal, output and component faults.');
} finally {
  await server.close();
}
