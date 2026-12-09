import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const { planRegionalOperation, regenerateRegionalTerrain } = await server.ssrLoadModule('/src/sim/regionalReconstruction.ts');
  const { createSurveyTargets } = await server.ssrLoadModule('/src/sim/survey.ts');
  const { buildGarageStreet } = await server.ssrLoadModule('/src/sim/world/garageStreet.ts');
  const machine = { maxRadius: 20, powerCapacity: 2000, surveyResolution: 0.5, controlStability: 0.9, capabilities: ['survey', 'reconstruct', 'clear'] };
  const entities = [
    { id: 'old-shed', kind: 'building', x: 2, z: 1, provenance: 'generated' },
    { id: 'player-workshop', kind: 'building', x: 3, z: 2, provenance: 'player' },
    { id: 'story-gate', kind: 'object', x: 4, z: 2, provenance: 'authored' },
    { id: 'outside', kind: 'resource', x: 40, z: 40, provenance: 'generated' },
    { id: 'protected-cable', kind: 'utility', x: 1, z: 1, provenance: 'generated', protected: true },
  ];
  const base = { center: { x: 0, z: 0 }, radius: 10, preservePlayerBuilds: true, preserveAuthored: true, requestedResolution: 1, availablePower: 2000, availableMaterials: 1000 };

  const survey = planRegionalOperation({ ...base, mode: 'survey' }, machine, entities);
  assert.equal(survey.feasible, true);
  assert.ok(survey.changes.every((change) => change.action === 'preserve'));
  assert.ok(!survey.affectedEntityIds.includes('outside'));

  const rebuild = planRegionalOperation({ ...base, mode: 'reconstruct', targetProfile: 'light-industrial' }, machine, entities);
  assert.equal(rebuild.feasible, true);
  assert.equal(rebuild.changes.find((x) => x.entityId === 'old-shed').action, 'modify');
  assert.equal(rebuild.changes.find((x) => x.entityId === 'player-workshop').action, 'preserve');
  assert.equal(rebuild.changes.find((x) => x.entityId === 'story-gate').action, 'preserve');
  assert.equal(rebuild.changes.find((x) => x.entityId === 'protected-cable').action, 'preserve');

  const clear = planRegionalOperation({ ...base, mode: 'clear', preservePlayerBuilds: false, preserveAuthored: false }, machine, entities);
  assert.equal(clear.changes.find((x) => x.entityId === 'player-workshop').action, 'remove');
  assert.equal(clear.changes.find((x) => x.entityId === 'protected-cable').action, 'preserve');

  const authoredWorld = buildGarageStreet(551);
  authoredWorld.blocks.push(
    { id: 'player-build:test-wall', x: 0, z: 0, w: 1, h: 2, d: 0.2, color: 'teal' },
    { id: 'legacy-unclassified-wall', x: 1, z: 0, w: 1, h: 2, d: 0.2, color: 'teal' },
    { id: 'procedural-rock', x: 2, z: 0, w: 1, h: 1, d: 1, color: 'moor', regionalProvenance: 'generated' },
    { id: 'sealed-landmark', x: 3, z: 0, w: 1, h: 2, d: 0.2, color: 'gritstone', regionalProvenance: 'protected' },
  );
  authoredWorld.ground.push({ id: 'procedural-terrain-cell', x: 0, z: 0, w: 2, d: 2, color: 'moor', layer: 0, regionalProvenance: 'generated' });
  const indexed = createSurveyTargets(authoredWorld);
  assert.equal(indexed.find((entity) => entity.id === 'player-build:test-wall').provenance, 'player',
    'player construction must be protected from regional operations');
  assert.equal(indexed.find((entity) => entity.id === 'legacy-unclassified-wall').provenance, 'authored',
    'legacy and unclassified map blocks must default to authored, never disposable');
  assert.equal(indexed.find((entity) => entity.id === 'procedural-rock').provenance, 'generated',
    'only explicitly marked procedural blocks may be regenerated');
  assert.equal(indexed.find((entity) => entity.id === 'sealed-landmark').provenance, 'protected',
    'explicitly protected map blocks remain protected');
  assert.equal(indexed.find((entity) => entity.id === 'procedural-terrain-cell').provenance, 'generated',
    'terrain is regenerable only when its builder explicitly marks it generated');
  assert.equal(indexed.find((entity) => entity.id === 'cafe').provenance, 'authored',
    'named story landmarks must be protected from regional operations');
  assert.equal(indexed.find((entity) => entity.id === 'yard-radio-001').provenance, 'authored',
    'tutorial and authored world objects must be protected');
  assert.equal(indexed.find((entity) => entity.id === 'yard-workbench').provenance, 'authored',
    'fixed workshop stations must be protected');
  assert.equal(indexed.find((entity) => entity.id === 'salvage-timber-lean-to').provenance, 'generated',
    'generated salvage remains eligible for regional operations');
  assert.equal(indexed.find((entity) => entity.id === 'road').provenance, 'authored',
    'hand-authored ground patches must be preserved until terrain cells have explicit provenance');

  const impossible = planRegionalOperation({ ...base, mode: 'reconstruct', radius: 50, targetProfile: '', availablePower: 1, availableMaterials: 0 }, machine, entities);
  assert.equal(impossible.feasible, false);
  assert.ok(impossible.diagnostics.length >= 4);
  assert.equal(entities[0].x, 2, 'planning must not mutate world state');

  const terrainWorld = buildGarageStreet(551);
  terrainWorld.blocks.push({ id: 'player-build:terrain-test-wall', x: 2, z: 2, w: 1, h: 2, d: 0.2, color: 'teal' });
  terrainWorld.ground.push(
    { id: 'regional-ground:old:0:0', x: 2, z: 2, w: 4, d: 4, color: 'rust', layer: 3, regionalProvenance: 'generated' },
    { id: 'regional-ground:edge-overlap:0:0', x: 13, z: 0, w: 4, d: 4, color: 'rust', layer: 3, regionalProvenance: 'generated' },
    { id: 'regional-ground:outside:0:0', x: 50, z: 50, w: 4, d: 4, color: 'rust', layer: 3, regionalProvenance: 'generated' },
  );
  const terrainRequest = { id: 'yard-regeneration', centre: { x: 0, z: 0 }, radius: 12, profile: 'moorland', seed: 771 };
  const terrain = regenerateRegionalTerrain(terrainWorld, terrainRequest);
  assert.equal(terrain.applied, true, terrain.diagnostics.join(' '));
  assert.ok(terrain.createdGroundIds.length > 0, 'a valid region should create terrain cells');
  assert.ok(terrain.replacedGroundIds.includes('regional-ground:old:0:0'));
  assert.ok(terrain.replacedGroundIds.includes('regional-ground:edge-overlap:0:0'),
    'generated cells whose footprint overlaps the radius must be replaced even when their centre is outside');
  assert.ok(terrain.world.ground.some((ground) => ground.id === 'road'), 'authored road must remain');
  assert.ok(terrain.world.blocks.some((block) => block.id === 'player-build:terrain-test-wall'), 'player construction must remain');
  assert.ok(terrain.world.ground.some((ground) => ground.id === 'regional-ground:outside:0:0'), 'generated cells outside the radius must remain');
  for (const ground of terrain.world.ground.filter((item) => terrain.createdGroundIds.includes(item.id))) {
    for (const [cx, cz] of [[ground.x - ground.w / 2, ground.z - ground.d / 2], [ground.x + ground.w / 2, ground.z - ground.d / 2], [ground.x - ground.w / 2, ground.z + ground.d / 2], [ground.x + ground.w / 2, ground.z + ground.d / 2]]) {
      assert.ok(Math.hypot(cx, cz) <= terrainRequest.radius, 'generated terrain cells must stay within the selected radius');
    }
  }
  const rerun = regenerateRegionalTerrain(terrain.world, terrainRequest);
  assert.equal(rerun.applied, true);
  assert.deepEqual(rerun.replacedGroundIds.sort(), [...terrain.createdGroundIds].sort(), 'rerunning the same operation replaces its previous cells');
  assert.deepEqual(
    rerun.world.ground.filter((ground) => rerun.createdGroundIds.includes(ground.id)),
    terrain.world.ground.filter((ground) => terrain.createdGroundIds.includes(ground.id)),
    'same world and region seed must reproduce identical terrain cells',
  );
  const invalidTerrain = regenerateRegionalTerrain(terrainWorld, { ...terrainRequest, profile: 'unknown' });
  assert.equal(invalidTerrain.applied, false);
  assert.equal(invalidTerrain.world, terrainWorld, 'invalid operations must not return a changed world');
  console.log('Regional reconstruction checks passed: radius, capabilities, preview, provenance protection, costs, diagnostics and non-mutating plans.');
} finally {
  await server.close();
}
