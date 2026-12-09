import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  logLevel: 'error',
  server: { middlewareMode: true },
  appType: 'custom',
});

try {
  const { validateItemBuild, capabilitiesFromRecoveredComponents } = await server.ssrLoadModule('/src/sim/itemCreator.ts');

  const remote = {
    id: 'handheld-remote',
    name: 'Handheld remote',
    purpose: 'Transmit a user command to a compatible receiver.',
    requirements: [
      { id: 'power', label: 'Power delivery', description: 'Supply stable power.', kind: 'power', severity: 'required', capability: 'power.supply', minimum: 3, unit: 'V' },
      { id: 'input', label: 'User input', description: 'Read a button press.', kind: 'input', severity: 'required', capability: 'input.digital' },
      { id: 'logic', label: 'Command processing', description: 'Interpret the input.', kind: 'processing', severity: 'required', capability: 'control.command' },
      { id: 'radio', label: 'Signal transmission', description: 'Transmit a compatible signal.', kind: 'transmission', severity: 'required', capability: 'signal.transmit', interface: 'rf.subghz', minimum: 10, unit: 'm' },
      { id: 'screen', label: 'Status display', description: 'Optional status feedback.', kind: 'custom', severity: 'optional', capability: 'display.status' },
    ],
    acceptanceTestIds: ['remote.range'],
  };

  const capableBuild = {
    id: 'prototype-001',
    specificationId: 'handheld-remote',
    capabilities: [
      { capability: 'power.supply', value: 5, unit: 'V', available: true, providedBy: 'recovered battery pack' },
      { capability: 'input.digital', available: true, providedBy: 'push button' },
      { capability: 'control.command', available: true, providedBy: 'microcontroller' },
      { capability: 'signal.transmit', interface: 'rf.subghz', value: 25, unit: 'm', available: true, providedBy: 'radio module and antenna' },
      { capability: 'display.status', available: true, providedBy: 'status LED' },
    ],
    tests: [{ id: 'remote.range', label: 'Range test', description: 'Transmit to receiver.', passed: true, measured: 25, target: 10, unit: 'm' }],
    structuralIssues: [],
  };

  const functional = validateItemBuild(remote, capableBuild);
  assert.equal(functional.state, 'functional');
  assert.equal(functional.requirements.every((r) => r.status === 'satisfied' || r.requirementId === 'screen'), true);
  assert.match(functional.summary, /passed its acceptance tests/);

  const incompleteBuild = structuredClone(capableBuild);
  incompleteBuild.capabilities = incompleteBuild.capabilities.filter((c) => c.capability !== 'signal.transmit');
  const incomplete = validateItemBuild(remote, incompleteBuild);
  assert.equal(incomplete.state, 'incomplete');
  assert.equal(incomplete.requirements.find((r) => r.requirementId === 'radio').status, 'missing');

  const incompatibleBuild = structuredClone(capableBuild);
  incompatibleBuild.capabilities.find((c) => c.capability === 'signal.transmit').interface = 'bluetooth';
  const incompatible = validateItemBuild(remote, incompatibleBuild);
  assert.equal(incompatible.requirements.find((r) => r.requirementId === 'radio').status, 'incompatible');

  const underpoweredBuild = structuredClone(capableBuild);
  underpoweredBuild.capabilities.find((c) => c.capability === 'power.supply').value = 1.5;
  const underpowered = validateItemBuild(remote, underpoweredBuild);
  assert.equal(underpowered.requirements.find((r) => r.requirementId === 'power').status, 'insufficient');
  assert.equal(underpowered.state, 'incomplete');

  const untestedBuild = structuredClone(capableBuild);
  untestedBuild.tests = [];
  assert.equal(validateItemBuild(remote, untestedBuild).state, 'prototype');

  const failedTestBuild = structuredClone(capableBuild);
  failedTestBuild.tests[0].passed = false;
  assert.equal(validateItemBuild(remote, failedTestBuild).state, 'degraded');

  const structurallyInvalidBuild = structuredClone(capableBuild);
  structurallyInvalidBuild.structuralIssues = ['A mounting bracket intersects the battery enclosure.'];
  assert.equal(validateItemBuild(remote, structurallyInvalidBuild).state, 'invalid-construction');


  const recoveredReceiver = {
    id: 'radio-a:receiver', slot: 'receiver-board', def: 'radio-rx-board-a', name: 'Analogue receiver board',
    material: 'circuit-board', interfaces: ['power.dc', 'signal.receive'], condition: 0.82, faults: [], recovered: true,
  };
  const recoveredEvidence = capabilitiesFromRecoveredComponents([recoveredReceiver]);
  assert.equal(recoveredEvidence.length, 2);
  const stillInstalled = capabilitiesFromRecoveredComponents([{ ...recoveredReceiver, recovered: false }]);
  assert.equal(stillInstalled.every((evidence) => !evidence.available), true, 'components still attached to their source object cannot be reused');
  const receiverSpec = {
    id: 'receiver-test', name: 'Signal receiver', purpose: 'Receive a compatible signal.',
    requirements: [{ id: 'receive', label: 'Signal input', description: 'Receive RF signal.', kind: 'sensing', severity: 'required', capability: 'signal.receive', interface: 'signal.receive' }],
    acceptanceTestIds: [],
  };
  const receiverBuild = { id: 'receiver-prototype', specificationId: receiverSpec.id, capabilities: recoveredEvidence, tests: [], structuralIssues: [] };
  assert.equal(validateItemBuild(receiverSpec, receiverBuild).state, 'functional', 'recovered interfaces should be usable as build evidence');
  const faultyReceiver = { ...recoveredReceiver, faults: ['failed tuner'] };
  const faultyBuild = { ...receiverBuild, capabilities: capabilitiesFromRecoveredComponents([faultyReceiver]) };
  assert.equal(validateItemBuild(receiverSpec, faultyBuild).requirements[0].status, 'incompatible', 'reported faults should prevent assuming an interface is functional');
  console.log('Item creator checks passed: capability substitution, missing/incompatible/insufficient requirements, prototype, operational failure and structural validation.');
} finally {
  await server.close();
}
