import type { Block, ConstructionJoint, ConstructionSubcomponent, PaletteKey, World } from './types';

export type ConstructionPieceKind = 'timber-wall' | 'timber-floor' | 'timber-post' | 'scrap-panel';

export interface ConstructionPieceSpec {
  kind: ConstructionPieceKind;
  label: string;
  width: number;
  height: number;
  depth: number;
  color: PaletteKey;
  material: 'timber' | 'scrap';
  cost: number;
}

const SUBCOMPONENTS: Record<ConstructionPieceKind, Omit<ConstructionSubcomponent, 'condition'>[]> = {
  'timber-wall': [
    { id: 'frame', label: 'Timber frame', material: 'timber' },
    { id: 'cladding', label: 'Wall boards', material: 'timber' },
    { id: 'fixings', label: 'Nails and brackets', material: 'scrap' },
  ],
  'timber-floor': [
    { id: 'joists', label: 'Floor joists', material: 'timber' },
    { id: 'boards', label: 'Floor boards', material: 'timber' },
    { id: 'fixings', label: 'Joist fixings', material: 'scrap' },
  ],
  'timber-post': [
    { id: 'post', label: 'Support post', material: 'timber' },
    { id: 'base-fixing', label: 'Base fixing', material: 'scrap' },
  ],
  'scrap-panel': [
    { id: 'sheet', label: 'Salvaged metal sheet', material: 'scrap' },
    { id: 'mounts', label: 'Mounting brackets', material: 'scrap' },
  ],
};

export const CONSTRUCTION_PIECES: Record<ConstructionPieceKind, ConstructionPieceSpec> = {
  'timber-wall': { kind: 'timber-wall', label: 'Timber wall', width: 2.5, height: 2.4, depth: 0.18, color: 'moor', material: 'timber', cost: 3 },
  'timber-floor': { kind: 'timber-floor', label: 'Timber floor', width: 2.5, height: 0.16, depth: 2.5, color: 'sand', material: 'timber', cost: 4 },
  'timber-post': { kind: 'timber-post', label: 'Timber support', width: 0.18, height: 2.4, depth: 0.18, color: 'moor', material: 'timber', cost: 1 },
  'scrap-panel': { kind: 'scrap-panel', label: 'Salvaged metal panel', width: 2.5, height: 2.1, depth: 0.12, color: 'rust', material: 'scrap', cost: 3 },
};

export interface ConstructionCheck {
  ok: boolean;
  reason?: string;
}

/** Construct a persistent world block from a catalogue piece. Rotation is in radians. */
export function createConstructionBlock(id: string, kind: ConstructionPieceKind, x: number, z: number, rot: number): Block {
  const spec = CONSTRUCTION_PIECES[kind];
  return {
    id, x, z, y: 0, w: spec.width, h: spec.height, d: spec.depth,
    rot, color: spec.color, solid: kind !== 'timber-floor', roof: 'none',
    construction: { kind, condition: 100, connections: [], supported: true, components: SUBCOMPONENTS[kind].map((part) => ({ ...part, condition: 100 })) },
  };
}

type Point = { x: number; z: number };

function footprint(block: Block): Point[] {
  const angle = block.rot ?? 0;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [
    [-block.w / 2, -block.d / 2], [block.w / 2, -block.d / 2],
    [block.w / 2, block.d / 2], [-block.w / 2, block.d / 2],
  ].map(([lx, lz]) => ({ x: block.x + lx! * c + lz! * s, z: block.z - lx! * s + lz! * c }));
}

function project(points: Point[], axis: Point): [number, number] {
  const values = points.map((point) => point.x * axis.x + point.z * axis.z);
  return [Math.min(...values), Math.max(...values)];
}

/** Separating-axis test for two rotated rectangular footprints. */
function footprintsOverlap(a: Block, b: Block): boolean {
  const pa = footprint(a);
  const pb = footprint(b);
  for (const polygon of [pa, pb]) {
    for (let i = 0; i < polygon.length; i++) {
      const p = polygon[i]!;
      const q = polygon[(i + 1) % polygon.length]!;
      const edge = { x: q.x - p.x, z: q.z - p.z };
      const axis = { x: -edge.z, z: edge.x };
      const [amin, amax] = project(pa, axis);
      const [bmin, bmax] = project(pb, axis);
      if (amax <= bmin + 0.015 || bmax <= amin + 0.015) return false;
    }
  }
  return true;
}

