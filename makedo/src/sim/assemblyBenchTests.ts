import type { AcceptanceTest } from './itemCreator';
import { validateDeviceAssembly, interfacesCompatible, type DeviceAssembly } from './deviceAssembly';

function hasConnectedPair(assembly: DeviceAssembly, aInterface: string, bInterface: string): boolean {
  return assembly.connections.some((connection) =>
    (connection.a.interfaceId === aInterface && connection.b.interfaceId === bInterface)
    || (connection.a.interfaceId === bInterface && connection.b.interfaceId === aInterface));
}

function hasInterface(assembly: DeviceAssembly, ...interfaces: string[]): boolean {
  return assembly.components.some((component) => component.interfaces.some((item) => interfaces.includes(item)));
}

/**
 * Run conservative structural/continuity bench checks.
 * These checks do not simulate voltage, current, RF reception, audio output or
 * mechanical load. They must never be presented as proof of operation.
 */
export function runAssemblyBenchTests(assembly: DeviceAssembly): AcceptanceTest[] {
  const structuralIssues = validateDeviceAssembly(assembly);
  const connectionIssues = assembly.connections.flatMap((connection) => {
    const a = assembly.components.find((component) => component.id === connection.a.componentId);
    const b = assembly.components.find((component) => component.id === connection.b.componentId);
    if (!a || !b) return ['A connection references a missing component.'];
    if (!a.interfaces.includes(connection.a.interfaceId) || !b.interfaces.includes(connection.b.interfaceId)) {
      return ['A connection endpoint is not exposed by its component.'];
    }
    if (!interfacesCompatible(connection.a.interfaceId, connection.b.interfaceId)) {
      return ['A connection joins incompatible interfaces.'];
    }
    return [];
  });
  const results: AcceptanceTest[] = [
    {
      id: 'bench-structure',
      label: 'Assembly structure',
      description: 'Check that all installed components form one connected assembly.',
      passed: structuralIssues.length === 0,
      detail: structuralIssues.length ? structuralIssues.join(' ') : 'All installed components are connected in one assembly.',
    },
    {
      id: 'bench-connections',
      label: 'Connection integrity',
      description: 'Check that each connection references installed components and compatible exposed interfaces.',
      passed: connectionIssues.length === 0,
      detail: connectionIssues.length ? connectionIssues.join(' ') : 'All recorded connections use exposed, compatible interfaces.',
    },
  ];

  const componentIssues = assembly.components.flatMap((component) => {
    const issues: string[] = [];
    if (component.faults.length) issues.push(component.name + ': ' + component.faults.join(', '));
    if (component.condition < 0.45) issues.push(component.name + ': condition below the serviceable threshold.');
    return issues;
  });
  results.push({
    id: 'bench-component-inspection',
    label: 'Component inspection',
    description: 'Check reported faults and condition before functional testing.',
    passed: componentIssues.length === 0,
    detail: componentIssues.length ? componentIssues.join(' ') : 'No reported faults; all components meet the serviceable condition threshold.',
  });

  const paths = [
    { id: 'bench-power-path', label: 'Power connection path', a: 'power.dc', b: 'power.input' },
    { id: 'bench-rf-path', label: 'RF signal connection path', a: 'signal.receive', b: 'rf.receive' },
    { id: 'bench-audio-path', label: 'Audio connection path', a: 'audio.output', b: 'audio.input' },
  ];
  for (const path of paths) {
    if (!hasInterface(assembly, path.a, path.b)) continue;
    const passed = hasConnectedPair(assembly, path.a, path.b);
    results.push({
      id: path.id,
      label: path.label,
      description: 'Check for a recorded connection between the declared interface pair.',
      passed,
      detail: passed ? path.a + ' is connected to ' + path.b + '.' : 'No connection found between ' + path.a + ' and ' + path.b + '.',
    });
  }
  return results;
}
