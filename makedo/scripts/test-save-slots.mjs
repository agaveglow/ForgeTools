import assert from 'node:assert/strict';
import { createServer } from 'vite';

class MemoryStorage {
  data = new Map();
  get length() { return this.data.size; }
  key(index) { return [...this.data.keys()][index] ?? null; }
  getItem(key) { return this.data.get(key) ?? null; }
  setItem(key, value) { this.data.set(key, value); }
  removeItem(key) { this.data.delete(key); }
}

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const { Sim } = await server.ssrLoadModule('/src/sim/sim.ts');
  const { createSave, parseSave } = await server.ssrLoadModule('/src/sim/save.ts');
  const { listSaveSlots, writeSaveSlot, readSaveSlot, renameSaveSlot, deleteSaveSlot } = await server.ssrLoadModule('/src/sim/saveSlots.ts');
  const storage = new MemoryStorage();
  const sim = await Sim.create(90210);
  sim.state.deviceAssemblies.push({
    id: 'persistent-assembly', name: 'Saved prototype',
    components: [{
      id: 'component-in-build', slot: 'receiver', def: 'receiver-board', name: 'Receiver board',
      material: 'circuit-board', interfaces: ['power.dc'], condition: 0.82, faults: [], recovered: true,
    }],
    connections: [], tests: [],
  });
  sim.state.world.modIds = ['base-pack', 'radio-pack'];
  const save = createSave(sim.state, '2026-12-08T12:00:00.000Z');

  const first = writeSaveSlot(storage, 'slot-a', 'First world', save);
  assert.equal(first.name, 'First world');
  assert.equal(first.seed, 90210);
  assert.deepEqual(first.modIds, ['base-pack', 'radio-pack'], 'slot metadata includes required mod IDs');
  assert.equal(first.mapId, 'graft', 'slot metadata includes the map preset');
  const legacySlot = JSON.parse(storage.getItem('makedo.slot.v1.slot-a'));
  delete legacySlot.metadata.modIds;
  delete legacySlot.metadata.mapId;
  storage.setItem('makedo.slot.v1.slot-a', JSON.stringify(legacySlot));
  assert.deepEqual(listSaveSlots(storage)[0].modIds, ['base-pack', 'radio-pack'], 'older slot metadata recovers mod IDs from its save payload');
  assert.equal(listSaveSlots(storage)[0].mapId, 'graft', 'older slot metadata recovers the map preset from its save payload');
  assert.equal(listSaveSlots(storage).length, 1);
  const loaded = readSaveSlot(storage, 'slot-a');
  assert.ok(loaded);
  assert.equal(loaded.state.world.seed, 90210);
  assert.deepEqual(loaded.state.world.modIds, ['base-pack', 'radio-pack'], 'world mod dependencies survive save/load');
  assert.equal(loaded.state.world.objects[0].id, 'yard-radio-001');
  assert.equal(loaded.state.deviceAssemblies[0].components[0].id, 'component-in-build', 'named saves preserve assembled component identities');

  // Portable export files contain a validated SaveFile, not the private slot wrapper.
  const exportedText = JSON.stringify(loaded);
  const imported = parseSave(exportedText);
  assert.ok(imported, 'an exported save should pass the same validation used by import');
  assert.equal(imported.state.world.seed, 90210);
  writeSaveSlot(storage, 'slot-imported', 'Imported world', imported);
  assert.equal(readSaveSlot(storage, 'slot-imported').state.world.seed, 90210, 'an imported save should become an independent named slot');
  assert.equal(parseSave('{not-json'), undefined, 'invalid import text must be rejected');
  const invalidModSave = structuredClone(loaded);
  invalidModSave.state.world.modIds = ['Bad ID'];
  assert.equal(parseSave(JSON.stringify(invalidModSave)), undefined, 'invalid world mod IDs must be rejected');
  const settlementSave = structuredClone(loaded);
  const survivor = settlementSave.state.world.npcs.find((npc) => npc.populationOrigin === 'generated');
  assert.ok(survivor, 'test world contains a generated survivor for settlement persistence');
  settlementSave.state.world.settlements = [{
    id: 'settlement:test:1', name: 'North Camp', x: 12, z: 18, radius: 12,
    tier: 'camp', foundedAtHours: 8, shelterBuilt: true, shelterCapacity: 2, residentIds: [survivor.id], stores: { scrap: 2, timber: 3, components: 1, fuel: 0, cables: 0 }, storageCapacity: 60,
  }];
  survivor.recruitmentStatus = 'settled';
  survivor.settlementId = 'settlement:test:1';
  survivor.settlementDuty = 'mechanic';
  settlementSave.state.world.settlements[0].workOrder = { kind: 'fabricate_components', progressHours: 1.5 };
  const parsedSettlement = parseSave(JSON.stringify(settlementSave));
  assert.ok(parsedSettlement, 'valid settlement and resident references survive save validation');
  assert.equal(parsedSettlement.state.world.settlements[0].residentIds[0], survivor.id);
  assert.equal(parsedSettlement.state.world.npcs.find((npc) => npc.id === survivor.id).settlementId, 'settlement:test:1');
  assert.equal(parsedSettlement.state.world.npcs.find((npc) => npc.id === survivor.id).settlementDuty, 'mechanic');
  assert.equal(parsedSettlement.state.world.settlements[0].workOrder.progressHours, 1.5, 'active work order progress persists across saves');
  const orphanedResident = structuredClone(settlementSave);
  orphanedResident.state.world.settlements[0].residentIds = [];
  assert.equal(parseSave(JSON.stringify(orphanedResident)), undefined, 'settled NPCs cannot load without a matching resident record');
  const duplicatedResident = structuredClone(settlementSave);
  duplicatedResident.state.world.settlements.push({ ...duplicatedResident.state.world.settlements[0], id: 'settlement:test:2', residentIds: [survivor.id] });
  assert.equal(parseSave(JSON.stringify(duplicatedResident)), undefined, 'a survivor cannot be assigned to two settlements');
  const missingSettlement = structuredClone(settlementSave);
  missingSettlement.state.world.settlements = [];
  assert.equal(parseSave(JSON.stringify(missingSettlement)), undefined, 'settled NPCs cannot reference a missing settlement');
  const invalidWorkOrder = structuredClone(settlementSave);
  invalidWorkOrder.state.world.settlements[0].workOrder.progressHours = 8;
  assert.equal(parseSave(JSON.stringify(invalidWorkOrder)), undefined, 'work order progress cannot exceed its task duration');
  const invalidStores = structuredClone(settlementSave);
  invalidStores.state.world.settlements[0].stores.scrap = 100;
  assert.equal(parseSave(JSON.stringify(invalidStores)), undefined, 'stockpiles cannot exceed their shared capacity');
    const invalidShelter = structuredClone(settlementSave);
  invalidShelter.state.world.settlements[0].shelterCapacity = 20;
  assert.equal(parseSave(JSON.stringify(invalidShelter)), undefined, 'shelter capacity must match its built state');
    const invalidMapSave = structuredClone(loaded);
  invalidMapSave.state.world.mapId = 'unknown-map';
  assert.equal(parseSave(JSON.stringify(invalidMapSave)), undefined, 'unknown map preset IDs must be rejected');
  const legacyModSave = structuredClone(loaded);
  delete legacyModSave.state.world.modIds;
  delete legacyModSave.state.world.mapId;
  const migratedModSave = parseSave(JSON.stringify(legacyModSave));
  assert.deepEqual(migratedModSave.state.world.modIds, [], 'older saves migrate to an empty mod dependency list');
  assert.deepEqual(migratedModSave.state.world.settlements, [], 'older saves migrate with no player-founded settlements');
  assert.equal(migratedModSave.state.world.mapId, 'graft', 'older saves migrate to the original Graft map preset');

  assert.equal(renameSaveSlot(storage, 'slot-a', 'Workshop world').name, 'Workshop world');
  assert.equal(listSaveSlots(storage)[0].name, 'Workshop world');
  const duplicate = writeSaveSlot(storage, 'slot-copy', 'Workshop world copy', loaded);
  assert.equal(duplicate.seed, 90210);
  assert.equal(listSaveSlots(storage).length, 3, 'the original, imported and copied slots should remain independent');
  assert.equal(deleteSaveSlot(storage, 'slot-copy'), true);
  assert.equal(deleteSaveSlot(storage, 'slot-imported'), true);
  assert.equal(deleteSaveSlot(storage, 'slot-a'), true);
  assert.equal(readSaveSlot(storage, 'slot-a'), undefined);
  assert.equal(deleteSaveSlot(storage, 'slot-a'), false);
  assert.throws(() => writeSaveSlot(storage, '../bad', 'Bad ID', save), /Invalid save slot ID/);
  assert.throws(() => writeSaveSlot(storage, 'slot-b', '   ', save), /Save slot name/);

  storage.setItem('makedo.slot.v1.broken', '{not-json');
  assert.equal(listSaveSlots(storage).length, 0, 'malformed slot data must not appear as a valid save');
  console.log('Save slot checks passed: create, list, load, metadata, per-world mod dependencies, legacy migration, rename, delete, ID/name validation and malformed-data rejection.');
} finally {
  await server.close();
}
