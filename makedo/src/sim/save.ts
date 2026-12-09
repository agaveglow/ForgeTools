// Versioned save snapshots. Keep this module independent of the browser so the
// same format can be used by a future desktop build or hosted simulation.

import { MODULES, PARTS } from './data/modules';
import { newCircuitBoard } from './data/electronics';
import type { CircuitBoard, PartRef, RecoveredModule, GameState } from './types';
import type { ObjectComponentInstance, WorldObjectInstance } from './data/worldObjects';
import type { SurveyRecord } from './survey';
import type { DeviceAssembly, AssemblyConnection } from './deviceAssembly';
import { createInitialJobs } from './jobs';

export const SAVE_VERSION = 11;
export const SAVE_KEY = 'makedo.save.v11';
export const LEGACY_SAVE_KEYS = ['makedo.save.v10', 'makedo.save.v9', 'makedo.save.v8', 'makedo.save.v7', 'makedo.save.v6', 'makedo.save.v5', 'makedo.save.v4', 'makedo.save.v3'] as const;

export interface SaveFile {
  version: typeof SAVE_VERSION;
  savedAt: string;
  state: GameState;
}

/** Create a detached snapshot so later simulation steps cannot mutate the save. */
export function createSave(state: GameState, savedAt = new Date().toISOString()): SaveFile {
  return {
    version: SAVE_VERSION,
    savedAt,
    state: JSON.parse(JSON.stringify(state)) as GameState,
  };
}

/** Validate a carried small part before accepting it from browser storage. */
function isPartRef(value: unknown): value is PartRef {
  if (!value || typeof value !== 'object') return false;
  const part = value as Partial<PartRef>;
  if (typeof part.def !== 'string' || !Object.prototype.hasOwnProperty.call(PARTS, part.def)) return false;
  if (!Number.isFinite(part.condition) || part.condition! < 0 || part.condition! > 1) return false;
  if (part.charge !== undefined && (!Number.isFinite(part.charge) || part.charge < 0 || part.charge > 1)) return false;
  if (part.seized !== undefined && typeof part.seized !== 'boolean') return false;
  if (part.holed !== undefined && typeof part.holed !== 'boolean') return false;
  return true;
}

/** Validate a recovered major module, including its optional wheel position. */
function isRecoveredModule(value: unknown): value is RecoveredModule {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<RecoveredModule>;
  if (!item.ref || typeof item.ref !== 'object') return false;
  const ref = item.ref;
  if (typeof ref.def !== 'string' || !Object.prototype.hasOwnProperty.call(MODULES, ref.def)) return false;
  if (MODULES[ref.def as keyof typeof MODULES].slot === 'frame') return false;
  if (!Number.isFinite(ref.condition) || ref.condition! < 0 || ref.condition! > 1) return false;
  if (item.wheelIndex !== undefined && ![0, 1, 2, 3].includes(item.wheelIndex)) return false;
  return true;
}

/** Validate generated object/component instances before accepting a save. */
function isObjectComponent(value: unknown): value is ObjectComponentInstance {
  if (!value || typeof value !== 'object') return false;
  const part = value as Partial<ObjectComponentInstance>;
  return typeof part.id === 'string' && typeof part.slot === 'string' &&
    typeof part.def === 'string' && typeof part.name === 'string' &&
    typeof part.material === 'string' && Array.isArray(part.interfaces) &&
    part.interfaces.every((item) => typeof item === 'string') &&
    Number.isFinite(part.condition) && part.condition! >= 0 && part.condition! <= 1 &&
    Array.isArray(part.faults) && part.faults.every((item) => typeof item === 'string') &&
    typeof part.recovered === 'boolean';
}

function isAssemblyConnection(value: unknown): value is AssemblyConnection {
  if (!value || typeof value !== 'object') return false;
  const connection = value as Partial<AssemblyConnection>;
  const endpoint = (item: unknown): item is { componentId: string; interfaceId: string } =>
    !!item && typeof item === 'object' &&
    typeof (item as { componentId?: unknown }).componentId === 'string' &&
    typeof (item as { interfaceId?: unknown }).interfaceId === 'string';
  return typeof connection.id === 'string' && endpoint(connection.a) && endpoint(connection.b);
}

