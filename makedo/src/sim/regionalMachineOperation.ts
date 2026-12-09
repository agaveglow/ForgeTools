import { regenerateRegionalTerrain, validateRegionalMachineAssembly, type RegionalTerrainRequest, type RegionalTerrainResult } from './regionalReconstruction';
import type { GameState } from './types';

export interface RegionalMachineOperationPreview {
  feasible: boolean;
  diagnostics: string[];
  assemblyId: string;
  operation: RegionalTerrainRequest;
  cellsToGenerate: number;
  cellsToReplace: number;
  cost: { scrap: number; components: number; generatorFuelHours: number };
}

export interface RegionalMachineOperationResult {
  ok: boolean;
  message: string;
  preview: RegionalMachineOperationPreview;
  terrain?: RegionalTerrainResult;
}

const MAX_PROTOTYPE_RADIUS = 12;
const FUEL_HOURS_PER_CELL = 0.05;

/**
 * Review a field reconstruction job without changing the save.
 * Costs are prototype gameplay units, not claimed electrical or industrial ratings.
 */
export function previewRegionalMachineOperation(
  state: GameState,
  assemblyId: string,
  operation: RegionalTerrainRequest,
): RegionalMachineOperationPreview {
  const diagnostics: string[] = [];
  const assembly = state.deviceAssemblies.find((item) => item.id === assemblyId);
  if (!assembly) diagnostics.push('The selected recovered-component assembly does not exist in this save.');
  else {
    const report = validateRegionalMachineAssembly(assembly);
    if (!report.readyForPrototype) diagnostics.push(...report.issues);
  }
  if (!Number.isFinite(operation.radius) || operation.radius > MAX_PROTOTYPE_RADIUS) {
    diagnostics.push(`Prototype operating radius is limited to ${MAX_PROTOTYPE_RADIUS} metres.`);
  }
  if (!state.generator.running) diagnostics.push('The yard generator must be running before the field machine can operate.');

  const terrain = regenerateRegionalTerrain(state.world, operation);
  if (!terrain.applied) diagnostics.push(...terrain.diagnostics);
  const cellsToGenerate = terrain.createdGroundIds.length;
  const cellsToReplace = terrain.replacedGroundIds.length;
  const cost = {
    scrap: cellsToGenerate,
    components: Math.ceil(cellsToGenerate / 4),
    generatorFuelHours: Math.round(cellsToGenerate * FUEL_HOURS_PER_CELL * 100) / 100,
  };
  const inventory = state.player.inventory;
  if (inventory.scrap < cost.scrap) diagnostics.push(`Insufficient scrap: need ${cost.scrap}, have ${inventory.scrap}.`);
  if (inventory.components < cost.components) diagnostics.push(`Insufficient components: need ${cost.components}, have ${inventory.components}.`);
  if (state.generator.fuelHours < cost.generatorFuelHours) {
    diagnostics.push(`Insufficient generator fuel: need ${cost.generatorFuelHours.toFixed(2)} in-game hours, have ${state.generator.fuelHours.toFixed(2)}.`);
  }
  return {
    feasible: diagnostics.length === 0,
    diagnostics,
    assemblyId,
    operation: { ...operation, centre: { ...operation.centre } },
    cellsToGenerate,
    cellsToReplace,
    cost,
  };
}

/**
 * Execute only after rechecking the current assembly, generator, inventory and
 * terrain. All checks happen before any state is changed, so failure is atomic.
 */
export function executeRegionalMachineOperation(
  state: GameState,
  assemblyId: string,
  operation: RegionalTerrainRequest,
): RegionalMachineOperationResult {
  const preview = previewRegionalMachineOperation(state, assemblyId, operation);
  if (!preview.feasible) {
    return { ok: false, message: preview.diagnostics.join(' '), preview };
  }
  const terrain = regenerateRegionalTerrain(state.world, operation);
  if (!terrain.applied || terrain.createdGroundIds.length !== preview.cellsToGenerate) {
    const failed = { ...preview, feasible: false, diagnostics: ['The terrain changed after preview. Review the operation again before executing.'] };
    return { ok: false, message: failed.diagnostics.join(' '), preview: failed };
  }

  state.player.inventory.scrap -= preview.cost.scrap;
  state.player.inventory.components -= preview.cost.components;
  state.generator.fuelHours = Math.max(0, Math.round((state.generator.fuelHours - preview.cost.generatorFuelHours) * 100) / 100);
  if (state.generator.fuelHours <= 0) state.generator.running = false;
  state.world = terrain.world;
  return {
    ok: true,
    message: `Regional terrain operation complete: ${terrain.createdGroundIds.length} cells generated and ${terrain.replacedGroundIds.length} generated cells replaced. Used ${preview.cost.scrap} scrap, ${preview.cost.components} components and ${preview.cost.generatorFuelHours.toFixed(2)} generator fuel hours.`,
    preview,
    terrain,
  };
}