function pointSegmentDistance(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / lengthSq));
  return Math.hypot(p.x - (a.x + t * dx), p.z - (a.z + t * dz));
}

function edgeDistance(a: Block, b: Block): number {
  const pa = footprint(a);
  const pb = footprint(b);
  let best = Infinity;
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      best = Math.min(best,
        pointSegmentDistance(pa[i]!, pb[j]!, pb[(j + 1) % 4]!),
        pointSegmentDistance(pb[j]!, pa[i]!, pa[(i + 1) % 4]!));
    }
  }
  return best;
}

/** Local collision solids for each installed construction subcomponent. Coordinates are relative to the block centre in X/Z and its bottom in Y. */
export interface ConstructionCollisionPart { componentId: string; x: number; y: number; z: number; w: number; h: number; d: number }

export function constructionCollisionParts(block: Block): ConstructionCollisionPart[] {
  const kind = constructionKindFromId(block.id);
  if (!kind || block.construction?.collapsed) return [];
  const state = block.construction;
  const installed = (id: string) => {
    const part = state?.components?.find((candidate) => candidate.id === id);
    return part?.installed !== false && (part?.condition ?? state?.condition ?? 100) > 0;
  };
  const parts: ConstructionCollisionPart[] = [];
  const add = (componentId: string, x: number, y: number, z: number, w: number, h: number, d: number) => {
    if (installed(componentId)) parts.push({ componentId, x, y, z, w, h, d });
  };
  const hw = block.w / 2;
  switch (kind) {
    case 'timber-wall': {
      // Cladding boards are individually collidable; the frame remains as narrow members when boards are stripped.
      for (const x of [-hw + 0.09, 0, hw - 0.09]) add('frame', x, block.h / 2, 0, 0.12, block.h, 0.12);
      add('frame', 0, 0.06, 0, block.w, 0.12, 0.14);
      add('frame', 0, block.h - 0.06, 0, block.w, 0.12, 0.14);
      for (let i = 0; i < 6; i++) add('cladding', 0, 0.2 + i * ((block.h - 0.4) / 5), 0, block.w - 0.08, 0.16, block.d);
      break;
    }
    case 'timber-floor':
      // Floors remain walkable surface geometry, not a ground-plane movement obstacle.
      break;
    case 'timber-post':
      add('post', 0, block.h / 2, 0, block.w * 0.72, block.h - 0.12, block.d * 0.72);
      break;
    case 'scrap-panel':
      add('sheet', 0, block.h / 2, 0, block.w, block.h, block.d * 0.65);
      for (const x of [-hw + 0.09, hw - 0.09]) add('mounts', x, block.h / 2, 0, 0.11, block.h, block.d);
      break;
  }
  return parts;
}

/** The installed members that physically transfer attachment forces between pieces. */
const minimumLoadBearingStrength = 20;

const structuralCore: Record<ConstructionPieceKind, string> = {
  'timber-wall': 'frame',
  'timber-floor': 'joists',
  'timber-post': 'post',
  'scrap-panel': 'sheet',
};

const connectionRoles: Record<ConstructionPieceKind, Record<string, 'structure' | 'fastener'>> = {
  'timber-wall': { frame: 'structure', fixings: 'fastener' },
  'timber-floor': { joists: 'structure', fixings: 'fastener' },
  'timber-post': { post: 'structure', 'base-fixing': 'fastener' },
  'scrap-panel': { sheet: 'structure', mounts: 'fastener' },
};

function memberReady(block: Block, componentId: string): boolean {
  if (block.construction?.collapsed) return false;
  const part = block.construction?.components?.find((candidate) => candidate.id === componentId);
  return part
    ? part.installed !== false && part.condition >= 20
    : (block.construction?.condition ?? 100) >= 20;
}

function jointMembers(block: Block, other: Block): Array<[string, string]> {
  const kind = constructionKindFromId(block.id);
  const otherKind = constructionKindFromId(other.id);
  if (!kind || !otherKind) return [];
  const roles = connectionRoles[kind];
  const otherRoles = connectionRoles[otherKind];
  const pairs: Array<[string, string]> = [];
  for (const [componentId, role] of Object.entries(roles)) {
    if (!memberReady(block, componentId)) continue;
    const matching = Object.entries(otherRoles).find(([otherId, otherRole]) =>
      otherRole === role && memberReady(other, otherId));
    if (matching) pairs.push([componentId, matching[0]]);
  }
  return pairs;
}

