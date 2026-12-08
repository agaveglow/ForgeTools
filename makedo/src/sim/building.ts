// Pure building helpers. These operate on simulation data only; no Three.js or DOM.
// Keeping construction rules here makes them deterministic for multiplayer and save/load.

import type { BuildAssembly, BuildComponent, BuildConnection, Piece } from './types';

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
    connections: [],
    function: 'unclassified',
    rev: 1,
  };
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
  const next = assembly.connections.length + 1;
  return {
    ...assembly,
    connections: [...assembly.connections, { id: `${assembly.id}-joint-${next}`, a, b, method }],
    rev: assembly.rev + 1,
  };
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

/** Transform a component's local position into world space. */
export function componentWorldPosition(assembly: BuildAssembly, part: BuildComponent) {
  const c = Math.cos(assembly.rot);
  const s = Math.sin(assembly.rot);
  return {
    x: assembly.x + part.x * c + part.z * s,
    y: assembly.y + part.y,
    z: assembly.z - part.x * s + part.z * c,
    rot: assembly.rot + part.rot,
  };
}