function isDeviceAssembly(value: unknown): value is DeviceAssembly {
  if (!value || typeof value !== 'object') return false;
  const assembly = value as Partial<DeviceAssembly>;
  return typeof assembly.id === 'string' && assembly.id.length > 0 &&
    typeof assembly.name === 'string' && assembly.name.length <= 48 &&
    Array.isArray(assembly.components) && assembly.components.every(isObjectComponent) &&
    Array.isArray(assembly.connections) && assembly.connections.every(isAssemblyConnection) &&
    Array.isArray(assembly.tests) && assembly.tests.every((test) =>
      !!test && typeof test === 'object' &&
      typeof test.id === 'string' && typeof test.label === 'string' &&
      typeof test.description === 'string' && typeof test.passed === 'boolean');
}

function isWorldObject(value: unknown): value is WorldObjectInstance {
  if (!value || typeof value !== 'object') return false;
  const object = value as Partial<WorldObjectInstance>;
  return typeof object.id === 'string' && typeof object.archetypeId === 'string' &&
    typeof object.name === 'string' && typeof object.family === 'string' &&
    Number.isFinite(object.x) && Number.isFinite(object.z) && Number.isFinite(object.y) &&
    !!object.dimensions && Number.isFinite(object.dimensions.width) &&
    Number.isFinite(object.dimensions.height) && Number.isFinite(object.dimensions.depth) &&
    Number.isFinite(object.condition) && object.condition! >= 0 && object.condition! <= 1 &&
    Array.isArray(object.damage) && object.damage.every((item) => typeof item === 'string') &&
    Array.isArray(object.components) && object.components.every(isObjectComponent) &&
    typeof object.opened === 'boolean' && typeof object.dismantled === 'boolean' &&
    ((object.deployedCamera === undefined || (() => {
      const c = object.deployedCamera;
      return !!c && Number.isFinite(c.yaw) && Math.abs(c.yaw) <= Math.PI * 100 &&
        (c.pitch === undefined || (Number.isFinite(c.pitch) && c.pitch >= -0.7 && c.pitch <= 0.5)) &&
        typeof c.powered === 'boolean' && !!c.battery && typeof c.battery.def === 'string' &&
        Object.prototype.hasOwnProperty.call(PARTS, c.battery.def) &&
        PARTS[c.battery.def as keyof typeof PARTS].slot === 'battery' &&
        Number.isFinite(c.battery.condition) && c.battery.condition >= 0 && c.battery.condition <= 1 &&
        Number.isFinite(c.battery.charge) && c.battery.charge >= 0 && c.battery.charge <= 1 &&
        Array.isArray(c.connections) && c.connections.every(isAssemblyConnection) &&
        ['offline', 'fault', 'online'].includes(c.state) &&
        Array.isArray(c.detectedTargets) && c.detectedTargets.length <= 100 &&
        c.detectedTargets.every((v) => typeof v === 'string' && v.length <= 80) &&
        Number.isInteger(c.detectionCount) && c.detectionCount === c.detectedTargets.length &&
        Number.isFinite(c.rangeMetres) && c.rangeMetres >= 1 && c.rangeMetres <= 40 &&
        Number.isFinite(c.fieldOfViewDegrees) && c.fieldOfViewDegrees >= 20 && c.fieldOfViewDegrees <= 160 &&
        (c.recordings === undefined || (Array.isArray(c.recordings) && c.recordings.length <= 32 && c.recordings.every((event) =>
          !!event && Number.isFinite(event.timeHours) && event.timeHours >= 0 && Array.isArray(event.targets) &&
          event.targets.length >= 1 && event.targets.length <= 20 && event.targets.every((target) => typeof target === 'string' && target.length <= 80))));
    })()) &&
    (object.deployedRecorder === undefined || (() => {
      const d=object.deployedRecorder;
      return !!d && typeof d.powered==='boolean' && !!d.battery && typeof d.battery.def==='string' &&
        Object.prototype.hasOwnProperty.call(PARTS,d.battery.def) && PARTS[d.battery.def as keyof typeof PARTS].slot==='battery' &&
        Number.isFinite(d.battery.condition) && d.battery.condition>=0 && d.battery.condition<=1 &&
        Number.isFinite(d.battery.charge) && d.battery.charge>=0 && d.battery.charge<=1 &&
        Array.isArray(d.connections) && d.connections.every(isAssemblyConnection) &&
        ['offline','fault','online'].includes(d.state) && Number.isFinite(d.networkRangeMetres) && d.networkRangeMetres>=5 && d.networkRangeMetres<=60 &&
        (d.recordings===undefined || (Array.isArray(d.recordings) && d.recordings.length<=128 && d.recordings.every(event=>!!event && typeof event.cameraId==='string' && event.cameraId.length<=120 && Number.isFinite(event.timeHours) && event.timeHours>=0 && Array.isArray(event.targets) && event.targets.length>=1 && event.targets.length<=20 && event.targets.every(target=>typeof target==='string'&&target.length<=80))));
    })()) &&
    (object.deployedSwitch === undefined || (() => {
      const sw=object.deployedSwitch;
      return !!sw && typeof sw.powered==='boolean' && ['offline','fault','online'].includes(sw.state) &&
        Number.isFinite(sw.relayRangeMetres) && sw.relayRangeMetres>=5 && sw.relayRangeMetres<=40 &&
        Number.isInteger(sw.portCount) && sw.portCount>=4 && sw.portCount<=48;
    })()) && (object.deployedRadio === undefined || (() => {
      const radio = object.deployedRadio;
      return !!radio && typeof radio === 'object' &&
        Number.isFinite(radio.frequencyMHz) && radio.frequencyMHz >= 87.5 && radio.frequencyMHz <= 108 &&
        Number.isFinite(radio.volume) && radio.volume >= 0 && radio.volume <= 1 &&
        typeof radio.powered === 'boolean' &&
        !!radio.battery && typeof radio.battery.def === 'string' &&
        Object.prototype.hasOwnProperty.call(PARTS, radio.battery.def) &&
        PARTS[radio.battery.def as keyof typeof PARTS].slot === 'battery' &&
        Number.isFinite(radio.battery.condition) && radio.battery.condition >= 0 && radio.battery.condition <= 1 &&
        Number.isFinite(radio.battery.charge) && radio.battery.charge >= 0 && radio.battery.charge <= 1 &&
        Array.isArray(radio.connections) && radio.connections.every(isAssemblyConnection) &&
        ['unpowered', 'incomplete', 'searching', 'weak-signal', 'receiving'].includes(radio.state) &&
        (radio.stationName === null || typeof radio.stationName === 'string') &&
        Number.isFinite(radio.signalQuality) && radio.signalQuality >= 0 && radio.signalQuality <= 1 &&
        Number.isFinite(radio.audioLevel) && radio.audioLevel >= 0 && radio.audioLevel <= 1;
    })()));
}

