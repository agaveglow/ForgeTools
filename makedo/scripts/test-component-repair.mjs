import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const { repairComponent } = await server.ssrLoadModule('/src/sim/componentRepair.ts');
  const part = (faults, condition = 0.6, recovered = true) => ({
    id: 'repair-part', slot: 'board', def: 'board-a', name: 'Receiver board',
    material: 'circuit-board', interfaces: ['power.dc'], condition, faults, recovered,
  });

  const cleaned = repairComponent(part(['corroded contacts']), 2);
  assert.deepEqual(cleaned.issues, []);
  assert.equal(cleaned.repairedFault, 'corroded contacts');
  assert.deepEqual(cleaned.component.faults, []);
  assert.equal(cleaned.component.condition, 0.72);
  assert.equal(cleaned.componentsRemaining, 1);
  assert.equal(cleaned.conditionGain, 0.12);

  const serviced = repairComponent(part(['dry bearing']), 1);
  assert.deepEqual(serviced.issues, []);
  assert.equal(serviced.component.faults.length, 0);

  const multiple = repairComponent(part(['corroded contacts', 'burnt trace']), 2);
  assert.deepEqual(multiple.component.faults, ['burnt trace'], 'one operation must only clear one supported fault');
  assert.equal(multiple.componentsRemaining, 1);

  const noStock = repairComponent(part(['corroded contacts']), 0);
  assert.match(noStock.issues.join(' '), /stock is required/);
  assert.equal(noStock.component.faults[0], 'corroded contacts');

  const electrical = repairComponent(part(['burnt trace']), 2);
  assert.match(electrical.issues.join(' '), /specialist repair/);
  assert.equal(electrical.component.faults[0], 'burnt trace');
  assert.equal(electrical.componentsRemaining, 2);

  const unknown = repairComponent(part(['intermittent mystery']), 2);
  assert.match(unknown.issues.join(' '), /specialist repair/);

  const installed = repairComponent(part(['corroded contacts'], 0.6, false), 2);
  assert.match(installed.issues.join(' '), /Recover the component/);

  const exhausted = repairComponent(part(['corroded contacts'], 1), 2);
  assert.match(exhausted.issues.join(' '), /maximum condition/);

  console.log('Component repair checks passed: supported fault clearing, condition gain, stock use, single-fault operations and conservative rejection.');
} finally {
  await server.close();
}
