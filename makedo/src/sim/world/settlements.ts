import type { PlayerState, Settlement, World } from '../types';
export const MAX_SETTLEMENTS = 8;
export const CAMP_RADIUS = 12;
export const CAMP_COST = { timber: 8, scrap: 3 } as const;
export const SHELTER_COST = { timber: 5, scrap: 2 } as const;
export const CAMP_SHELTER_CAPACITY = 2;
export const CAMP_STORAGE_CAPACITY = 60;
const STORED_RESOURCES = ['scrap', 'timber', 'components', 'fuel', 'cables'] as const;
export type SettlementResult = { ok: true; message: string; settlement: Settlement } | { ok: false; message: string };
export function foundSettlement(world: World, player: PlayerState, clock: number, requestedName: string): SettlementResult {
  const name = requestedName.trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 32) return { ok: false, message: 'Camp names must be between 2 and 32 characters.' };
  world.settlements ??= [];
  if (world.settlements.length >= MAX_SETTLEMENTS) return { ok: false, message: 'This world has reached its current limit of ' + MAX_SETTLEMENTS + ' player settlements.' };
  if (player.inventory.timber < CAMP_COST.timber || player.inventory.scrap < CAMP_COST.scrap) return { ok: false, message: 'Founding a camp requires ' + CAMP_COST.timber + ' timber and ' + CAMP_COST.scrap + ' scrap.' };
  const { x, z } = player;
  if (x - CAMP_RADIUS < world.bounds.minX || x + CAMP_RADIUS > world.bounds.maxX || z - CAMP_RADIUS < world.bounds.minZ || z + CAMP_RADIUS > world.bounds.maxZ) return { ok: false, message: 'There is not enough room before the world boundary to claim this site.' };
  if (world.settlements.some((site) => Math.hypot(site.x - x, site.z - z) < site.radius + CAMP_RADIUS + 4)) return { ok: false, message: 'This camp would overlap another settlement claim.' };
  const occupiedPlot = world.plots.some((plot) => { const dx = Math.max(Math.abs(x - plot.x) - plot.w / 2, 0), dz = Math.max(Math.abs(z - plot.z) - plot.d / 2, 0); return Math.hypot(dx, dz) < CAMP_RADIUS + 2; });
  if (occupiedPlot) return { ok: false, message: 'This site overlaps an existing property or community plot.' };
  if (world.blocks.some((block) => block.solid !== false && block.shape !== 'hill' && Math.hypot(block.x - x, block.z - z) < CAMP_RADIUS * 0.35 + Math.hypot(block.w, block.d) * 0.5)) return { ok: false, message: 'Clear nearby structures before claiming this site.' };
  if (world.vehicles.some((vehicle) => Math.hypot(vehicle.x - x, vehicle.z - z) < CAMP_RADIUS * 0.45 + 3)) return { ok: false, message: 'Move away from vehicles and wrecks before founding a camp.' };
  let sequence = 1, id = '';
  do { id = 'settlement:' + world.seed + ':' + sequence++; } while (world.settlements.some((site) => site.id === id));
  player.inventory.timber -= CAMP_COST.timber; player.inventory.scrap -= CAMP_COST.scrap;
  const settlement: Settlement = { id, name, x, z, radius: CAMP_RADIUS, tier: 'camp', foundedAtHours: clock, shelterBuilt: false, shelterCapacity: 0, residentIds: [], stores: { scrap: 0, timber: 0, components: 0, fuel: 0, cables: 0 }, storageCapacity: CAMP_STORAGE_CAPACITY };
  world.settlements.push(settlement); world.places.push({ id: 'place:' + id, name, x, z, w: CAMP_RADIUS * 2, d: CAMP_RADIUS * 2 });
  return { ok: true, settlement, message: name + ' founded. Build a shelter before assigning residents.' };
}
export function buildSettlementShelter(world: World, player: PlayerState, settlementId: string) {
  const settlement = world.settlements?.find((site) => site.id === settlementId);
  if (!settlement) return { ok: false as const, message: 'Settlement not found.' };
  if (Math.hypot(player.x - settlement.x, player.z - settlement.z) > settlement.radius + 4) return { ok: false as const, message: 'You need to be at the camp to build its shelter.' };
  if (settlement.shelterBuilt) return { ok: false as const, message: 'This camp already has a shelter.' };
  if (player.inventory.timber < SHELTER_COST.timber || player.inventory.scrap < SHELTER_COST.scrap) return { ok: false as const, message: 'A basic shelter requires ' + SHELTER_COST.timber + ' timber and ' + SHELTER_COST.scrap + ' scrap.' };
  player.inventory.timber -= SHELTER_COST.timber; player.inventory.scrap -= SHELTER_COST.scrap; settlement.shelterBuilt = true; settlement.shelterCapacity = CAMP_SHELTER_CAPACITY;
  return { ok: true as const, settlement, message: 'Basic shelter completed. The camp can now support ' + CAMP_SHELTER_CAPACITY + ' residents.' };
}
export function assignSurvivorToSettlement(world: World, player: PlayerState, settlementId: string, npcId: string) {
  const settlement = world.settlements?.find((site) => site.id === settlementId);
  if (!settlement) return { ok: false as const, message: 'Settlement not found.' };
  if (Math.hypot(player.x - settlement.x, player.z - settlement.z) > settlement.radius + 5) return { ok: false as const, message: 'Return to the camp before assigning residents.' };
  if (!settlement.shelterBuilt) return { ok: false as const, message: 'Build a shelter before assigning residents.' };
  if (settlement.residentIds.length >= settlement.shelterCapacity) return { ok: false as const, message: 'This camp has no spare shelter capacity.' };
  const npc = world.npcs.find((person) => person.id === npcId);
  if (!npc || npc.populationOrigin !== 'generated' || npc.recruitmentStatus !== 'recruited') return { ok: false as const, message: 'Only a survivor travelling with you can be assigned to this camp.' };
  if (Math.hypot(player.x - npc.x, player.z - npc.z) > 5.5) return { ok: false as const, message: 'Wait for ' + npc.name + ' to catch up before assigning them.' };
  if (world.settlements?.some((site) => site.residentIds.includes(npcId))) return { ok: false as const, message: 'This survivor is already assigned to a settlement.' };
  const slot = settlement.residentIds.length; settlement.residentIds.push(npcId); npc.recruitmentStatus = 'settled'; npc.settlementId = settlement.id; npc.recruitmentOrder = undefined;
  const angle = slot * Math.PI * 2 / Math.max(1, settlement.shelterCapacity);
  npc.x = settlement.x + Math.cos(angle) * 2.5; npc.z = settlement.z + Math.sin(angle) * 2.5; npc.rot = Math.atan2(settlement.x - npc.x, settlement.z - npc.z);
  return { ok: true as const, settlement, npc, message: npc.name + ' is now a resident of ' + settlement.name + '. ' + settlement.residentIds.length + '/' + settlement.shelterCapacity + ' beds occupied.' };
}