/** Validate the small, self-contained electronics project before loading it. */
function isSurveyRecord(value: unknown): value is SurveyRecord {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<SurveyRecord>;
  if (typeof record.id !== 'string' || typeof record.instrumentId !== 'string' || !record.centre ||
      !Number.isFinite(record.centre.x) || !Number.isFinite(record.centre.z) ||
      typeof record.radius !== 'number' || !Number.isFinite(record.radius) || record.radius <= 0 || typeof record.resolution !== 'number' || !Number.isFinite(record.resolution) || record.resolution <= 0 ||
      !Number.isFinite(record.surveyedAt) || !Array.isArray(record.findings) || !Array.isArray(record.diagnostics)) return false;
  if (!record.diagnostics.every((item) => typeof item === 'string')) return false;
  return record.findings.every((finding) => !!finding && typeof finding.entityId === 'string' &&
    ['terrain', 'structure', 'utility', 'object', 'resource'].includes(finding.kind) &&
    Number.isFinite(finding.distance) && finding.distance >= 0 && Number.isFinite(finding.confidence) &&
    finding.confidence >= 0 && finding.confidence <= 1 &&
    ['trace', 'outline', 'identified', 'detailed'].includes(finding.detailLevel) &&
    (finding.label === undefined || typeof finding.label === 'string') &&
    (finding.details === undefined || (Array.isArray(finding.details) && finding.details.every((item) => typeof item === 'string'))) &&
    (finding.materials === undefined || (Array.isArray(finding.materials) && finding.materials.every((item) => typeof item === 'string'))));
}
function isGeneratorState(value: unknown): value is GameState['generator'] {
  if (!value || typeof value !== 'object') return false;
  const generator = value as Partial<GameState['generator']>;
  return typeof generator.running === 'boolean' && Number.isFinite(generator.fuelHours) && generator.fuelHours! >= 0 && generator.fuelHours! <= 100 && (!generator.running || generator.fuelHours! > 0);
}

