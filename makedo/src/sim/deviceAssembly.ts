/**
 * Player-facing assembly model for recovered world components.
 *
 * The workbench UI can call these pure functions; the simulation remains the
 * authority over inventory and persistence. Connections are explicit and only
 * valid when both component instances expose the same interface identifier.
 */
import type { ObjectComponentInstance } from './data/worldObjects';
import { capabilitiesFromRecoveredComponents, type BuildInstance } from './itemCreator';

export interface AssemblyConnection {
  id: string;
  a: { componentId: string; interfaceId: string };
  b: { componentId: string; interfaceId: string };
}

export interface DeviceAssembly {
  id: string;
  name: string;
  components: ObjectComponentInstance[];
  connections: AssemblyConnection[];
  tests: BuildInstance['tests'];
}

export interface InterfacePair {
  aInterface: string;
  bInterface: string;
  label: string;
}

const COMPATIBLE_INTERFACE_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['power.dc', 'power.input'],
  ['signal.receive', 'rf.receive'],
  ['audio.output', 'audio.input'],
  ['data.network', 'data.ethernet'],
  ['power.dc', 'power.poe'],
  ['video.output', 'video.input'],
  ['mounting.surface', 'mounting.bracket'],
];

export function interfacesCompatible(a: string, b: string): boolean {
  return a === b || COMPATIBLE_INTERFACE_PAIRS.some(([left, right]) =>
    (a === left && b === right) || (a === right && b === left));
}

export function compatibleInterfacePairs(
  left: readonly string[],
  right: readonly string[],
): InterfacePair[] {
  const pairs: InterfacePair[] = [];
  for (const aInterface of left) {
    for (const bInterface of right) {
      if (interfacesCompatible(aInterface, bInterface)) {
        pairs.push({
          aInterface,
          bInterface,
          label: aInterface === bInterface ? aInterface : aInterface + ' ↔ ' + bInterface,
        });
      }
    }
  }
  return pairs;
}

export interface AssemblyResult {
  assembly: DeviceAssembly;
  issues: string[];
}

export function createDeviceAssembly(id: string, name: string): DeviceAssembly {
  return { id, name, components: [], connections: [], tests: [] };
}

export function addAssemblyComponent(
  assembly: DeviceAssembly,
  component: ObjectComponentInstance,
): AssemblyResult {
  const issues: string[] = [];
  if (!component.recovered) issues.push(`Component "${component.id}" is still installed in its source object.`);
  if (assembly.components.some((item) => item.id === component.id)) issues.push(`Component "${component.id}" is already in this assembly.`);
  if (issues.length) return { assembly, issues };
  return {
    assembly: { ...assembly, components: [...assembly.components, structuredClone(component)], tests: [] },
    issues,
  };
}

export interface AssemblyInventoryResult {
  assembly: DeviceAssembly;
  inventory: ObjectComponentInstance[];
  issues: string[];
}

/** Move one recovered component from loose inventory into the assembly. */
export function installRecoveredComponent(
  assembly: DeviceAssembly,
  inventory: readonly ObjectComponentInstance[],
  componentId: string,
): AssemblyInventoryResult {
  const component = inventory.find((item) => item.id === componentId);
  if (!component) return { assembly, inventory: [...inventory], issues: ['That component is not in loose inventory.'] };
  const added = addAssemblyComponent(assembly, component);
  if (added.issues.length) return { assembly, inventory: [...inventory], issues: added.issues };
  return {
    assembly: added.assembly,
    inventory: inventory.filter((item) => item.id !== componentId),
    issues: [],
  };
}

/** Return an installed component to inventory, removing all of its connections. */
export function returnAssemblyComponent(
  assembly: DeviceAssembly,
  inventory: readonly ObjectComponentInstance[],
  componentId: string,
): AssemblyInventoryResult {
  const component = assembly.components.find((item) => item.id === componentId);
  if (!component) return { assembly, inventory: [...inventory], issues: ['That component is not installed in this assembly.'] };
  if (inventory.some((item) => item.id === componentId)) {
    return { assembly, inventory: [...inventory], issues: ['That component identity already exists in loose inventory.'] };
  }
  return {
    assembly: removeAssemblyComponent(assembly, componentId),
    inventory: [...inventory, structuredClone(component)],
    issues: [],
  };
}

