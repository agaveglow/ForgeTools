import type { DeviceAssembly } from './deviceAssembly';
import { toBuildInstance, validateDeviceAssembly } from './deviceAssembly';
import { runAssemblyBenchTests } from './assemblyBenchTests';
import { createRng } from './rng';
import type { Ground, World } from './types';

/**
 * Pure planning rules for player-programmed regional technology.
 * This module does not mutate the world. It produces a reviewable change set;
 * the simulation will later execute accepted plans as staged jobs.
 */

export type RegionalMode = 'survey' | 'restore' | 'reconstruct' | 'repurpose' | 'clear' | 'terraform';
export type RegionEntityKind = 'terrain' | 'building' | 'utility' | 'object' | 'resource';

export interface RegionEntity {
  id: string;
  kind: RegionEntityKind;
  x: number;
  z: number;
  /** Generated baseline, player-created, authored, or protected. */
  provenance: 'generated' | 'player' | 'authored' | 'protected';
  /** Whether the operation may move, modify or remove this entity. */
  protected?: boolean;
  /** Human-readable identity and inspection notes supplied by the world index. */
  label?: string;
  details?: string[];
  materials?: string[];
}

export interface RegionalMachine {
  maxRadius: number;
  powerCapacity: number;
  surveyResolution: number;
  controlStability: number;
  capabilities: RegionalMode[];
}

export interface RegionalProgram {
  mode: RegionalMode;
  center: { x: number; z: number };
  radius: number;
  targetProfile?: string;
  preservePlayerBuilds: boolean;
  preserveAuthored: boolean;
  requestedResolution: number;
  availablePower: number;
  availableMaterials: number;
}

export type PlannedChange =
  | { entityId: string; action: 'preserve'; reason: string }
  | { entityId: string; action: 'modify'; reason: string }
  | { entityId: string; action: 'remove'; reason: string };

export interface RegionalPlan {
  mode: RegionalMode;
  affectedEntityIds: string[];
  changes: PlannedChange[];
  estimatedPower: number;
  estimatedMaterials: number;
  estimatedWorkUnits: number;
  feasible: boolean;
  diagnostics: string[];
}

const MODES: RegionalMode[] = ['survey', 'restore', 'reconstruct', 'repurpose', 'clear', 'terraform'];

/** Build a deterministic preview. No world entities are changed by this function. */
export function planRegionalOperation(
  program: RegionalProgram,
  machine: RegionalMachine,
  entities: readonly RegionEntity[],
): RegionalPlan {
  const diagnostics: string[] = [];
  const changes: PlannedChange[] = [];
  const validNumber = (n: number) => Number.isFinite(n);
  if (!MODES.includes(program.mode)) diagnostics.push('Unknown operating mode.');
  if (!validNumber(program.center.x) || !validNumber(program.center.z)) diagnostics.push('A valid survey centre is required.');
  if (!validNumber(program.radius) || program.radius <= 0) diagnostics.push('Radius must be greater than zero.');
  if (!validNumber(machine.maxRadius) || machine.maxRadius <= 0 || program.radius > machine.maxRadius) diagnostics.push('Requested radius exceeds the machine operating envelope.');
  if (!machine.capabilities.includes(program.mode)) diagnostics.push(`Machine is not configured for ${program.mode} operations.`);
  if (!validNumber(program.requestedResolution) || program.requestedResolution <= 0 || program.requestedResolution < machine.surveyResolution) diagnostics.push('Requested resolution exceeds available survey accuracy.');
  if (!validNumber(program.availablePower) || program.availablePower < 0 || !validNumber(machine.powerCapacity) || program.availablePower > machine.powerCapacity) diagnostics.push('Available power exceeds machine capacity or is invalid.');
  if (!validNumber(program.availableMaterials) || program.availableMaterials < 0) diagnostics.push('Available material quantity is invalid.');
  if (['reconstruct', 'repurpose'].includes(program.mode) && !program.targetProfile?.trim()) diagnostics.push('A target profile is required for this operation.');

  const inside = entities.filter((entity) => Math.hypot(entity.x - program.center.x, entity.z - program.center.z) <= program.radius);
  for (const entity of inside) {
    const protectedByPolicy = entity.protected || entity.provenance === 'protected' ||
      (program.preservePlayerBuilds && entity.provenance === 'player') ||
      (program.preserveAuthored && entity.provenance === 'authored');
    if (protectedByPolicy) {
      changes.push({ entityId: entity.id, action: 'preserve', reason: entity.protected || entity.provenance === 'protected' ? 'Explicitly protected world element.' : 'Preservation rule.' });
      continue;
    }
    if (program.mode === 'survey') {
      changes.push({ entityId: entity.id, action: 'preserve', reason: 'Survey operations observe but do not alter the world.' });
    } else if (program.mode === 'clear') {
      changes.push({ entityId: entity.id, action: 'remove', reason: 'Selected by the clear-and-reclaim operation.' });
    } else {
      changes.push({ entityId: entity.id, action: 'modify', reason: `Selected for ${program.mode} operation.` });
    }
  }

  const modifiable = changes.filter((change) => change.action !== 'preserve').length;
  const area = Math.PI * Math.max(0, program.radius) ** 2;
  const estimatedWorkUnits = Math.ceil(area * (program.requestedResolution > 0 ? 1 / program.requestedResolution : 1) + modifiable * 3);
  const estimatedPower = Math.ceil(area * 0.8 + modifiable * 5);
  const estimatedMaterials = ['survey'].includes(program.mode) ? 0 : Math.ceil(area * 0.15 + modifiable * 2);
  if (program.availablePower < estimatedPower) diagnostics.push(`Insufficient power: estimated ${estimatedPower}, available ${Math.floor(program.availablePower)}.`);
  if (program.availableMaterials < estimatedMaterials) diagnostics.push(`Insufficient materials: estimated ${estimatedMaterials}, available ${Math.floor(program.availableMaterials)}.`);
  if (machine.controlStability < 0.5 && program.radius > machine.maxRadius * 0.5) diagnostics.push('Control stability is too low for reliable operation at this radius.');

  return {
    mode: program.mode,
    affectedEntityIds: inside.map((entity) => entity.id),
    changes,
    estimatedPower,
    estimatedMaterials,
    estimatedWorkUnits,
    feasible: diagnostics.length === 0,
    diagnostics,
  };
}


export interface RegionalMachineAssemblyCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface RegionalMachineAssemblyReport {
  readyForPrototype: boolean;
  checks: RegionalMachineAssemblyCheck[];
  issues: string[];
  availableInterfaces: string[];
}

/**
 * Validate a player-built reconstruction controller from recovered parts.
 * The interface requirements deliberately reuse interfaces already present in
 * salvageable computer and radio components. This is a structural prototype
 * check, not proof of field generation, power capacity, range or safe operation.
 */
export function validateRegionalMachineAssembly(assembly: DeviceAssembly): RegionalMachineAssemblyReport {
  const structuralIssues = validateDeviceAssembly(assembly);
  const bench = runAssemblyBenchTests(assembly);
  const build = toBuildInstance(assembly);
  const availableInterfaces = [...new Set(build.capabilities.filter((item) => item.available).map((item) => item.interface ?? item.capability))].sort();
  const required = [
    { id: 'regional-compute', label: 'Connected compute interface', interfaceId: 'compute.socket', detail: 'A recovered processor and compatible board must be connected.' },
    { id: 'regional-power', label: 'Connected DC power interface', interfaceId: 'power.dc', detail: 'A DC interface must be connected to a compatible power input.' },
    { id: 'regional-sensing', label: 'Connected signal interface', interfaceId: 'signal.receive', detail: 'A receiver interface must be connected to an RF input.' },
  ];
  const checks: RegionalMachineAssemblyCheck[] = required.map((item) => {
    const passed = availableInterfaces.includes(item.interfaceId);
    return { id: item.id, label: item.label, passed, detail: passed ? `${item.interfaceId} is present on a recovered, connected, fault-free component.` : item.detail };
  });
  const structuralPassed = structuralIssues.length === 0;
  checks.unshift({
    id: 'regional-structure',
    label: 'Connected assembly structure',
    passed: structuralPassed,
    detail: structuralPassed ? 'All recovered components form one connected assembly.' : structuralIssues.join(' '),
  });
  const inspection = bench.find((item) => item.id === 'bench-component-inspection');
  checks.push({
    id: 'regional-component-inspection',
    label: 'Component condition and fault inspection',
    passed: inspection?.passed ?? false,
    detail: inspection?.detail ?? 'Component inspection did not return a result.',
  });
  const issues = checks.filter((item) => !item.passed).map((item) => item.label + ': ' + item.detail);
  return { readyForPrototype: issues.length === 0, checks, issues, availableInterfaces };
}


export type RegionalTerrainProfile = 'moorland' | 'scrub' | 'industrial';

export interface RegionalTerrainRequest {
  /** Stable operation ID, reused to replace this operation's previous generated cells. */
  id: string;
  centre: { x: number; z: number };
  radius: number;
  profile: RegionalTerrainProfile;
  seed: number;
}

export interface RegionalTerrainResult {
  world: World;
  createdGroundIds: string[];
  replacedGroundIds: string[];
  diagnostics: string[];
  applied: boolean;
}

const REGIONAL_CELL_SIZE = 4;
const REGIONAL_GROUND_PREFIX = 'regional-ground:';

/**
 * Rebuild only terrain cells previously generated by this subsystem.
 * Existing map ground, authored blocks, player construction, stations,
 * vehicles, salvage and world objects are carried through untouched.
 *
 * This is the first terrain kernel, not yet a powered in-world machine action:
 * caller-side machine validation, staged work and resource consumption remain
 * separate integration steps.
 */
