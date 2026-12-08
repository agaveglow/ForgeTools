// Pure building helpers. These operate on simulation data only; no Three.js or DOM.
// Keeping construction rules here makes them deterministic for multiplayer and save/load.

import type { BuildAssembly, BuildComponent, BuildConnection, BuildSection, Piece } from './types';

/** Convert loose pieces into one assembly while preserving their world positions. */
export function assemblyFromPieces(id: string, owner: string, pieces: Piece[]): BuildAssembly {
  if (pieces.length < 2) throw new Error('An assembly needs at least two components');
  const root = pieces[0];
  const c = Math.cos(root.rot);
  const s = Math.sin(root.rot);
  const components: BuildComponent[] = pieces.map((piece, index) => {
    const dx = piece.x - root.x;
    const dz = piece.z - root.z;
    return {
      id: `${id}-part-${index + 1}`,
      thing: piece.thing,
      // Inverse root rotation: store every component relative to the assembly origin.
      x: dx * c - dz * s,
      y: (piece.y ?? 0) - (root.y ?? 0),
      z: dx * s + dz * c,
      rot: piece.rot - root.rot,
      tilt: piece.tilt,
    };
  });
  return {
    id,
    owner,
    x: root.x,
    y: root.y ?? 0,
    z: root.z,
    rot: root.rot,
    components,
    sections: [],
    connections: [],
    function: 'unclassified',
    rev: 1,
  };
}

/**
 * Find the nearest settled cluster of loose pieces. Pieces must be close enough to a neighbour
 * to form a deliberate physical group; unrelated salvage nearby is left alone.
 */
export function nearbyPieceCluster(
  pieces: Piece[],
  x: number,
  z: number,
  reach = 1.8,
  linkReach = 1.45,
  maxPieces = 6,
): Piece[] {
  const candidates = pieces
    .filter((piece) => !piece.vel && Math.hypot(piece.x - x, piece.z - z) <= reach)
    .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z) || a.id.localeCompare(b.id));
  if (!candidates.length) return [];
  const cluster = [candidates[0]];
  const included = new Set([candidates[0].id]);
  while (cluster.length < maxPieces) {
    const next = candidates.find((piece) =>
      !included.has(piece.id)
      && cluster.some((member) => Math.hypot(piece.x - member.x, piece.z - member.z) <= linkReach));
    if (!next) break;
    cluster.push(next);
    included.add(next.id);
  }
  return cluster;
}

/** Add an explicit bolt or weld link. Existing links are never duplicated. */
export function connectComponents(
  assembly: BuildAssembly,
  a: string,
  b: string,
  method: BuildConnection['method'],
): BuildAssembly {
  if (a === b) throw new Error('A component cannot connect to itself');
  if (!assembly.components.some((part) => part.id === a) || !assembly.components.some((part) => part.id === b)) {
    throw new Error('Both components must belong to this assembly');
  }
  if (assembly.connections.some((joint) => (joint.a === a && joint.b === b) || (joint.a === b && joint.b === a))) {
    throw new Error('These components are already connected');
  }
  const next = nextConnectionNumber(assembly);
  return {
    ...assembly,
    connections: [...assembly.connections, { id: `${assembly.id}-joint-${next}`, a, b, method }],
    rev: assembly.rev + 1,
  };
}

/**
 * Add one loose piece to an existing assembly and connect it to a chosen component.
 * The piece's world transform is converted into the assembly's local coordinate space.
 */
export function addPieceToAssembly(
  assembly: BuildAssembly,
  piece: Piece,
  componentId: string,
  connectTo: string,
  method: BuildConnection['method'],
): BuildAssembly {
  if (assembly.components.some((part) => part.id === componentId)) {
    throw new Error('A component with this id already exists in the assembly');
  }
  if (!assembly.components.some((part) => part.id === connectTo)) {
    throw new Error('The connection target must belong to this assembly');
  }
  const dx = piece.x - assembly.x;
  const dz = piece.z - assembly.z;
  const c = Math.cos(assembly.rot);
  const s = Math.sin(assembly.rot);
  const component: BuildComponent = {
    id: componentId,
    thing: piece.thing,
    x: dx * c - dz * s,
    y: (piece.y ?? assembly.y) - assembly.y,
    z: dx * s + dz * c,
    rot: piece.rot - assembly.rot,
    tilt: piece.tilt,
  };
  const connectionId = `${assembly.id}-joint-${nextConnectionNumber(assembly)}`;
  return {
    ...assembly,
    components: [...assembly.components, component],
    sections: assembly.sections ?? [],
    connections: [...assembly.connections, { id: connectionId, a: connectTo, b: componentId, method }],
    function: 'unclassified',
    rev: assembly.rev + 1,
  };
}