function isCircuitBoard(value: unknown): value is CircuitBoard {
  if (!value || typeof value !== 'object') return false;
  const board = value as Partial<CircuitBoard>;
  if (!Array.isArray(board.components) || board.components.length > 5 || !Array.isArray(board.connections) || board.connections.length > 5) return false;
  if (!Number.isInteger(board.sourceIndex) || !Number.isInteger(board.targetIndex)) return false;
  if (board.components.length && (board.sourceIndex! < 0 || board.sourceIndex! >= board.components.length || board.targetIndex! < 0 || board.targetIndex! >= board.components.length)) return false;
  const ids = new Set<string>();
  const kinds = new Set<string>();
  for (const part of board.components) {
    if (!part || typeof part.id !== 'string' || ids.has(part.id)) return false;
    if (!['battery', 'switch', 'fuse', 'resistor', 'led'].includes(part.kind) || kinds.has(part.kind)) return false;
    kinds.add(part.kind);
    if (!Number.isFinite(part.condition) || part.condition < 0 || part.condition > 1) return false;
    if (part.closed !== undefined && typeof part.closed !== 'boolean') return false;
    if (part.charge !== undefined && (!Number.isFinite(part.charge) || part.charge < 0 || part.charge > 1)) return false;
    if (part.resistanceOhms !== undefined && (!Number.isFinite(part.resistanceOhms) || part.resistanceOhms < 10 || part.resistanceOhms > 100000)) return false;
    ids.add(part.id);
  }
  const terminals = new Set<string>();
  for (const wire of board.connections) {
    if (!wire?.a || !wire?.b || !ids.has(wire.a.componentId) || !ids.has(wire.b.componentId)) return false;
    if (![0, 1].includes(wire.a.terminal) || ![0, 1].includes(wire.b.terminal)) return false;
    if (wire.a.componentId === wire.b.componentId) return false;
    const aKey = `${wire.a.componentId}:${wire.a.terminal}`;
    const bKey = `${wire.b.componentId}:${wire.b.terminal}`;
    if (terminals.has(aKey) || terminals.has(bKey)) return false;
    terminals.add(aKey);
    terminals.add(bKey);
  }
  if (board.lastTest && (!['incomplete', 'open', 'short', 'reversed', 'powered'].includes(board.lastTest.status) ||
      typeof board.lastTest.message !== 'string' || !Number.isFinite(board.lastTest.voltage) || board.lastTest.voltage < 0 ||
      !Number.isFinite(board.lastTest.testedAt))) return false;
  return true;
}