export function regenerateRegionalTerrain(world: World, request: RegionalTerrainRequest): RegionalTerrainResult {
  const diagnostics: string[] = [];
  if (!/^[a-z0-9-]{1,48}$/i.test(request.id)) diagnostics.push('Operation ID must be 1–48 letters, numbers or hyphens.');
  if (!Number.isFinite(request.centre.x) || !Number.isFinite(request.centre.z)) diagnostics.push('A valid region centre is required.');
  if (!Number.isFinite(request.radius) || request.radius < REGIONAL_CELL_SIZE * Math.SQRT2 / 2) diagnostics.push('Radius is too small to contain a complete terrain cell.');
  if (!Number.isInteger(request.seed) || request.seed < 0) diagnostics.push('A non-negative integer region seed is required.');
  const palettes: Record<RegionalTerrainProfile, Ground['color'][]> = {
    moorland: ['moor', 'grass', 'sage'],
    scrub: ['grass', 'moor', 'sage', 'gritstone'],
    industrial: ['tarmac', 'gritstone', 'slate', 'rust'],
  };
  if (!Object.prototype.hasOwnProperty.call(palettes, request.profile)) diagnostics.push('Unknown terrain profile.');
  if (diagnostics.length) return { world, createdGroundIds: [], replacedGroundIds: [], diagnostics, applied: false };

  const inside = (x: number, z: number) => Math.hypot(x - request.centre.x, z - request.centre.z) <= request.radius;
  // Remove generated cells whose footprint intersects the selected circle, not
  // only cells whose centre falls inside it. Otherwise a smaller/overlapping
  // regeneration can leave stale half-cells protruding into the rebuilt area.
  const footprintIntersectsRegion = (ground: Ground) => {
    const halfW = Math.max(0, ground.w) / 2;
    const halfD = Math.max(0, ground.d) / 2;
    const nearestX = Math.max(ground.x - halfW, Math.min(request.centre.x, ground.x + halfW));
    const nearestZ = Math.max(ground.z - halfD, Math.min(request.centre.z, ground.z + halfD));
    return inside(nearestX, nearestZ);
  };
  const replaced = world.ground.filter((ground) =>
    ground.regionalProvenance === 'generated' &&
    (ground.id.startsWith(`${REGIONAL_GROUND_PREFIX}${request.id}:`) ||
      (ground.id.startsWith(REGIONAL_GROUND_PREFIX) && footprintIntersectsRegion(ground))));
  const retained = world.ground.filter((ground) => !replaced.some((item) => item.id === ground.id));
  const rng = createRng((world.seed ^ request.seed ^ 0x5245474e) >>> 0);
  const minX = Math.floor((request.centre.x - request.radius) / REGIONAL_CELL_SIZE);
  const maxX = Math.ceil((request.centre.x + request.radius) / REGIONAL_CELL_SIZE);
  const minZ = Math.floor((request.centre.z - request.radius) / REGIONAL_CELL_SIZE);
  const maxZ = Math.ceil((request.centre.z + request.radius) / REGIONAL_CELL_SIZE);
  const generated: Ground[] = [];
  const palette = palettes[request.profile];
  for (let gx = minX; gx < maxX; gx++) {
    for (let gz = minZ; gz < maxZ; gz++) {
      const x0 = gx * REGIONAL_CELL_SIZE;
      const z0 = gz * REGIONAL_CELL_SIZE;
      const x = x0 + REGIONAL_CELL_SIZE / 2;
      const z = z0 + REGIONAL_CELL_SIZE / 2;
      // Keep every generated square wholly inside the requested circular boundary.
      const corners = [[x0, z0], [x0 + REGIONAL_CELL_SIZE, z0], [x0, z0 + REGIONAL_CELL_SIZE], [x0 + REGIONAL_CELL_SIZE, z0 + REGIONAL_CELL_SIZE]];
      if (!corners.every(([cx, cz]) => inside(cx, cz))) continue;
      generated.push({
        id: `${REGIONAL_GROUND_PREFIX}${request.id}:${gx}:${gz}`,
        x, z, w: REGIONAL_CELL_SIZE, d: REGIONAL_CELL_SIZE,
        color: rng.pick(palette), layer: 3, regionalProvenance: 'generated',
      });
    }
  }
  if (!generated.length) {
    diagnostics.push('No complete terrain cells fit inside the requested radius.');
    return { world, createdGroundIds: [], replacedGroundIds: [], diagnostics, applied: false };
  }
  const worldResult: World = { ...world, ground: [...retained, ...generated] };
  return {
    world: worldResult,
    createdGroundIds: generated.map((ground) => ground.id),
    replacedGroundIds: replaced.map((ground) => ground.id),
    diagnostics,
    applied: true,
  };
}