/** Remove a component and every connection attached to it. */
export function removeComponentFromAssembly(assembly: BuildAssembly, componentId: string): BuildAssembly {
  if (!assembly.components.some((part) => part.id === componentId)) return assembly;
  return {
    ...assembly,
    components: assembly.components.filter((part) => part.id !== componentId),
    sections: assembly.sections ?? [],
    connections: assembly.connections.filter((joint) => joint.a !== componentId && joint.b !== componentId),
    function: 'unclassified',
    rev: assembly.rev + 1,
  };
}

/**
 * Recognise useful constructions from connected components and their physical arrangement.
 * This is deliberately tolerant: the player is building from irregular salvaged parts.
 */
export function recogniseAssembly(
  assembly: BuildAssembly,
  modules: Record<string, { slot: string }> = {},
): BuildAssembly['function'] {
  if (connectedGroups(assembly).length !== 1) return 'unclassified';
  const parts = assembly.components;
  const timber = parts.filter((part) => part.thing.def === 'timber');
  const vertical = (part: BuildComponent) => {
    const tilt = part.tilt ?? [0, 0];
    return Math.max(Math.abs(Math.sin(tilt[0])), Math.abs(Math.sin(tilt[1]))) > 0.72;
  };
  const flat = (part: BuildComponent) => {
    const tilt = part.tilt ?? [0, 0];
    return Math.abs(tilt[0]) < 0.35 && Math.abs(tilt[1]) < 0.35;
  };

  // Workbench: one raised, level timber top supported by two separated upright members.
  const tops = timber.filter(flat);
  for (const top of tops) {
    const supports = timber.filter((part) =>
      part.id !== top.id
      && part.y < top.y - 0.18
      && vertical(part)
      && Math.hypot(part.x - top.x, part.z - top.z) <= 0.9);
    for (let i = 0; i < supports.length; i++) {
      for (let j = i + 1; j < supports.length; j++) {
        if (Math.hypot(supports[i].x - supports[j].x, supports[i].z - supports[j].z) >= 0.55) {
          return 'workbench';
        }
      }
    }
  }

  // Trolley jack: a wheel/roller base, an upright member and a connected lifting head.
  const wheels = parts.filter((part) => modules[part.thing.def]?.slot === 'wheel');
  const upright = timber.some((part) => part.y >= 0.12 && vertical(part));
  const head = parts.some((part) => part.thing.def === 'scrapBundle' && part.y >= 0.35);
  if (wheels.length >= 1 && upright && head && parts.length >= 3) return 'trolleyJack';

  // Generator: a recovered engine and alternator mounted to a connected timber/scrap base.
  const engine = parts.some((part) => modules[part.thing.def]?.slot === 'engine');
  const alternator = parts.some((part) => part.thing.def === 'alternator');
  const base = parts.some((part) => part.thing.def === 'timber' || part.thing.def === 'scrapBundle');
  if (engine && alternator && base && parts.length >= 3) return 'generator';

  return 'unclassified';
}

/**
 * Give a physically recognised generator a first inspectable internal layout.
 * Components remain the source of truth: this groups existing parts and never
 * creates a generator from a recipe or invents missing hardware.
 */
export function organiseGeneratorSections(
  assembly: BuildAssembly,
  modules: Record<string, { slot: string }> = {},
): BuildAssembly {
  if (recogniseAssembly(assembly, modules) !== 'generator') {
    throw new Error('Only a recognised generator can be organised');
  }
  const existing = assembly.sections ?? [];
  if (existing.some((section) => section.id.startsWith(`${assembly.id}-section-`))) {
    throw new Error('Generator sections have already been created');
  }
  const engineIds = new Set(assembly.components
    .filter((part) => modules[part.thing.def]?.slot === 'engine').map((part) => part.id));
  const alternatorIds = new Set(assembly.components
    .filter((part) => part.thing.def === 'alternator').map((part) => part.id));
  const mountingIds = new Set(assembly.components
    .filter((part) => !engineIds.has(part.id) && !alternatorIds.has(part.id)).map((part) => part.id));
  const rootId = `${assembly.id}-section-power-unit`;
  const definitions: BuildSection[] = [
    { id: rootId, parentId: null, name: 'Power unit', x: 0, y: 0, z: 0, rot: 0, condition: 1 },
    { id: `${assembly.id}-section-engine`, parentId: rootId, name: 'Engine', x: 0, y: 0, z: 0, rot: 0, condition: 1 },
    { id: `${assembly.id}-section-alternator`, parentId: rootId, name: 'Alternator', x: 0, y: 0, z: 0, rot: 0, condition: 1 },
    { id: `${assembly.id}-section-mounting`, parentId: rootId, name: 'Mounting frame', x: 0, y: 0, z: 0, rot: 0, condition: 1 },
  ];
  let next: BuildAssembly = { ...assembly, sections: [...existing, ...definitions], rev: assembly.rev + 1 };
  for (const componentId of engineIds) next = moveComponentToSection(next, componentId, definitions[1].id);
  for (const componentId of alternatorIds) next = moveComponentToSection(next, componentId, definitions[2].id);
  for (const componentId of mountingIds) next = moveComponentToSection(next, componentId, definitions[3].id);
  return { ...next, function: 'generator', rev: next.rev + 1 };
}

