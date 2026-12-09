/**
 * Survey instrument data model.
 *
 * Converts a local scan into durable, reviewable intelligence. The module is
 * deliberately independent of rendering and storage so scans can later be
 * issued by handheld tools, drones, vehicles or fixed survey arrays.
 */

import type { RegionEntity } from './regionalReconstruction';
import type { World } from './types';

export type SurveyFindingKind = 'terrain' | 'structure' | 'utility' | 'object' | 'resource';

export interface SurveyInstrument {
  id: string;
  range: number;
  resolution: number;
  detection: Partial<Record<SurveyFindingKind, number>>;
}

export interface SurveyRequest {
  id: string;
  instrumentId: string;
  centre: { x: number; z: number };
  radius: number;
  resolution: number;
  gameTime: number;
}

export interface SurveyFinding {
  entityId: string;
  kind: SurveyFindingKind;
  distance: number;
  confidence: number;
  detailLevel: 'trace' | 'outline' | 'identified' | 'detailed';
  label: string;
  details: string[];
  materials: string[];
}

export interface SurveyRecord {
  id: string;
  instrumentId: string;
  centre: { x: number; z: number };
  radius: number;
  resolution: number;
  surveyedAt: number;
  findings: SurveyFinding[];
  diagnostics: string[];
}

const AUTHORED_BLOCK_IDS = new Set([
  'dobsons', 'corn-exchange', 'cafe', 'hartleys', 'lean-to-roof', 'job-board', 'graft-sign',
]);

function blockProvenance(block: World['blocks'][number]): RegionEntity['provenance'] {
  if (block.construction || block.id.startsWith('player-build:')) return 'player';
  if (block.regionalProvenance) return block.regionalProvenance;
  if (AUTHORED_BLOCK_IDS.has(block.id)) return 'authored';
  // The existing maps are hand-authored. Unknown legacy blocks must never be
  // assumed disposable; future procedural builders must opt in explicitly.
  return 'authored';
}

/** Convert the current world snapshot into stable scan targets with safe edit provenance. */
export function createSurveyTargets(world: World): RegionEntity[] {
  const targets: RegionEntity[] = [];
  // The current Graft map is hand-authored. Treat its large ground patches as protected
  // landmarks until a terrain generator can explicitly mark regenerable terrain cells.
  for (const ground of world.ground) targets.push({ id: ground.id, kind: 'terrain', x: ground.x, z: ground.z, provenance: ground.regionalProvenance ?? 'authored', label: ground.id, details: [`Surface colour: ${ground.color}`, `Area: ${ground.w} × ${ground.d} m`] });
  for (const block of world.blocks) if (block.solid !== false) targets.push({ id: block.id, kind: 'building', x: block.x, z: block.z, provenance: blockProvenance(block), label: block.id, details: [`Dimensions: ${block.w} × ${block.h} × ${block.d} m`, `Surface colour: ${block.color}`] });
  for (const station of world.stations) targets.push({ id: station.id, kind: 'utility', x: station.x, z: station.z, provenance: 'authored', label: station.kind, details: [`Workshop station: ${station.kind}`] });
  for (const object of world.objects ?? []) targets.push({ id: object.id, kind: 'object', x: object.x, z: object.z, provenance: object.id.startsWith('mod-object:') ? 'generated' : 'authored', label: object.name, details: [object.family, `Condition: ${Math.round(object.condition * 100)}%`, ...object.damage, `${object.components.length} component instances`], materials: [...new Set(object.components.map((part) => part.material))] });
  for (const vehicle of world.vehicles) targets.push({ id: vehicle.id, kind: 'object', x: vehicle.x, z: vehicle.z, provenance: vehicle.owner === 'player' ? 'player' : 'authored', label: vehicle.name, details: [vehicle.wreck ? 'Wreck' : 'Vehicle', `Owner: ${vehicle.owner}`, `Fuel: ${vehicle.fuel.toFixed(1)} cans`] });
  for (const pile of world.salvage) if (!pile.depleted && pile.amount > 0) targets.push({ id: pile.id, kind: 'resource', x: pile.x, z: pile.z, provenance: 'generated', label: `${pile.kind} salvage`, details: [`${pile.amount} units remaining`] });
  return targets;
}

export const HAND_SCANNER: SurveyInstrument = {
  id: 'makedo-hand-scanner-mk1', range: 24, resolution: 1,
  detection: { terrain: 0.82, structure: 0.95, utility: 0.72, object: 0.9, resource: 0.58 },
};

const KIND_MAP: Record<RegionEntity['kind'], SurveyFindingKind> = {
  terrain: 'terrain',
  building: 'structure',
  utility: 'utility',
  object: 'object',
  resource: 'resource',
};

/** Create a stable scan result. This function never changes the surveyed world. */
export function performSurvey(
  request: SurveyRequest,
  instrument: SurveyInstrument,
  entities: readonly RegionEntity[],
): SurveyRecord {
  const diagnostics: string[] = [];
  if (!request.id?.trim()) diagnostics.push('A survey record ID is required.');
  if (!request.instrumentId || request.instrumentId !== instrument.id) diagnostics.push('Survey instrument identity does not match the request.');
  if (!Number.isFinite(request.centre.x) || !Number.isFinite(request.centre.z)) diagnostics.push('Survey centre must contain valid coordinates.');
  if (!Number.isFinite(request.radius) || request.radius <= 0 || request.radius > instrument.range) diagnostics.push('Requested radius is outside the instrument range.');
  if (!Number.isFinite(request.resolution) || request.resolution <= 0 || request.resolution < instrument.resolution) diagnostics.push('Requested resolution is finer than the instrument can provide.');
  if (!Number.isFinite(request.gameTime) || request.gameTime < 0) diagnostics.push('Survey time must be a non-negative game-time value.');

  const valid = diagnostics.length === 0;
  const findings: SurveyFinding[] = [];
  if (valid) {
    for (const entity of entities) {
      const distance = Math.hypot(entity.x - request.centre.x, entity.z - request.centre.z);
      if (distance > request.radius) continue;
      const kind = KIND_MAP[entity.kind];
      const capability = instrument.detection[kind] ?? 0;
      if (capability <= 0) continue;
      const distanceFactor = Math.max(0, 1 - distance / (request.radius * 1.35));
      const resolutionFactor = Math.min(1, instrument.resolution / request.resolution);
      const confidence = Math.round(Math.min(1, capability * distanceFactor * resolutionFactor) * 100) / 100;
      if (confidence < 0.15) continue;
      const detailLevel: SurveyFinding['detailLevel'] =
        confidence >= 0.85 ? 'detailed' : confidence >= 0.6 ? 'identified' : confidence >= 0.35 ? 'outline' : 'trace';
      findings.push({ entityId: entity.id, kind, distance: Math.round(distance * 100) / 100, confidence, detailLevel, label: entity.label ?? entity.id, details: entity.details ?? [], materials: entity.materials ?? [] });
    }
    findings.sort((a, b) => a.distance - b.distance || a.entityId.localeCompare(b.entityId));
  }

  return {
    id: request.id,
    instrumentId: instrument.id,
    centre: { ...request.centre },
    radius: Number.isFinite(request.radius) ? request.radius : 0,
    resolution: Number.isFinite(request.resolution) ? request.resolution : 0,
    surveyedAt: Number.isFinite(request.gameTime) ? request.gameTime : 0,
    findings,
    diagnostics,
  };
}