/** Parse and minimally validate untrusted save text before it reaches the sim. */
export function parseSave(raw: string): SaveFile | undefined {
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return undefined;

    const save = value as { version?: number; savedAt?: unknown; state?: unknown };
    const version = save.version;
    const state = save.state;
    if (version === undefined || ![3, 4, 5, 6, 7, 8, 9, 10, SAVE_VERSION].includes(version) || !state || typeof state !== 'object') return undefined;
    if (typeof save.savedAt !== 'string') return undefined;

    const candidate = state as GameState;
    if (!candidate.world || typeof candidate.world !== 'object') return undefined;
    if (!Number.isFinite(candidate.world.seed) || !Array.isArray(candidate.world.vehicles)) return undefined;
    if (!Array.isArray(candidate.world.blocks) || !Array.isArray(candidate.world.places)) return undefined;
    if (!Array.isArray(candidate.world.ground) || !Array.isArray(candidate.world.plots)) return undefined;
    if (!Array.isArray(candidate.world.stations) || !Array.isArray(candidate.world.npcs)) return undefined;
    if (!Array.isArray(candidate.world.salvage)) return undefined;
    for (const npc of candidate.world.npcs) {
      if (!npc || typeof npc.id !== 'string' || typeof npc.name !== 'string' || !Number.isFinite(npc.x) || !Number.isFinite(npc.z)) return undefined;
      if (npc.populationOrigin !== undefined && !['authored', 'generated'].includes(npc.populationOrigin)) return undefined;
      if (npc.recruitmentStatus !== undefined && !['unrecruited', 'recruited', 'settled'].includes(npc.recruitmentStatus)) return undefined;
      if (npc.settlementId !== undefined && (typeof npc.settlementId !== 'string' || !npc.settlementId)) return undefined;
      if (npc.settlementDuty !== undefined && !['idle', 'mechanic', 'builder'].includes(npc.settlementDuty)) return undefined;
      if (npc.recruitmentOrder !== undefined && (!Number.isInteger(npc.recruitmentOrder) || npc.recruitmentOrder < 1 || npc.recruitmentOrder > 4)) return undefined;
    }
    candidate.world.settlements ??= [];
    if (!Array.isArray(candidate.world.settlements) || candidate.world.settlements.length > 8) return undefined;
    const settlementIds = new Set<string>(), assignedResidents = new Set<string>();
    for (const settlement of candidate.world.settlements) {
      if (!settlement || typeof settlement.id !== 'string' || !settlement.id || settlementIds.has(settlement.id) || typeof settlement.name !== 'string' || settlement.name.trim().length < 2 || settlement.name.length > 32 || !Number.isFinite(settlement.x) || !Number.isFinite(settlement.z) || !Number.isFinite(settlement.radius) || settlement.radius < 5 || settlement.radius > 30 || settlement.tier !== 'camp' || !Number.isFinite(settlement.foundedAtHours) || settlement.foundedAtHours < 0 || typeof settlement.shelterBuilt !== 'boolean' || !Number.isInteger(settlement.shelterCapacity) || settlement.shelterCapacity !== (settlement.shelterBuilt ? 2 : 0) || !Array.isArray(settlement.residentIds) || settlement.residentIds.length > settlement.shelterCapacity || !settlement.stores || !Number.isInteger(settlement.storageCapacity) || ![60, 90, 120].includes(settlement.storageCapacity)) return undefined;
      const resourceKinds = ['scrap', 'timber', 'components', 'fuel', 'cables'] as const;
      if (resourceKinds.some((kind) => !Number.isInteger(settlement.stores[kind]) || settlement.stores[kind] < 0 || settlement.stores[kind] > settlement.storageCapacity) || resourceKinds.reduce((sum, kind) => sum + settlement.stores[kind], 0) > settlement.storageCapacity) return undefined;
      if (settlement.workOrder !== undefined && (!settlement.workOrder || !['fabricate_components', 'expand_storage'].includes(settlement.workOrder.kind) || !Number.isFinite(settlement.workOrder.progressHours) || settlement.workOrder.progressHours < 0 || settlement.workOrder.progressHours >= (settlement.workOrder.kind === 'fabricate_components' ? 4.001 : 6))) return undefined;
      settlementIds.add(settlement.id);
      for (const npcId of settlement.residentIds) {
        if (typeof npcId !== 'string' || assignedResidents.has(npcId)) return undefined;
        const npc = candidate.world.npcs.find((person) => person.id === npcId);
        if (!npc || npc.populationOrigin !== 'generated' || npc.recruitmentStatus !== 'settled' || npc.settlementId !== settlement.id) return undefined;
        assignedResidents.add(npcId);
      }
      if (settlement.workOrder) {
        const duty = settlement.workOrder.kind === 'fabricate_components' ? 'mechanic' : 'builder';
        if (!settlement.residentIds.some((id) => candidate.world.npcs.find((npc) => npc.id === id)?.settlementDuty === duty)) return undefined;
      }
    }
    for (const npc of candidate.world.npcs) {
      if (npc.recruitmentStatus === 'settled' && (!npc.settlementId || !assignedResidents.has(npc.id))) return undefined;
      if (npc.settlementId && (!settlementIds.has(npc.settlementId) || npc.recruitmentStatus !== 'settled')) return undefined;
    }
    // Older saves predate componentised world objects, recovered components and mod metadata.
    candidate.world.objects ??= [];
    candidate.world.networkLinks ??= [];
    if (!Array.isArray(candidate.world.networkLinks) || candidate.world.networkLinks.length > 256) return undefined;
    const usedNetworkPorts = new Set<string>();
    const networkLinkIds = new Set<string>();
    for (const link of candidate.world.networkLinks) {
      if (!link || typeof link.id !== 'string' || !link.id || networkLinkIds.has(link.id) || !link.a || !link.b ||
          typeof link.a.deviceId !== 'string' || typeof link.b.deviceId !== 'string' || link.a.deviceId === link.b.deviceId ||
          !Number.isInteger(link.a.port) || link.a.port < 1 || link.a.port > 48 ||
          !Number.isInteger(link.b.port) || link.b.port < 1 || link.b.port > 48 ||
          !Number.isFinite(link.lengthMetres) || link.lengthMetres < 1 || link.lengthMetres > 25 ||
          !Number.isFinite(link.condition) || link.condition < 0 || link.condition > 1) return undefined;
      const aPort = link.a.deviceId + ':' + link.a.port, bPort = link.b.deviceId + ':' + link.b.port;
      if (usedNetworkPorts.has(aPort) || usedNetworkPorts.has(bPort)) return undefined;
      const endpointPorts=(deviceId:string)=>{
        const device=candidate.world.objects.find(object=>object.id===deviceId);
        if(!device)return 0;
        return device.deployedSwitch?.portCount??(device.deployedCamera||device.deployedRecorder?1:0);
      };
      if(link.a.port>endpointPorts(link.a.deviceId)||link.b.port>endpointPorts(link.b.deviceId))return undefined;
      usedNetworkPorts.add(aPort); usedNetworkPorts.add(bPort); networkLinkIds.add(link.id);
    }
    candidate.world.mapId ??= 'graft';
    if (!['graft', 'moorland-depot'].includes(candidate.world.mapId)) return undefined;
    candidate.world.generationVersion ??= 1;
    if (!Number.isInteger(candidate.world.generationVersion) || candidate.world.generationVersion < 1 || candidate.world.generationVersion > 100) return undefined;
    if (candidate.world.startLocation !== undefined) {
      const start = candidate.world.startLocation;
      if (!start || typeof start.id !== 'string' || !start.id || typeof start.name !== 'string' || !start.name || !Number.isFinite(start.x) || !Number.isFinite(start.z) || !start.factors ||
          !['resources', 'shelter', 'roads', 'infrastructure', 'people'].every((key) => Number.isInteger(start.factors[key as keyof typeof start.factors]) && start.factors[key as keyof typeof start.factors] >= 1 && start.factors[key as keyof typeof start.factors] <= 5)) return undefined;
    }
    candidate.world.modIds ??= [];
    if (!Array.isArray(candidate.world.modIds) || candidate.world.modIds.length > 64 ||
        !candidate.world.modIds.every((id) => typeof id === 'string' && /^[a-z0-9][a-z0-9.-]{1,63}$/.test(id)) ||
        new Set(candidate.world.modIds).size !== candidate.world.modIds.length) return undefined;
    if (!Array.isArray(candidate.world.objects) || !candidate.world.objects.every(isWorldObject)) return undefined;
    if (!candidate.world.bounds || !candidate.world.spawn) return undefined;
    if (!candidate.player || !Number.isFinite(candidate.player.x) || !Number.isFinite(candidate.player.z)) return undefined;
    const inventory = candidate.player.inventory;
    if (version < 6) {
      if (inventory) inventory.fuel = 0;
      candidate.generator = { running: false, fuelHours: 0 };
    }
    if (inventory) { inventory.recoveredComponents ??= []; inventory.cables ??= 0; }
    if (!inventory || !Number.isFinite(inventory.cables) || inventory.cables < 0 || inventory.cables > 100 || !Number.isFinite(inventory.scrap) || inventory.scrap < 0 || !Number.isFinite(inventory.timber) || inventory.timber < 0 || !Number.isFinite(inventory.components) || inventory.components < 0 || !Number.isFinite(inventory.fuel) || inventory.fuel < 0 || !Array.isArray(inventory.parts) || !Array.isArray(inventory.recoveredComponents) || !inventory.recoveredComponents.every(isObjectComponent)) return undefined;
    if (!inventory.parts.every(isPartRef)) return undefined;
    // Version 3 predates recovered major modules; migrate it as an empty module bag.
    if (version === 3) inventory.modules = [];
    if (version < 5) candidate.circuit = newCircuitBoard();
    candidate.surveys ??= [];
    candidate.deviceAssemblies ??= [];
    candidate.jobs ??= createInitialJobs(candidate.world);
    if (!Array.isArray(candidate.jobs) || candidate.jobs.length > 64) return undefined;
    const jobIds = new Set<string>();
    for (const job of candidate.jobs) {
      if (!job || typeof job.id !== 'string' || !job.id || jobIds.has(job.id) ||
          !['available', 'active', 'completed'].includes(job.status) ||
          (job.acceptedAtHours !== undefined && (!Number.isFinite(job.acceptedAtHours) || job.acceptedAtHours < 0)) ||
          (job.completedAtHours !== undefined && (!Number.isFinite(job.completedAtHours) || job.completedAtHours < 0)) ||
          (job.status === 'active' && job.acceptedAtHours === undefined) ||
          (job.status === 'completed' && (job.acceptedAtHours === undefined || job.completedAtHours === undefined))) return undefined;
      jobIds.add(job.id);
    }
    if (!Array.isArray(candidate.deviceAssemblies) || candidate.deviceAssemblies.length > 100 || !candidate.deviceAssemblies.every(isDeviceAssembly)) return undefined;
    if (!Array.isArray(candidate.surveys) || candidate.surveys.length > 20 || !candidate.surveys.every(isSurveyRecord)) return undefined;
    // A physical component may exist in exactly one place: loose inventory or one assembly.
    const componentIds = new Set<string>();
    for (const component of inventory.recoveredComponents) {
      if (componentIds.has(component.id)) return undefined;
      componentIds.add(component.id);
    }
    const assemblyIds = new Set<string>();
    for (const assembly of candidate.deviceAssemblies) {
      if (assemblyIds.has(assembly.id)) return undefined;
      assemblyIds.add(assembly.id);
      const localIds = new Set(assembly.components.map((component) => component.id));
      if (localIds.size !== assembly.components.length) return undefined;
      for (const component of assembly.components) {
        if (componentIds.has(component.id)) return undefined;
        componentIds.add(component.id);
      }
      for (const connection of assembly.connections) {
        if (!localIds.has(connection.a.componentId) || !localIds.has(connection.b.componentId)) return undefined;
      }
    }
    if (!isCircuitBoard(candidate.circuit) || !isGeneratorState(candidate.generator)) return undefined;
    if (!Array.isArray(inventory.modules) || !inventory.modules.every(isRecoveredModule)) return undefined;
    if (!Number.isFinite(candidate.clock)) return undefined;

    return { version: SAVE_VERSION, savedAt: save.savedAt, state: candidate };
  } catch {
    return undefined;
  }
}