/** Rebuild member joints and propagate support through connected structural members. */
export function refreshConstructionConnections(blocks: Block[]): void {
  const built = blocks.filter((block) => constructionKindFromId(block.id));
  const connections = new Map<string, string[]>();
  const memberConnections = new Map<string, Record<string, string[]>>();
  const joints = new Map<string, ConstructionJoint[]>();
  for (const block of built) { memberConnections.set(block.id, {}); joints.set(block.id, []); }
  for (let i = 0; i < built.length; i++) {
    const block = built[i]!;
    for (let j = i + 1; j < built.length; j++) {
      const other = built[j]!;
      const blockBottom = block.y ?? 0;
      const otherBottom = other.y ?? 0;
      const verticalOverlap = Math.min(blockBottom + block.h, otherBottom + other.h) -
        Math.max(blockBottom, otherBottom);
      const verticalGap = Math.max(otherBottom - (blockBottom + block.h), blockBottom - (otherBottom + other.h), 0);
      const sideContact = verticalOverlap > 0.05 && edgeDistance(block, other) <= 0.24;
      const stackedContact = verticalGap <= 0.16 && footprintsOverlap(block, other);
      if (!sideContact && !stackedContact) continue;

      // Each real joint records which installed members meet across the interface.
      const pairs = jointMembers(block, other);
      const kind = constructionKindFromId(block.id)!;
      const otherKind = constructionKindFromId(other.id)!;
      const hasStructure = pairs.some(([id]) => connectionRoles[kind][id] === 'structure');
      const hasFastener = pairs.some(([id]) => connectionRoles[kind][id] === 'fastener');
      const contact = stackedContact ? 'stacked' : 'side';
      // A stacked bearing surface can transfer compression without mechanical fasteners.
      if (!hasStructure || (contact === 'side' && !hasFastener)) continue;
      const type: ConstructionJoint['type'] = contact === 'stacked'
        ? 'resting'
        : kind === 'scrap-panel' && otherKind === 'scrap-panel'
          ? 'bolted'
          : kind === 'timber-wall' && otherKind === 'timber-wall'
            ? 'nailed'
            : 'bracketed';
      const baseStrength = type === 'resting' ? 35 : type === 'nailed' ? 60 : type === 'bolted' ? 75 : 65;
      const memberConditions = pairs.flatMap(([leftId, rightId]) => {
        const leftPart = block.construction?.components?.find((part) => part.id === leftId);
        const rightPart = other.construction?.components?.find((part) => part.id === rightId);
        return [leftPart?.condition ?? block.construction?.condition ?? 100, rightPart?.condition ?? other.construction?.condition ?? 100];
      });
      const jointCondition = Math.min(...memberConditions);
      const jointId = [block.id, other.id].sort().join('<->');
      const jointData = (otherId: string, members: Array<{ local: string; remote: string }>): ConstructionJoint => ({
        id: jointId, otherId, type, condition: jointCondition,
        strength: Math.round(baseStrength * jointCondition / 100),
        loadBearing: Math.round(baseStrength * jointCondition / 100) >= minimumLoadBearingStrength,
        loadDemand: 0, overloaded: false,
        contact, members,
      });
      joints.get(block.id)!.push(jointData(other.id, pairs.map(([local, remote]) => ({ local, remote }))));
      joints.get(other.id)!.push(jointData(block.id, pairs.map(([local, remote]) => ({ local: remote, remote: local }))));
      const left = memberConnections.get(block.id)!;
      const right = memberConnections.get(other.id)!;
      for (const [leftId, rightId] of pairs) {
        const leftPeer = `${other.id}:${rightId}`;
        const rightPeer = `${block.id}:${leftId}`;
        left[leftId] = [...(left[leftId] ?? []), leftPeer];
        right[rightId] = [...(right[rightId] ?? []), rightPeer];
      }
      connections.set(block.id, [...(connections.get(block.id) ?? []), other.id]);
      connections.set(other.id, [...(connections.get(other.id) ?? []), block.id]);
    }
  }

  const supported = new Set<string>();
  const isSound = (block: Block) => {
    const kind = constructionKindFromId(block.id);
    if (!kind || block.construction?.collapsed || (block.construction?.condition ?? 100) < 20) return false;
    return memberReady(block, structuralCore[kind]);
  };
  // Each catalogue assembly contributes abstract load points to the support path.
  const loadPoints: Record<ConstructionPieceKind, number> = {
    'timber-wall': 2,
    'timber-floor': 3,
    'timber-post': 1,
    'scrap-panel': 1,
  };
  const byId = new Map(built.map((block) => [block.id, block]));
  const incomingLoad = new Map<string, number>();
  const supportEdges = new Map<string, string[]>();
  const roots = built.filter((block) => (block.y ?? 0) <= 0.05 && isSound(block));
  for (const block of roots) supported.add(block.id);

  // Work from the highest pieces down. A piece may share its load across every
  // sound bearing joint directly beneath it, rather than selecting one parent.
  const descending = [...built].sort((a, b) => (b.y ?? 0) - (a.y ?? 0) || a.id.localeCompare(b.id));
  for (const block of descending) {
    if (!isSound(block) || (block.y ?? 0) <= 0.05) continue;
    const kind = constructionKindFromId(block.id)!;
    const demand = loadPoints[kind] + (incomingLoad.get(block.id) ?? 0);
    const candidates = (joints.get(block.id) ?? []).flatMap((joint) => {
      const lower = byId.get(joint.otherId);
      if (!lower || !isSound(lower) || !joint.loadBearing) return [];
      const lowerBottom = lower.y ?? 0;
      const upperBottom = block.y ?? 0;
      const bearingGap = upperBottom - (lowerBottom + lower.h);
      const stackedBearing = joint.contact === 'stacked' && bearingGap >= -0.16 && bearingGap <= 0.16;
      // A sound side joint can brace a higher assembly into a grounded wall;
      // restricting support to stacked bearing surfaces leaves joined frames floating.
      const sideBracing = joint.contact === 'side';
      return lowerBottom < upperBottom - 0.05 && (stackedBearing || sideBracing)
        ? [{ joint, lower }]
        : [];
    });
    if (!candidates.length) continue;

    // Equal-share first, then redistribute any share that exceeds an individual
    // joint's rating across the remaining available supports.
    const allocations = new Map<string, number>();
    let active = [...candidates];
    let remaining = demand;
    while (active.length && remaining > 0.0001) {
      const share = remaining / active.length;
      const saturated = active.filter(({ joint }) => share > joint.strength);
      if (!saturated.length) {
        for (const { joint } of active) allocations.set(joint.id, share);
        remaining = 0;
        break;
      }
      for (const { joint } of saturated) {
        allocations.set(joint.id, joint.strength);
        remaining -= joint.strength;
      }
      const saturatedIds = new Set(saturated.map(({ joint }) => joint.id));
      active = active.filter(({ joint }) => !saturatedIds.has(joint.id));
    }

    const capacityFailed = remaining > 0.0001;
    for (const { joint, lower } of candidates) {
      const allocated = allocations.get(joint.id) ?? 0;
      const overloaded = capacityFailed || allocated > joint.strength;
      joint.loadDemand = capacityFailed ? allocated + remaining / candidates.length : allocated;
      joint.overloaded = overloaded;
      const reciprocal = (joints.get(lower.id) ?? []).find((candidate) => candidate.otherId === block.id);
      if (reciprocal) {
        reciprocal.loadDemand = joint.loadDemand;
        reciprocal.overloaded = overloaded;
      }
      if (!capacityFailed && allocated > 0) {
        incomingLoad.set(lower.id, (incomingLoad.get(lower.id) ?? 0) + allocated);
        supportEdges.set(block.id, [...(supportEdges.get(block.id) ?? []), lower.id]);
      }
    }
  }

  // Only pieces with a complete, non-overloaded path back to ground remain supported.
  const queue = roots.map((block) => block.id);
  while (queue.length) {
    const current = queue.shift()!;
    for (const [upperId, lowerIds] of supportEdges) {
      if (!lowerIds.includes(current) || supported.has(upperId)) continue;
      supported.add(upperId);
      queue.push(upperId);
    }
  }


  for (const block of built) {
    const linked = [...new Set(connections.get(block.id) ?? [])].sort();
    const members = memberConnections.get(block.id) ?? {};
    for (const ids of Object.values(members)) ids.sort();
    block.construction = {
      kind: constructionKindFromId(block.id)!,
      condition: block.construction?.components?.length
        ? block.construction.components.reduce((sum, part) => sum + part.condition, 0) / block.construction.components.length
        : block.construction?.condition ?? 100,
      connections: linked,
      memberConnections: members,
      joints: (joints.get(block.id) ?? []).sort((a, b) => a.id.localeCompare(b.id)),
      components: block.construction?.components,
      supported: supported.has(block.id),
      unsupportedSeconds: block.construction?.unsupportedSeconds ?? 0,
      collapsed: block.construction?.collapsed ?? false,
    };
  }
}