/** Choose a connection id that cannot collide after an earlier link was removed. */
function nextConnectionNumber(assembly: BuildAssembly): number {
  let next = 1;
  while (assembly.connections.some((joint) => joint.id === `${assembly.id}-joint-${next}`)) next++;
  return next;
}

/** Remove a connection without destroying either component. */
export function disconnectComponents(assembly: BuildAssembly, connectionId: string): BuildAssembly {
  const connections = assembly.connections.filter((joint) => joint.id !== connectionId);
  if (connections.length === assembly.connections.length) return assembly;
  return { ...assembly, connections, rev: assembly.rev + 1 };
}

/** Return groups of components that are physically connected to one another. */
export function connectedGroups(assembly: BuildAssembly): BuildComponent[][] {
  const byId = new Map(assembly.components.map((part) => [part.id, part]));
  const neighbours = new Map<string, string[]>();
  for (const part of assembly.components) neighbours.set(part.id, []);
  for (const joint of assembly.connections) {
    if (!byId.has(joint.a) || !byId.has(joint.b)) continue;
    neighbours.get(joint.a)!.push(joint.b);
    neighbours.get(joint.b)!.push(joint.a);
  }

  const seen = new Set<string>();
  const groups: BuildComponent[][] = [];
  for (const part of assembly.components) {
    if (seen.has(part.id)) continue;
    const group: BuildComponent[] = [];
    const todo = [part.id];
    seen.add(part.id);
    while (todo.length) {
      const id = todo.pop()!;
      const current = byId.get(id);
      if (current) group.push(current);
      for (const next of neighbours.get(id) ?? []) {
        if (seen.has(next)) continue;
        seen.add(next);
        todo.push(next);
      }
    }
    groups.push(group);
  }
  return groups;
}

/**
 * Recover a monotonic assembly sequence from a saved world. This also supports snapshots
 * created before the counter was explicitly persisted.
 */
export function nextAssemblySequence(assemblies: BuildAssembly[], candidate = 1): number {
  const highest = assemblies.reduce((max, assembly) => {
    const suffix = Number(assembly.id.slice(assembly.id.lastIndexOf('-') + 1));
    return Number.isSafeInteger(suffix) ? Math.max(max, suffix) : max;
  }, 0);
  const safeCandidate = Number.isSafeInteger(candidate) && candidate > 0 ? candidate : 1;
  return Math.max(safeCandidate, highest + 1);
}

/** Transform a component's local position into world space. */
/** Add an inspectable section. Its transform is relative to its parent section or assembly. */
export function addBuildSection(
  assembly: BuildAssembly,
  section: BuildSection,
): BuildAssembly {
  const sections = assembly.sections ?? [];
  if (!section.id || sections.some((entry) => entry.id === section.id)
    || assembly.components.some((entry) => entry.id === section.id)) {
    throw new Error('Section id must be unique within the assembly');
  }
  if (section.parentId !== null && !sections.some((entry) => entry.id === section.parentId)) {
    throw new Error('Parent section must belong to this assembly');
  }
  return { ...assembly, sections: [...sections, { ...section }], rev: assembly.rev + 1 };
}

/** Update a section's own physical condition (0 failed, 1 healthy). */
export function setBuildSectionCondition(
  assembly: BuildAssembly,
  sectionId: string,
  condition: number,
): BuildAssembly {
  if (!Number.isFinite(condition)) throw new Error('Condition must be a finite number');
  const sections = assembly.sections ?? [];
  if (!sections.some((section) => section.id === sectionId)) throw new Error('Section must belong to this assembly');
  const value = Math.max(0, Math.min(1, condition));
  return {
    ...assembly,
    sections: sections.map((section) => section.id === sectionId ? { ...section, condition: value } : section),
    rev: assembly.rev + 1,
  };
}