/** Transfer all carried basic resources to or from a camp's shared stockpile. */
export function transferSettlementSupplies(world: World, player: PlayerState, settlementId: string, direction: 'deposit' | 'withdraw') {
  const settlement = world.settlements?.find((site) => site.id === settlementId);
  if (!settlement) return { ok: false as const, message: 'Settlement not found.' };
  if (Math.hypot(player.x - settlement.x, player.z - settlement.z) > settlement.radius + 5) return { ok: false as const, message: 'You need to be at the camp to use its stockpile.' };
  let moved = 0;
  for (const kind of STORED_RESOURCES) {
    if (direction === 'deposit') {
      const total = STORED_RESOURCES.reduce((sum, resource) => sum + settlement.stores[resource], 0);
      const amount = Math.min(player.inventory[kind], Math.max(0, settlement.storageCapacity - total));
      if (amount > 0) { player.inventory[kind] -= amount; settlement.stores[kind] += amount; moved += amount; }
    } else {
      const amount = settlement.stores[kind];
      if (amount > 0) { settlement.stores[kind] = 0; player.inventory[kind] += amount; moved += amount; }
    }
  }
  if (!moved) return { ok: false as const, message: direction === 'deposit' ? 'No carried materials can fit in this stockpile.' : 'The camp stockpile is empty.' };
  return { ok: true as const, settlement, moved, message: direction === 'deposit' ? 'Stored ' + moved + ' resource units at ' + settlement.name + '.' : 'Retrieved ' + moved + ' resource units from ' + settlement.name + '.' };
}


export type SettlementDuty = 'idle' | 'mechanic' | 'builder';
export type SettlementWorkKind = 'fabricate_components' | 'expand_storage';

export function setSettlementResidentDuty(world: World, player: PlayerState, settlementId: string, npcId: string, duty: SettlementDuty) {
  const settlement = world.settlements?.find((site) => site.id === settlementId);
  if (!settlement) return { ok: false as const, message: 'Settlement not found.' };
  if (Math.hypot(player.x - settlement.x, player.z - settlement.z) > settlement.radius + 5) return { ok: false as const, message: 'You need to be at the camp to change resident duties.' };
  const npc = world.npcs.find((person) => person.id === npcId);
  if (!npc || npc.recruitmentStatus !== 'settled' || npc.settlementId !== settlement.id || !settlement.residentIds.includes(npc.id)) return { ok: false as const, message: 'That person is not a resident of this camp.' };
  if (!['idle', 'mechanic', 'builder'].includes(duty)) return { ok: false as const, message: 'Unknown camp duty.' };
  if (duty !== 'idle' && settlement.residentIds.some((id) => id !== npcId && world.npcs.find((person) => person.id === id)?.settlementDuty === duty)) return { ok: false as const, message: 'This camp already has a ' + duty + '.' };
  npc.settlementDuty = duty;
  return { ok: true as const, npc, message: npc.name + ' assigned to ' + duty + '.' };
}