/** Advance unsupported construction towards collapse. Returns newly collapsed piece IDs. */
export function advanceConstructionStability(blocks: Block[], dt: number, collapseAfterSeconds = 3): string[] {
  const collapsed: string[] = [];
  for (const block of blocks) {
    if (!constructionKindFromId(block.id) || block.construction?.collapsed) continue;
    const state = block.construction;
    if (!state || state.supported) {
      if (state) state.unsupportedSeconds = 0;
      continue;
    }
    state.unsupportedSeconds = (state.unsupportedSeconds ?? 0) + Math.max(0, dt);
    if (state.unsupportedSeconds >= collapseAfterSeconds) {
      state.collapsed = true;
      block.solid = false;
      collapsed.push(block.id);
    }
  }
  return collapsed;
}

/** Keep placement deterministic and reject true rotated-footprint overlaps before charging the player. */
export function checkConstructionPlacement(world: World, block: Block, player: { x: number; z: number }): ConstructionCheck {
  const bounds = world.bounds;
  const angle = block.rot ?? 0;
  const extentX = Math.abs(Math.cos(angle)) * block.w / 2 + Math.abs(Math.sin(angle)) * block.d / 2;
  const extentZ = Math.abs(Math.sin(angle)) * block.w / 2 + Math.abs(Math.cos(angle)) * block.d / 2;
  if (block.x - extentX < bounds.minX || block.x + extentX > bounds.maxX ||
      block.z - extentZ < bounds.minZ || block.z + extentZ > bounds.maxZ) {
    return { ok: false, reason: 'That piece would be outside the buildable world boundary.' };
  }
  if (Math.hypot(block.x - player.x, block.z - player.z) < 1.15) {
    return { ok: false, reason: 'Move back; the piece would overlap your position.' };
  }
  const overlaps = world.blocks.some((other) => {
    if (other.solid === false || other.shape === 'hill') return false;
    const verticalOverlap = Math.min((block.y ?? 0) + block.h, (other.y ?? 0) + other.h) >
      Math.max(block.y ?? 0, other.y ?? 0) + 0.02;
    return verticalOverlap && footprintsOverlap(other, block);
  });
  if (overlaps) return { ok: false, reason: 'There is already a structure in that space.' };
  const nearVehicle = world.vehicles.some((vehicle) => Math.hypot(vehicle.x - block.x, vehicle.z - block.z) < Math.hypot(extentX, extentZ) + 2.2);
  if (nearVehicle) return { ok: false, reason: 'Keep clear of vehicles and wrecks.' };
  return { ok: true };
}

