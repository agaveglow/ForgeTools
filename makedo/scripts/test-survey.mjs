import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const { performSurvey, createSurveyTargets, HAND_SCANNER } = await server.ssrLoadModule('/src/sim/survey.ts');
  const { Sim } = await server.ssrLoadModule('/src/sim/sim.ts');
  const { createSave, parseSave, SAVE_VERSION } = await server.ssrLoadModule('/src/sim/save.ts');
  const instrument = {
    id: 'hand-scanner-01', range: 30, resolution: 1,
    detection: { terrain: 0.9, structure: 1, utility: 0.8, object: 0.95, resource: 0.5 },
  };
  const entities = [
    { id: 'workshop', kind: 'building', x: 2, z: 0, provenance: 'generated' },
    { id: 'cable-run', kind: 'utility', x: 5, z: 0, provenance: 'generated' },
    { id: 'distant-store', kind: 'building', x: 80, z: 0, provenance: 'generated' },
  ];
  const request = { id: 'scan-yard-001', instrumentId: instrument.id, centre: { x: 0, z: 0 }, radius: 20, resolution: 2, gameTime: 12.5 };
  const record = performSurvey(request, instrument, entities);
  assert.equal(record.diagnostics.length, 0);
  assert.deepEqual(record.findings.map((finding) => finding.entityId), ['workshop', 'cable-run']);
  assert.ok(record.findings[0].confidence > record.findings[1].confidence);
  assert.equal(record.findings[0].kind, 'structure');
  assert.equal(entities[0].x, 2, 'survey must not mutate the world');

  const invalid = performSurvey({ ...request, radius: 40 }, instrument, entities);
  assert.equal(invalid.findings.length, 0);
  assert.ok(invalid.diagnostics.some((message) => message.includes('range')));
  const blind = performSurvey(request, { ...instrument, detection: { object: 1 } }, entities);
  assert.equal(blind.findings.length, 0, 'unsupported categories should not be reported');

  const targets = createSurveyTargets({
    ground: [{ id: 'yard-ground', x: 0, z: 0 }],
    blocks: [{ id: 'shed-wall', x: 3, z: 0, solid: true }, { id: 'paint-mark', x: 4, z: 0, solid: false }],
    stations: [{ id: 'generator', x: 5, z: 0 }],
    objects: [{ id: 'radio', x: 6, z: 0, name: 'Portable radio', family: 'gadget', condition: 0.7, damage: [], components: [{ material: 'plastic' }] }],
    vehicles: [{ id: 'player-van', x: 7, z: 0, name: 'Player van', owner: 'player', wreck: false, fuel: 1 }],
    salvage: [{ id: 'scrap-pile', x: 8, z: 0, amount: 2 }],
  });
  assert.deepEqual(targets.map((target) => target.id), ['yard-ground', 'shed-wall', 'generator', 'radio', 'player-van', 'scrap-pile']);
  assert.equal(targets.find((target) => target.id === 'player-van').provenance, 'player');

  const sim = await Sim.create(77);
  sim.send({ type: 'survey' });
  sim.step();
  assert.equal(sim.state.surveys.length, 1, 'survey action should create a persistent scan record');
  assert.ok(sim.state.surveys[0].findings.every((finding) => typeof finding.label === 'string' && Array.isArray(finding.details) && Array.isArray(finding.materials)));
  assert.ok(sim.state.surveys[0].findings.some((finding) => finding.label === 'Security camera' && finding.materials.length > 0), 'scan should reveal identifiable object and material details when in range');
  const saved = createSave(sim.state, '2026-12-08T16:00:00.000Z');
  const restored = parseSave(JSON.stringify(saved));
  assert.equal(SAVE_VERSION, 11);
  assert.equal(restored.state.surveys.length, 1, 'survey history should survive save parsing');
  assert.equal(restored.state.surveys[0].instrumentId, HAND_SCANNER.id);
  const legacyV10 = JSON.parse(JSON.stringify(saved));
  legacyV10.version = 10;
  delete legacyV10.state.jobs;
  const migratedV10 = parseSave(JSON.stringify(legacyV10));
  assert.ok(migratedV10, 'version 10 saves should migrate into the job-aware format');
  assert.deepEqual(migratedV10.state.jobs, [{ id: 'tomasz-recovery', status: 'available' }]);
  const legacyV9 = JSON.parse(JSON.stringify(saved));
  legacyV9.version = 9;
  delete legacyV9.state.player.inventory.cables;
  delete legacyV9.state.world.networkLinks;
  const migratedV9 = parseSave(JSON.stringify(legacyV9));
  assert.ok(migratedV9, 'version 9 saves should migrate into the cable-aware format');
  assert.equal(migratedV9.state.player.inventory.cables, 0);
  assert.deepEqual(migratedV9.state.world.networkLinks, []);
  const legacyV8 = JSON.parse(JSON.stringify(saved));
  legacyV8.version = 8;
  const migratedV8 = parseSave(JSON.stringify(legacyV8));
  assert.ok(migratedV8, 'version 8 saves should migrate with no deployed-radio state');
  const legacyV7 = JSON.parse(JSON.stringify(saved));
  legacyV7.version = 7;
  delete legacyV7.state.deviceAssemblies;
  const migratedV7 = parseSave(JSON.stringify(legacyV7));
  assert.ok(migratedV7, 'version 7 saves should migrate with an empty assembly list');
  assert.deepEqual(migratedV7.state.deviceAssemblies, []);
  const legacyV6 = JSON.parse(JSON.stringify(saved));
  legacyV6.version = 6;
  delete legacyV6.state.surveys;
  const migratedV6 = parseSave(JSON.stringify(legacyV6));
  assert.ok(migratedV6, 'version 6 saves should remain loadable');
  assert.deepEqual(migratedV6.state.surveys, [], 'version 6 saves should migrate with an empty survey history');
  const benchSim = await Sim.create(78);
  const deviceBench = benchSim.state.world.stations.find((station) => station.kind === 'deviceWorkbench');
  assert.ok(deviceBench, 'yard should contain a dedicated physical device assembly station');
  benchSim.state.player.x = deviceBench.x;
  benchSim.state.player.z = deviceBench.z;
  assert.ok(benchSim.hints().some((hint) => hint.text.includes('recovered-device assembly workbench')));
  benchSim.send({ type: 'interact' });
  benchSim.step();
  assert.equal(benchSim.consumeAssemblyWorkbenchRequest(), true, 'interacting at the physical station should request the assembly UI');
  assert.equal(benchSim.consumeAssemblyWorkbenchRequest(), false, 'the station UI request should be consumed only once');
  console.log('Survey checks passed: world indexing, range, detection, confidence, sorting, diagnostics, simulation action and save persistence.');
} finally {
  await server.close();
}