export function startSettlementWorkOrder(world: World, player: PlayerState, settlementId: string, kind: SettlementWorkKind) {
  const settlement = world.settlements?.find((site) => site.id === settlementId);
  if (!settlement) return { ok: false as const, message: 'Settlement not found.' };
  if (Math.hypot(player.x - settlement.x, player.z - settlement.z) > settlement.radius + 5) return { ok: false as const, message: 'You need to be at the camp to start a work order.' };
  if (settlement.workOrder) return { ok: false as const, message: 'This camp already has an active work order.' };
  const requiredDuty = kind === 'fabricate_components' ? 'mechanic' : 'builder';
  if (!settlement.residentIds.some((id) => world.npcs.find((npc) => npc.id === id)?.settlementDuty === requiredDuty)) return { ok: false as const, message: 'Assign a resident as ' + requiredDuty + ' before starting this work order.' };
  if (kind === 'fabricate_components') {
    if (settlement.stores.scrap < 3) return { ok: false as const, message: 'Component fabrication requires 3 scrap in the camp stockpile.' };
    settlement.workOrder = { kind, progressHours: 0 };
    return { ok: true as const, message: 'Mechanic started component fabrication. Each component takes 4 in-game hours and 3 scrap.' };
  }
  if (settlement.storageCapacity >= 120) return { ok: false as const, message: 'This camp has reached its maximum stockpile expansion.' };
  if (settlement.stores.timber < 8 || settlement.stores.scrap < 4) return { ok: false as const, message: 'Storage expansion requires 8 timber and 4 scrap in the camp stockpile.' };
  settlement.stores.timber -= 8; settlement.stores.scrap -= 4;
  settlement.workOrder = { kind, progressHours: 0 };
  return { ok: true as const, message: 'Builder started the storage extension. It will add 30 storage capacity after 6 in-game hours.' };
}

export function advanceSettlementWork(world: World, gameHours: number, hourOfDay = 12) {
  if (!Number.isFinite(gameHours) || gameHours <= 0 || hourOfDay < 8 || hourOfDay >= 18) return;
  for (const settlement of world.settlements ?? []) {
    const order = settlement.workOrder;
    if (!order) continue;
    const requiredDuty = order.kind === 'fabricate_components' ? 'mechanic' : 'builder';
    if (!settlement.residentIds.some((id) => world.npcs.find((npc) => npc.id === id)?.settlementDuty === requiredDuty)) continue;
    order.progressHours += gameHours;
    if (order.kind === 'fabricate_components' && order.progressHours >= 4) {
      const stored = Object.values(settlement.stores).reduce((sum, amount) => sum + amount, 0);
      if (settlement.stores.scrap < 3 || stored >= settlement.storageCapacity) { order.progressHours = 4; continue; }
      settlement.stores.scrap -= 3;
      settlement.stores.components += 1;
      settlement.workOrder = undefined;
    } else if (order.kind === 'expand_storage' && order.progressHours >= 6) {
      settlement.storageCapacity = Math.min(120, settlement.storageCapacity + 30);
      settlement.workOrder = undefined;
    }
  }
}


/** Move camp residents between their daytime work positions and night rest areas. */
export function updateSettlementResidents(world: World, hourOfDay: number, dt: number) {
  if (!Number.isFinite(dt) || dt <= 0) return;
  const working = hourOfDay >= 8 && hourOfDay < 18;
  const blend = Math.min(1, dt * 2.4);
  for (const settlement of world.settlements ?? []) {
    settlement.residentIds.forEach((id, index) => {
      const npc = world.npcs.find((person) => person.id === id);
      if (!npc) return;
      let targetX = settlement.x, targetZ = settlement.z;
      if (working && npc.settlementDuty === 'mechanic') { targetX += 5; targetZ -= 2.5; }
      else if (working && npc.settlementDuty === 'builder') { targetX -= 5; targetZ -= 2.5; }
      else if (working) { targetX += index === 0 ? -2.5 : 2.5; targetZ += 3.2; }
      else { targetX += index === 0 ? -2.5 : 2.5; targetZ += 4.2; }
      npc.x += (targetX - npc.x) * blend;
      npc.z += (targetZ - npc.z) * blend;
      const dx = targetX - npc.x, dz = targetZ - npc.z;
      if (Math.hypot(dx, dz) > 0.1) npc.rot = Math.atan2(dx, dz);
    });
  }
}