/** Damage one named subcomponent, or all subcomponents when no ID is supplied. */
export function damageConstruction(block: Block, amount: number, componentId?: string): number {
  const kind = constructionKindFromId(block.id);
  if (!kind) return block.construction?.condition ?? 0;
  const state = block.construction ?? { kind, condition: 100, connections: [], supported: true };
  const parts = state.components ?? SUBCOMPONENTS[kind].map((part) => ({ ...part, condition: state.condition }));
  const damage = Math.max(0, amount);
  for (const part of parts) {
    if (part.installed !== false && (!componentId || part.id === componentId)) part.condition = Math.max(0, Math.min(100, part.condition - damage));
  }
  const condition = parts.reduce((sum, part) => sum + part.condition, 0) / parts.length;
  block.construction = { ...state, kind, condition, components: parts };
  return componentId ? (parts.find((part) => part.id === componentId)?.condition ?? condition) : condition;
}

/** Repair a named subcomponent by 25 condition, charging that subcomponent's material. */
export function repairConstructionComponent(block: Block, componentId: string): { ok: boolean; material?: 'timber' | 'scrap'; condition: number; reason?: string } {
  const kind = constructionKindFromId(block.id);
  if (!kind) return { ok: false, condition: 0, reason: 'That is not a player-built component.' };
  const state = block.construction ?? { kind, condition: 100, connections: [], supported: true };
  if (state.collapsed) return { ok: false, condition: state.condition, reason: 'This structure has collapsed; dismantle the rubble first.' };
  const parts = state.components ?? SUBCOMPONENTS[kind].map((part) => ({ ...part, condition: state.condition }));
  const part = parts.find((candidate) => candidate.id === componentId);
  if (!part) return { ok: false, condition: state.condition, reason: 'That subcomponent does not exist.' };
  if (part.installed === false) return { ok: false, condition: part.condition, reason: 'Replace that subcomponent before repairing it.' };
  if (part.condition >= 100) return { ok: false, condition: 100, reason: 'That subcomponent is already in good condition.' };
  part.condition = Math.min(100, part.condition + 25);
  const condition = parts.reduce((sum, candidate) => sum + candidate.condition, 0) / parts.length;
  block.construction = { ...state, kind, condition, components: parts };
  return { ok: true, material: part.material, condition: part.condition };
}

