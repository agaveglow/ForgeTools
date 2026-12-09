import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const { generateWorld } = await server.ssrLoadModule('/src/sim/world/generate.ts');
  const graft = generateWorld(41021);
  const moor = generateWorld(41021, [], 'moorland-depot');
  const moorAgain = generateWorld(41021, [], 'moorland-depot');
  const { getStartingLocations } = await server.ssrLoadModule('/src/sim/world/startLocations.ts');
  const { recruitSurvivor, updateRecruitedSurvivors, MAX_RECRUITED_SURVIVORS } = await server.ssrLoadModule('/src/sim/world/population.ts');
  const { foundSettlement, buildSettlementShelter, assignSurvivorToSettlement, transferSettlementSupplies, setSettlementResidentDuty, startSettlementWorkOrder, advanceSettlementWork, updateSettlementResidents } = await server.ssrLoadModule('/src/sim/world/settlements.ts');
  assert.equal(getStartingLocations('graft').length, 3, 'Graft exposes three starting sites');
  assert.equal(getStartingLocations('moorland-depot').length, 3, 'Moorland exposes three starting sites');
  for (const preference of ['resources', 'shelter', 'roads', 'infrastructure', 'people']) {
    const selected = generateWorld(41021, [], 'graft', `prefer-${preference}`);
    assert.ok(selected.startLocation, `preference ${preference} selects a valid start`);
    assert.deepEqual(selected.startLocation, generateWorld(41021, [], 'graft', `prefer-${preference}`).startLocation, `preference ${preference} is deterministic for a fixed seed`);
  }
  assert.equal(generateWorld(41021, [], 'graft', 'prefer-resources').startLocation.id, 'graft-yard', 'resource preference favours the highest-resource Graft start');
  assert.equal(generateWorld(41021, [], 'graft', 'prefer-people').startLocation.id, 'graft-market-edge', 'people preference favours the Graft market start');
  for (const mapId of ['graft', 'moorland-depot']) {
    const sites = getStartingLocations(mapId);
    for (const preference of ['resources', 'shelter', 'roads', 'infrastructure', 'people']) {
      const selected = generateWorld(41021, [], mapId, `prefer-${preference}`).startLocation;
      const bestFactor = Math.max(...sites.map((site) => site.factors[preference]));
      assert.equal(selected.factors[preference], bestFactor, `${mapId} ${preference} preference selects a site with the strongest available factor`);
      assert.equal(selected.id, generateWorld(41021, [], mapId, `prefer-${preference}`).startLocation.id, `${mapId} ${preference} preference remains deterministic`);
    }
  }
  assert.deepEqual(generateWorld(41021).startLocation, generateWorld(41021).startLocation, 'generator-selected starts are deterministic');
  const alternateStart = generateWorld(41021, [], 'graft', 'graft-east-road');
  assert.notDeepEqual(alternateStart.spawn, graft.spawn, 'changing the start does not silently retain the preset spawn');
  assert.deepEqual(alternateStart.objects, graft.objects, 'start selection does not change the seed-generated world objects');
  assert.equal(generateWorld(41021, [], 'graft', 'graft-east-road').startLocation.id, 'graft-east-road', 'manual Graft site selection is honoured');
  assert.equal(generateWorld(41021, [], 'moorland-depot', 'moor-wreck-yard').startLocation.id, 'moor-wreck-yard', 'manual Moorland site selection is honoured');

  assert.equal(graft.mapId, 'graft');
  assert.equal(graft.name, 'Garage Street, Graft');
  assert.equal(graft.generationVersion, 1);
  assert.equal(graft.startLocation.id, 'graft-yard');
  assert.deepEqual(graft.spawn, { x: graft.startLocation.x, z: graft.startLocation.z, rot: Math.PI });
  assert.equal(moor.mapId, 'moorland-depot');
  assert.equal(moor.name, 'Moorland Service Depot');
  assert.equal(moor.startLocation.id, 'moor-depot-yard');
  assert.notDeepEqual(moor.bounds, graft.bounds, 'map presets should have distinct world bounds');
  assert.notDeepEqual(moor.places.map((place) => place.id), graft.places.map((place) => place.id));
  assert.ok(moor.stations.some((station) => station.kind === 'deviceWorkbench'));
  assert.ok(moor.stations.some((station) => station.kind === 'electronicsBench'));
  assert.ok(moor.vehicles.some((vehicle) => vehicle.id === 'van' && vehicle.owner === 'player'));
  assert.ok(moor.vehicles.filter((vehicle) => vehicle.wreck).length >= 4);
  assert.ok(moor.salvage.length >= 4);
  assert.ok(moor.objects.length >= 6);
  for (const world of [graft, moor]) {
    const survivors = world.npcs.filter((npc) => npc.populationOrigin === 'generated');
    const groups = new Set(survivors.map((npc) => npc.groupId));
    assert.ok(survivors.length >= 4, 'each preset has generated survivor characters');
    assert.equal(groups.size, 4, 'survivors are distributed across four separate groups');
    assert.ok(survivors.every((npc) => npc.recruitmentStatus === 'unrecruited' && npc.groupId && npc.groupName), 'generated survivors retain recruitment and group metadata');
    assert.equal(world.places.filter((place) => place.id.startsWith('survivor-camp-')).length, 4, 'each group has a discoverable camp landmark');
  }
  const recruitmentWorld = generateWorld(41021);
  const recruitable = recruitmentWorld.npcs.find((npc) => npc.populationOrigin === 'generated');
  assert.ok(recruitable, 'generated population provides a recruitable survivor');
  const recruitPlayer = { x: recruitable.x, z: recruitable.z, rot: 0 };
  const recruited = recruitSurvivor(recruitmentWorld, recruitPlayer, recruitable.id);
  assert.equal(recruited.ok, true, 'nearby generated survivor can be recruited');
  assert.equal(recruitable.recruitmentStatus, 'recruited');
  assert.equal(recruitable.recruitmentOrder, 1, 'first recruited survivor receives first follow order');
  assert.equal(recruitSurvivor(recruitmentWorld, recruitPlayer, recruitable.id).ok, false, 'same survivor cannot be recruited twice');
  const oldPosition = { x: recruitable.x, z: recruitable.z };
  recruitPlayer.x += 12;
  updateRecruitedSurvivors(recruitmentWorld, recruitPlayer, 1);
  assert.notDeepEqual({ x: recruitable.x, z: recruitable.z }, oldPosition, 'recruited survivor follows the moving player');
  assert.ok(Math.hypot(recruitPlayer.x - recruitable.x, recruitPlayer.z - recruitable.z) < 4, 'follower catches up to the travelling group');
  for (let index = 1; index < MAX_RECRUITED_SURVIVORS; index++) {
    const extra = { ...recruitable, id: 'test-recruit-' + index, recruitmentStatus: 'unrecruited', recruitmentOrder: undefined };
    recruitmentWorld.npcs.push(extra);
    assert.equal(recruitSurvivor(recruitmentWorld, recruitPlayer, extra.id).ok, true, 'group accepts recruits until its capacity is reached');
  }
  const overflow = { ...recruitable, id: 'test-recruit-overflow', recruitmentStatus: 'unrecruited', recruitmentOrder: undefined };
  recruitmentWorld.npcs.push(overflow);
  assert.equal(recruitSurvivor(recruitmentWorld, recruitPlayer, overflow.id).ok, false, 'travelling group cannot exceed its capacity');
  assert.equal(overflow.recruitmentStatus, 'unrecruited', 'failed recruitment does not mutate survivor state');
  const tooFar = { ...recruitable, id: 'test-recruit-too-far', recruitmentStatus: 'unrecruited', recruitmentOrder: undefined, x: recruitPlayer.x + 20 };
  recruitmentWorld.npcs.push(tooFar);
  assert.equal(recruitSurvivor(recruitmentWorld, recruitPlayer, tooFar.id).ok, false, 'recruitment requires the player to be nearby');
  const settlementWorld = { seed: 41021, bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 }, plots: [], blocks: [], vehicles: [], places: [], npcs: [], settlements: [] };
  const settlementPlayer = { x: 0, z: 0, rot: 0, inventory: { timber: 30, scrap: 20, components: 0, fuel: 0, cables: 0 } };
  const firstCamp = foundSettlement(settlementWorld, settlementPlayer, 8, 'North Camp');
  assert.equal(firstCamp.ok, true, 'player can found a camp at a valid open site');
  const camp = firstCamp.settlement;
  assert.equal(settlementPlayer.inventory.timber, 22, 'camp founding consumes timber');
  assert.equal(settlementPlayer.inventory.scrap, 17, 'camp founding consumes scrap');
  assert.equal(camp.shelterCapacity, 0, 'an unbuilt camp has no resident capacity');
  assert.equal(assignSurvivorToSettlement(settlementWorld, settlementPlayer, camp.id, 'missing').ok, false, 'camp cannot accept residents without shelter');
  assert.equal(buildSettlementShelter(settlementWorld, settlementPlayer, camp.id).ok, true, 'player can build the first camp shelter');
  assert.equal(camp.shelterCapacity, 2, 'shelter grants two resident places');
  const campRecruit = { id: 'camp-recruit', name: 'Ari', role: 'Mechanic', x: 1, z: 0, rot: 0, color: 'sage', populationOrigin: 'generated', recruitmentStatus: 'recruited' };
  settlementWorld.npcs.push(campRecruit);
  const assignment = assignSurvivorToSettlement(settlementWorld, settlementPlayer, camp.id, campRecruit.id);
  assert.equal(assignment.ok, true, 'a travelling recruit can be assigned to the camp');
  assert.equal(campRecruit.recruitmentStatus, 'settled');
  assert.equal(campRecruit.settlementId, camp.id);
  assert.deepEqual(camp.residentIds, [campRecruit.id]);
  assert.equal(assignSurvivorToSettlement(settlementWorld, settlementPlayer, camp.id, campRecruit.id).ok, false, 'a settled survivor cannot be assigned twice');
  const secondRecruit = { ...campRecruit, id: 'second-recruit', recruitmentStatus: 'recruited', settlementId: undefined };
  settlementWorld.npcs.push(secondRecruit);
  assert.equal(assignSurvivorToSettlement(settlementWorld, settlementPlayer, camp.id, secondRecruit.id).ok, true, 'camp can take a second resident within capacity');
  const thirdRecruit = { ...campRecruit, id: 'third-recruit', recruitmentStatus: 'recruited', settlementId: undefined };
  settlementWorld.npcs.push(thirdRecruit);
  assert.equal(assignSurvivorToSettlement(settlementWorld, settlementPlayer, camp.id, thirdRecruit.id).ok, false, 'camp refuses residents beyond shelter capacity');
  assert.equal(foundSettlement(settlementWorld, settlementPlayer, 8, 'North Camp').ok, false, 'settlement claims cannot overlap');
  settlementPlayer.inventory.scrap = 12; settlementPlayer.inventory.timber = 18; settlementPlayer.inventory.components = 30; settlementPlayer.inventory.fuel = 20; settlementPlayer.inventory.cables = 20;
  const stored = transferSettlementSupplies(settlementWorld, settlementPlayer, camp.id, 'deposit');
  assert.equal(stored.ok, true, 'camp accepts carried resources into its shared stockpile');
  assert.equal(Object.values(camp.stores).reduce((sum, amount) => sum + amount, 0), camp.storageCapacity, 'stockpile enforces its shared capacity');
  assert.equal(settlementPlayer.inventory.scrap + settlementPlayer.inventory.timber + settlementPlayer.inventory.components, 0, 'deposit removes the stored resources from player inventory');
  assert.equal(transferSettlementSupplies(settlementWorld, settlementPlayer, camp.id, 'deposit').ok, false, 'full stockpile refuses further deposits');
  assert.equal(transferSettlementSupplies(settlementWorld, settlementPlayer, camp.id, 'withdraw').ok, true, 'player can retrieve stockpiled resources');
  assert.equal(Object.values(camp.stores).reduce((sum, amount) => sum + amount, 0), 0, 'withdraw empties the stockpile');
  assert.equal(setSettlementResidentDuty(settlementWorld, settlementPlayer, camp.id, campRecruit.id, 'mechanic').ok, true, 'resident can be assigned as mechanic');
  assert.equal(setSettlementResidentDuty(settlementWorld, settlementPlayer, camp.id, secondRecruit.id, 'mechanic').ok, false, 'camp has only one mechanic duty slot');
  assert.equal(setSettlementResidentDuty(settlementWorld, settlementPlayer, camp.id, secondRecruit.id, 'builder').ok, true, 'second resident can be assigned as builder');
  camp.stores.scrap = 7; camp.stores.timber = 16;
  assert.equal(startSettlementWorkOrder(settlementWorld, settlementPlayer, camp.id, 'fabricate_components').ok, true, 'mechanic can start component fabrication');
  advanceSettlementWork(settlementWorld, 3.5, 12);
  assert.equal(camp.stores.components, 0, 'fabrication does not finish early');
  advanceSettlementWork(settlementWorld, 0.5, 12);
  assert.equal(camp.stores.components, 1, 'mechanic fabricates one component after four in-game hours');
  assert.equal(camp.stores.scrap, 4, 'fabrication consumes three scrap per component');
  assert.equal(camp.workOrder, undefined, 'completed fabrication work order clears after producing one component');
  assert.equal(startSettlementWorkOrder(settlementWorld, settlementPlayer, camp.id, 'expand_storage').ok, true, 'builder can start a stockpile expansion');
  advanceSettlementWork(settlementWorld, 5.9, 12);
  assert.equal(camp.storageCapacity, 60, 'storage expansion does not complete early');
  advanceSettlementWork(settlementWorld, 0.2, 12);
  assert.equal(camp.storageCapacity, 90, 'builder increases stockpile capacity after six in-game hours');
  assert.equal(camp.workOrder, undefined, 'completed building work order is cleared');
  camp.stores.scrap = 3;
  assert.equal(startSettlementWorkOrder(settlementWorld, settlementPlayer, camp.id, 'fabricate_components').ok, true, 'mechanic can start another fabrication order');
  advanceSettlementWork(settlementWorld, 4, 22);
  assert.equal(camp.stores.components, 1, 'resident production pauses overnight');
  advanceSettlementWork(settlementWorld, 4, 12);
  assert.equal(camp.stores.components, 2, 'resident production resumes during daytime working hours');
  const mechanicBefore = { x: campRecruit.x, z: campRecruit.z };
  updateSettlementResidents(settlementWorld, 12, 1);
  assert.ok(campRecruit.x > camp.x + 4, 'mechanic moves to the daytime work area');
  updateSettlementResidents(settlementWorld, 22, 1);
  assert.ok(Math.abs(campRecruit.x - (camp.x - 2.5)) < 0.001, 'mechanic returns to the night rest area');
  assert.ok(Math.hypot(campRecruit.x - mechanicBefore.x, campRecruit.z - mechanicBefore.z) > 0, 'resident schedule changes their world position');
  const poorWorld = { ...settlementWorld, seed: 41022, settlements: [], places: [], npcs: [] };
  const poorPlayer = { ...settlementPlayer, inventory: { timber: 0, scrap: 0 } };
  assert.equal(foundSettlement(poorWorld, poorPlayer, 8, 'Poor Camp').ok, false, 'camp founding checks material costs');
  const populationFor = (seed) => generateWorld(seed).npcs.filter((npc) => npc.populationOrigin === 'generated').map((npc) => ({ id: npc.id, x: npc.x, z: npc.z, name: npc.name, groupId: npc.groupId }));
  assert.deepEqual(populationFor(41021), populationFor(41021), 'survivor distribution is deterministic for a world seed');
  assert.notDeepEqual(populationFor(41021), populationFor(41022), 'different seeds vary survivor placement and group composition');
  assert.ok(moor.objects.some((object) => object.archetypeId === 'networkRecorder'), 'Moorland includes a recoverable network recorder');
  const relaySwitch = moor.objects.find((object) => object.archetypeId === 'networkSwitch');
  const relayCamera = moor.objects.find((object) => object.archetypeId === 'securityCamera');
  assert.ok(relaySwitch?.deployedSwitch?.powered, 'Moorland includes a powered, deployed network switch');
  assert.ok(relayCamera && Math.hypot(relayCamera.x - relaySwitch.x, relayCamera.z - relaySwitch.z) <= relaySwitch.deployedSwitch.relayRangeMetres, 'Moorland relay camera is inside the switch bridge coverage');
  assert.deepEqual(
    moor.objects.map((object) => ({ id: object.id, condition: object.condition, components: object.components.map((part) => part.def) })),
    moorAgain.objects.map((object) => ({ id: object.id, condition: object.condition, components: object.components.map((part) => part.def) })),
    'the same map preset and seed must reproduce the same object state',
  );
  console.log('World map checks passed: presets, starting sites, seeded survivor groups, camp landmarks and deterministic population.');
} finally {
  await server.close();
}