/**
 * Effective section condition combines its own condition with the average condition
 * of its direct components and child sections. This gives damage a predictable,
 * local consequence without making unrelated sections inherit it.
 */
export function effectiveSectionCondition(assembly: BuildAssembly, sectionId: string): number {
  const sections = assembly.sections ?? [];
  const section = sections.find((entry) => entry.id === sectionId);
  if (!section) throw new Error('Section must belong to this assembly');
  const descendants = [
    ...assembly.components
      .filter((part) => part.parentId === sectionId)
      .map((part) => clampCondition(part.thing.condition)),
    ...sections
      .filter((child) => child.parentId === sectionId)
      .map((child) => effectiveSectionCondition(assembly, child.id)),
  ];
  if (!descendants.length) return clampCondition(section.condition);
  const mean = descendants.reduce((sum, value) => sum + value, 0) / descendants.length;
  return clampCondition(section.condition) * mean;
}

function clampCondition(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(1, value))
    : 1;
}

/** Move a component under a section without changing its world-space placement. */
export function moveComponentToSection(
  assembly: BuildAssembly,
  componentId: string,
  sectionId: string | null,
): BuildAssembly {
  const component = assembly.components.find((entry) => entry.id === componentId);
  if (!component) throw new Error('Component must belong to this assembly');
  if (sectionId === null) {
    if (!component.parentId) return assembly;
    const current = componentAssemblyPosition(assembly, component);
    return {
      ...assembly,
      components: assembly.components.map((entry) => entry.id === componentId
        ? { ...entry, parentId: null, x: current.x, y: current.y, z: current.z, rot: current.rot }
        : entry),
      rev: assembly.rev + 1,
    };
  }
  const parent = sectionAssemblyPosition(assembly, sectionId);
  const current = componentAssemblyPosition(assembly, component);
  const dx = current.x - parent.x;
  const dz = current.z - parent.z;
  const c = Math.cos(parent.rot);
  const s = Math.sin(parent.rot);
  return {
    ...assembly,
    components: assembly.components.map((entry) => entry.id === componentId
      ? {
          ...entry,
          parentId: sectionId,
          x: dx * c - dz * s,
          y: current.y - parent.y,
          z: dx * s + dz * c,
          rot: current.rot - parent.rot,
        }
      : entry),
    rev: assembly.rev + 1,
  };
}

/** Resolve a component through every parent transform to world space. */
export function componentWorldPosition(assembly: BuildAssembly, part: BuildComponent) {
  const local = componentAssemblyPosition(assembly, part);
  const c = Math.cos(assembly.rot);
  const s = Math.sin(assembly.rot);
  return {
    x: assembly.x + local.x * c + local.z * s,
    y: assembly.y + local.y,
    z: assembly.z - local.x * s + local.z * c,
    rot: assembly.rot + local.rot,
    ...(part.tilt ? { tilt: [...part.tilt] as [number, number] } : {}),
  };
}

export function sectionAssemblyPosition(assembly: BuildAssembly, sectionId: string) {
  const sections = assembly.sections ?? [];
  const byId = new Map(sections.map((section) => [section.id, section]));
  const chain: BuildSection[] = [];
  let current = byId.get(sectionId);
  if (!current) throw new Error('Section must belong to this assembly');
  const seen = new Set<string>();
  while (current) {
    if (seen.has(current.id)) throw new Error('Section hierarchy contains a cycle');
    seen.add(current.id);
    chain.unshift(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
    if (chain.length > sections.length) throw new Error('Invalid section hierarchy');
  }
  return chain.reduce((parent, child) => {
    const c = Math.cos(parent.rot);
    const s = Math.sin(parent.rot);
    return {
      x: parent.x + child.x * c + child.z * s,
      y: parent.y + child.y,
      z: parent.z - child.x * s + child.z * c,
      rot: parent.rot + child.rot,
    };
  }, { x: 0, y: 0, z: 0, rot: 0 });
}

export function componentAssemblyPosition(assembly: BuildAssembly, part: BuildComponent) {
  if (!part.parentId) return { x: part.x, y: part.y, z: part.z, rot: part.rot };
  const parent = sectionAssemblyPosition(assembly, part.parentId);
  const c = Math.cos(parent.rot);
  const s = Math.sin(parent.rot);
  return {
    x: parent.x + part.x * c + part.z * s,
    y: parent.y + part.y,
    z: parent.z - part.x * s + part.z * c,
    rot: parent.rot + part.rot,
  };
}
