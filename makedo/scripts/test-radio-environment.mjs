import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const { createRadioTransmitters, radioSignalAt } = await server.ssrLoadModule('/src/sim/radioEnvironment.ts');
  const world = {
    seed: 4242,
    bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 },
    blocks: [],
  };
  const a = createRadioTransmitters(world);
  const b = createRadioTransmitters(world);
  assert.deepEqual(a, b, 'same seed must produce identical transmitters');
  assert.equal(a.length, 4);
  assert.notDeepEqual(a, createRadioTransmitters({ ...world, seed: 4243 }));
  assert.ok(a.every((station) => station.frequencyMHz >= 87.5 && station.frequencyMHz <= 108));

  const transmitter = a[0];
  const clear = radioSignalAt(world, transmitter.x, transmitter.z, transmitter.frequencyMHz);
  assert.ok(clear);
  assert.equal(clear.stationId, transmitter.stationId);
  assert.ok(clear.strength > 0.5);

  const offFrequency = radioSignalAt(world, transmitter.x, transmitter.z, 108);
  assert.ok(!offFrequency || offFrequency.stationId !== transmitter.stationId);

  const clearAtOrigin = radioSignalAt(world, 0, 0, transmitter.frequencyMHz);
  if (clearAtOrigin?.stationId === transmitter.stationId) {
    const blockedWorld = {
      ...world,
      blocks: [{
        id: 'radio-blocker', x: transmitter.x / 2, z: transmitter.z / 2,
        w: 12, d: 12, h: 8, color: 'slate', solid: true,
      }],
    };
    const blocked = radioSignalAt(blockedWorld, 0, 0, transmitter.frequencyMHz);
    assert.ok(blocked);
    assert.ok(blocked.strength < clearAtOrigin.strength, 'solid buildings should attenuate radio signals');
  }

  assert.equal(radioSignalAt(world, Number.NaN, 0), null);
  console.log('Radio environment tests passed: seeded transmitters, frequency filtering, range and obstruction model.');
} finally {
  await server.close();
}