/** Remove a named physical subcomponent while retaining its condition for later replacement. */
export function removeConstructionComponent(block: Block, componentId: string): { ok: boolean; material?: 'timber' | 'scrap'; reason?: string } {
  const kind = constructionKindFromId(block.id);
  if (!kind) return { ok: false, reason: 'That is not a player-built component.' };
  const state = block.construction ?? { kind, condition: 100, connections: [], supported: true };
  if (state.collapsed) return { ok: false, reason: 'This structure has collapsed; dismantle the rubble first.' };
  const parts = state.components ?? SUBCOMPONENTS[kind].map((part) => ({ ...part, condition: state.condition, installed: true }));
  const part = parts.find((candidate) => candidate.id === componentId);
  if (!part) return { ok: false, reason: 'That subcomponent does not exist.' };
  if (part.installed === false) return { ok: false, reason: 'That subcomponent has already been removed.' };
  part.installed = false;
  block.construction = { ...state, kind, components: parts };
  return { ok: true, material: part.material };
}

/** Reinstall a removed subcomponent as a new, fully serviceable part. */
export function replaceConstructionComponent(block: Block, componentId: string): { ok: boolean; material?: 'timber' | 'scrap'; reason?: string } {
  const kind = constructionKindFromId(block.id);
  if (!kind) return { ok: false, reason: 'That is not a player-built component.' };
  const state = block.construction ?? { kind, condition: 100, connections: [], supported: true };
  if (state.collapsed) return { ok: false, reason: 'This structure has collapsed; dismantle the rubble first.' };
  const parts = state.components ?? SUBCOMPONENTS[kind].map((part) => ({ ...part, condition: state.condition, installed: true }));
  const part = parts.find((candidate) => candidate.id === componentId);
  if (!part) return { ok: false, reason: 'That subcomponent does not exist.' };
  if (part.installed !== false) return { ok: false, reason: 'That subcomponent is already installed.' };
  part.installed = true;
  part.condition = 100;
  block.construction = { ...state, kind, components: parts };
  return { ok: true, material: part.material };
}

/** Repair every subcomponent by 25 condition, using one unit of the piece's main material. */
export function repairConstruction(block: Block): { ok: boolean; material?: 'timber' | 'scrap'; condition: number; reason?: string } {
  const kind = constructionKindFromId(block.id);
  if (!kind) return { ok: false, condition: 0, reason: 'That is not a player-built component.' };
  const state = block.construction ?? { kind, condition: 100, connections: [], supported: true };
  if (state.collapsed) return { ok: false, condition: state.condition, reason: 'This structure has collapsed; dismantle the rubble first.' };
  const parts = state.components ?? SUBCOMPONENTS[kind].map((part) => ({ ...part, condition: state.condition }));
  if (parts.some((part) => part.installed === false)) {
    return { ok: false, condition: state.condition, reason: 'Replace missing subcomponents before repairing the whole piece.' };
  }
  const installedParts = parts;
  if (installedParts.every((part) => part.condition >= 100)) return { ok: false, condition: 100, reason: 'This component is already in good condition.' };
  for (const part of installedParts) part.condition = Math.min(100, part.condition + 25);
  const condition = parts.reduce((sum, part) => sum + part.condition, 0) / parts.length;
  block.construction = { ...state, kind, condition, components: parts };
  return { ok: true, material: CONSTRUCTION_PIECES[kind].material, condition };
}

export function constructionRefund(kind: ConstructionPieceKind): { material: 'timber' | 'scrap'; amount: number } {
  const spec = CONSTRUCTION_PIECES[kind];
  return { material: spec.material, amount: Math.max(1, Math.floor(spec.cost * 0.6)) };
}

/** Resolve a player-built block ID back to its catalogue kind. */
export function constructionKindFromId(id: string): ConstructionPieceKind | undefined {
  if (!id.startsWith('player-build:')) return undefined;
  const kind = id.slice('player-build:'.length).split(':')[0] as ConstructionPieceKind;
  return Object.prototype.hasOwnProperty.call(CONSTRUCTION_PIECES, kind) ? kind : undefined;
}