export function connectAssemblyComponents(
  assembly: DeviceAssembly,
  a: { componentId: string; interfaceId: string },
  b: { componentId: string; interfaceId: string },
): AssemblyResult {
  const left = assembly.components.find((component) => component.id === a.componentId);
  const right = assembly.components.find((component) => component.id === b.componentId);
  const issues: string[] = [];
  if (!left || !right) issues.push('Both components must be installed in this assembly before connecting them.');
  if (a.componentId === b.componentId) issues.push('A component cannot be connected to itself.');
  if (left && !left.interfaces.includes(a.interfaceId)) issues.push(`Component "${left.name}" does not expose "${a.interfaceId}".`);
  if (right && !right.interfaces.includes(b.interfaceId)) issues.push(`Component "${right.name}" does not expose "${b.interfaceId}".`);
  if (!interfacesCompatible(a.interfaceId, b.interfaceId)) issues.push('Interface mismatch: these interface identifiers are not defined as compatible.');
  const duplicate = assembly.connections.some((connection) =>
    (connection.a.componentId === a.componentId && connection.a.interfaceId === a.interfaceId
      && connection.b.componentId === b.componentId && connection.b.interfaceId === b.interfaceId)
    || (connection.a.componentId === b.componentId && connection.a.interfaceId === b.interfaceId
      && connection.b.componentId === a.componentId && connection.b.interfaceId === a.interfaceId));
  if (duplicate) issues.push('These component interfaces are already connected.');
  if (issues.length) return { assembly, issues };
  const connection: AssemblyConnection = {
    id: `link:${a.componentId}:${a.interfaceId}:${b.componentId}:${b.interfaceId}`,
    a: { ...a },
    b: { ...b },
  };
  return { assembly: { ...assembly, connections: [...assembly.connections, connection], tests: [] }, issues };
}

export function removeAssemblyComponent(assembly: DeviceAssembly, componentId: string): DeviceAssembly {
  return {
    ...assembly,
    components: assembly.components.filter((component) => component.id !== componentId),
    connections: assembly.connections.filter((connection) =>
      connection.a.componentId !== componentId && connection.b.componentId !== componentId),
    tests: [],
  };
}

export function validateDeviceAssembly(assembly: DeviceAssembly): string[] {
  const issues: string[] = [];
  if (!assembly.components.length) issues.push('The assembly is empty.');
  const ids = new Set(assembly.components.map((component) => component.id));
  if (ids.size !== assembly.components.length) issues.push('The assembly contains duplicate component identities.');
  for (const component of assembly.components) {
    if (!component.recovered) issues.push(`"${component.name}" is not a recovered component.`);
    if (!Number.isFinite(component.condition) || component.condition < 0 || component.condition > 1) {
      issues.push(`"${component.name}" has an invalid condition value.`);
    }
  }
  for (const connection of assembly.connections) {
    const a = assembly.components.find((component) => component.id === connection.a.componentId);
    const b = assembly.components.find((component) => component.id === connection.b.componentId);
    if (!a || !b) {
      issues.push(`Connection "${connection.id}" references a missing component.`);
      continue;
    }
    if (!a.interfaces.includes(connection.a.interfaceId) || !b.interfaces.includes(connection.b.interfaceId)
      || !interfacesCompatible(connection.a.interfaceId, connection.b.interfaceId)) {
      issues.push(`Connection "${connection.id}" has incompatible interfaces.`);
    }
  }
  if (assembly.components.length > 1) {
    const reached = new Set<string>([assembly.components[0].id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const connection of assembly.connections) {
        if (reached.has(connection.a.componentId) && !reached.has(connection.b.componentId)) {
          reached.add(connection.b.componentId); changed = true;
        }
        if (reached.has(connection.b.componentId) && !reached.has(connection.a.componentId)) {
          reached.add(connection.a.componentId); changed = true;
        }
      }
    }
    const disconnected = assembly.components.filter((component) => !reached.has(component.id));
    if (disconnected.length) issues.push(`Assembly has ${disconnected.length} disconnected component(s): ${disconnected.map((component) => component.name).join(', ')}.`);
  }
  return [...new Set(issues)];
}

/** Adapt the real assembly to the existing functional specification validator. */
export function toBuildInstance(assembly: DeviceAssembly): BuildInstance {
  const structuralIssues = validateDeviceAssembly(assembly);
  const capabilities = capabilitiesFromRecoveredComponents(assembly.components).map((evidence) => {
    const component = assembly.components.find((item) => evidence.providedBy === `${item.name} (${item.id})`);
    const connected = !!component && assembly.connections.some((connection) =>
      (connection.a.componentId === component.id && connection.a.interfaceId === evidence.capability)
      || (connection.b.componentId === component.id && connection.b.interfaceId === evidence.capability));
    return {
      ...evidence,
      available: evidence.available && connected,
      ...(evidence.available && !connected ? { faults: [...(evidence.faults ?? []), 'interface not connected in this assembly'] } : {}),
    };
  });
  return {
    id: assembly.id,
    specificationId: assembly.id,
    capabilities,
    tests: [...assembly.tests],
    structuralIssues,
  };
}
