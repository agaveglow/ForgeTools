import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const { applyBatteryLoad, DEVICE_BATTERY_CAPACITY_WH } = await server.ssrLoadModule('/src/sim/devicePower.ts');
  const battery = { id: 'yard-battery', kind: 'battery', condition: 1, charge: 1 };

  const oneHour = applyBatteryLoad(battery, 10, 1);
  assert.equal(oneHour.supplied, true);
  assert.equal(oneHour.requestedWh, 10);
  assert.equal(oneHour.deliveredWh, 10);
  assert.equal(oneHour.remainingCharge, 1 - 10 / DEVICE_BATTERY_CAPACITY_WH);
  assert.equal(battery.charge, 1, 'the input battery must not be mutated');

  const partial = applyBatteryLoad({ ...battery, charge: 0.05 }, 10, 1);
  assert.equal(partial.supplied, false);
  assert.equal(partial.deliveredWh, DEVICE_BATTERY_CAPACITY_WH * 0.05);
  assert.equal(partial.remainingCharge, 0);

  const degraded = applyBatteryLoad({ ...battery, condition: 0.5 }, 10, 1);
  assert.equal(degraded.deliveredWh, 10);
  assert.equal(degraded.remainingCharge, 1 - 10 / 42);

  const noTime = applyBatteryLoad(battery, 10, 0);
  assert.equal(noTime.supplied, true);
  assert.equal(noTime.remainingCharge, 1);

  const missing = applyBatteryLoad(undefined, 1, 1);
  assert.equal(missing.supplied, false);
  assert.match(missing.reason, /valid battery/i);

  const invalid = applyBatteryLoad(battery, -1, 1);
  assert.equal(invalid.supplied, false);
  assert.match(invalid.reason, /power draw/i);

  console.log('Device power tests passed: capacity, time-based consumption, degraded battery, depletion and input validation.');
} finally {
  await server.close();
}
