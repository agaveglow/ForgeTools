import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const [{ generateWorld }, { createInitialJobs, getJobOffer, acceptJob, evaluateJobs }, { Sim }, { createSave, parseSave }] = await Promise.all([
    server.ssrLoadModule('/src/sim/world/generate.ts'),
    server.ssrLoadModule('/src/sim/jobs.ts'),
    server.ssrLoadModule('/src/sim/sim.ts'),
    server.ssrLoadModule('/src/sim/save.ts'),
  ]);

  const world = generateWorld(90210);
  const initial = createInitialJobs(world);
  assert.deepEqual(initial, [{ id: 'tomasz-recovery', status: 'available' }]);
  assert.equal(getJobOffer(initial, 'nell')?.targetVehicleId, 'tomasz-cab');
  assert.equal(getJobOffer(initial, 'ada'), undefined, 'only the intended NPC offers the recovery contract');

  const active = acceptJob(initial, 'tomasz-recovery', 8.5);
  assert.equal(active[0].status, 'active');
  assert.equal(active[0].acceptedAtHours, 8.5);
  assert.equal(acceptJob(active, 'tomasz-recovery', 9), undefined, 'an accepted job cannot be accepted twice');

  const tow = { towing: 'van', towed: 'tomasz-cab', length: 4.5, tension: 1 };
  const outside = evaluateJobs(active, world, tow, 9);
  assert.equal(outside.completed.length, 0, 'the contract does not complete while the cab is outside the yard');
  assert.equal(outside.jobs[0].status, 'active');

  const yard = world.plots.find(plot => plot.id === 'player-plot');
  const cab = world.vehicles.find(vehicle => vehicle.id === 'tomasz-cab');
  cab.x = yard.x; cab.z = yard.z;
  const completed = evaluateJobs(active, world, tow, 9.25);
  assert.equal(completed.completed.length, 1);
  assert.equal(completed.jobs[0].status, 'completed');
  assert.equal(completed.jobs[0].completedAtHours, 9.25);
  assert.equal(evaluateJobs(completed.jobs, world, tow, 10).completed.length, 0, 'completed jobs do not pay out twice');

  const sim = await Sim.create(90210);
  assert.ok(sim.getJobOfferForNpc('nell'));
  assert.equal(sim.getJobOfferForNpc('ray'), undefined);
  assert.equal(sim.acceptJob('tomasz-recovery').ok, true);
  assert.equal(sim.getJobTracker().status, 'active');
  const saved = parseSave(JSON.stringify(createSave(sim.state)));
  assert.ok(saved);
  assert.deepEqual(saved.state.jobs, sim.state.jobs);

  const legacyV10 = JSON.parse(JSON.stringify(createSave({ ...sim.state, jobs: undefined })));
  legacyV10.version = 10;
  delete legacyV10.state.jobs;
  const migrated = parseSave(JSON.stringify(legacyV10));
  assert.ok(migrated, 'legacy v10 saves remain valid');
  assert.deepEqual(migrated.state.jobs, [{ id: 'tomasz-recovery', status: 'available' }]);

  console.log('Customer job checks passed: offer, acceptance, towing destination, single completion reward, save round-trip and v10 migration.');
} finally {
  await server.close();
}
