import type { ObjectComponentInstance } from './data/worldObjects';

export type ComponentHealth = 'critical' | 'degraded' | 'serviceable' | 'good';
export type FaultClass = 'electrical' | 'mechanical' | 'structural' | 'optical' | 'contamination' | 'unknown';

export interface ComponentFaultFinding {
  fault: string;
  category: FaultClass;
  severity: 'minor' | 'major' | 'critical';
  suggestedChecks: string[];
}

export interface ComponentDiagnosticReport {
  componentId: string;
  componentName: string;
  health: ComponentHealth;
  condition: number;
  findings: ComponentFaultFinding[];
  summary: string;
  repairableAtBench: boolean;
}

const FAULT_RULES: Array<{ match: RegExp; category: FaultClass; severity: ComponentFaultFinding['severity']; checks: string[] }> = [
  { match: /corrod|oxid|contamin|ingress|moisture|dirty/i, category: 'contamination', severity: 'major', checks: ['Inspect exposed contacts and seals', 'Check for damaged tracks or pitting before cleaning'] },
  { match: /burnt|burned|short|open coil|failed capacitor|failed memory|failed tuner|sensor fault|controller failure|thermal damage/i, category: 'electrical', severity: 'critical', checks: ['Isolate the component from power', 'Check continuity and inspect for heat damage', 'Do not energise until the fault is resolved'] },
  { match: /bearing|seized|stripped tooth|bent shaft|worn brush|commutator|spring|thread|loose|chuck|gear/i, category: 'mechanical', severity: 'major', checks: ['Check free movement and alignment', 'Inspect wear surfaces, fasteners and moving interfaces'] },
  { match: /crack|broken|split|bent frame|damaged socket|damaged port|broken clip|mount/i, category: 'structural', severity: 'major', checks: ['Inspect for cracks, deformation and secure mounting', 'Check whether the component can be safely retained'] },
  { match: /lens|scratch|scratched|optic|glass/i, category: 'optical', severity: 'major', checks: ['Inspect optical surfaces under good light', 'Check alignment and image clarity'] },
];

export function diagnoseComponent(component: ObjectComponentInstance): ComponentDiagnosticReport {
  const condition = Number.isFinite(component.condition) ? Math.max(0, Math.min(1, component.condition)) : 0;
  const health: ComponentHealth = condition < 0.2 ? 'critical'
    : condition < 0.45 ? 'degraded'
    : condition < 0.75 ? 'serviceable' : 'good';
  const findings = component.faults.map((fault): ComponentFaultFinding => {
    const rule = FAULT_RULES.find((candidate) => candidate.match.test(fault));
    return {
      fault,
      category: rule?.category ?? 'unknown',
      severity: condition < 0.2 ? 'critical' : rule?.severity ?? 'major',
      suggestedChecks: rule?.checks ?? ['Inspect the component and compare its behaviour with a known-good part', 'Record symptoms before attempting repair'],
    };
  });
  if (condition < 0.45 && findings.length === 0) {
    findings.push({
      fault: 'Low measured condition',
      category: 'unknown',
      severity: condition < 0.2 ? 'critical' : 'major',
      suggestedChecks: ['Inspect for wear, heat damage, cracks and loose connections', 'Run the relevant bench test before reuse'],
    });
  }
  const summary = findings.length
    ? findings.length + ' finding(s); component requires inspection before reuse.'
    : health === 'good' || health === 'serviceable'
      ? 'No reported faults. Functional testing is still required.'
      : 'Condition is low; inspect and test before reuse.';
  return {
    componentId: component.id,
    componentName: component.name,
    health,
    condition,
    findings,
    summary,
    repairableAtBench: findings.length > 0 && findings.every((finding) =>
      (finding.category === 'contamination' && /corrod|oxid|contamin|ingress|moisture|dirty/i.test(finding.fault))
      || (finding.category === 'mechanical' && /dry grease|loose contact|intermittent contact|dry bearing|seized jaws/i.test(finding.fault))),
  };
}

export function diagnoseAssembly(components: readonly ObjectComponentInstance[]): ComponentDiagnosticReport[] {
  return components.map(diagnoseComponent);
}
