import type { ObjectComponentInstance } from './data/worldObjects';
import { diagnoseComponent } from './componentDiagnostics';

export interface ComponentRepairResult {
  component: ObjectComponentInstance;
  componentsRemaining: number;
  repairedFault: string | null;
  conditionGain: number;
  issues: string[];
}

/**
 * Apply one conservative bench-service operation.
 * One generic components stock unit represents consumable contacts, lubricant,
 * cleaning material or small service hardware. Only explicitly supported
 * contamination/mechanical faults are cleared; unknown and electrical faults
 * are never silently erased.
 */
export function repairComponent(
  component: ObjectComponentInstance,
  availableComponents: number,
): ComponentRepairResult {
  const issues: string[] = [];
  if (!Number.isInteger(availableComponents) || availableComponents < 0) {
    issues.push('Repair stock must be a non-negative whole number.');
  }
  if (issues.length) return { component, componentsRemaining: Math.max(0, Math.floor(availableComponents || 0)), repairedFault: null, conditionGain: 0, issues };
  if (!Number.isFinite(component.condition) || component.condition < 0 || component.condition > 1) issues.push('Component condition is invalid; repair was not applied.');
  if (!component.recovered) issues.push('Recover the component before servicing it.');
  if (availableComponents < 1) issues.push('One unit of workshop components stock is required.');
  if (component.condition >= 1) issues.push('This component is already at maximum condition.');
  const report = diagnoseComponent(component);
  const eligible = report.findings.find((finding) =>
    (finding.category === 'contamination' && /corrod|oxid|contamin|ingress|moisture|dirty/i.test(finding.fault))
    || (finding.category === 'mechanical' && /dry grease|loose contact|intermittent contact|dry bearing|seized jaws/i.test(finding.fault)));
  if (!eligible) issues.push('No supported cleaning or mechanical-service fault was identified. Further inspection or specialist repair is required.');
  if (issues.length) return { component, componentsRemaining: availableComponents, repairedFault: null, conditionGain: 0, issues };

  const repaired = structuredClone(component);
  const originalCondition = repaired.condition;
  repaired.faults = repaired.faults.filter((fault) => fault !== eligible!.fault);
  repaired.condition = Math.min(1, Math.round((repaired.condition + 0.12) * 100) / 100);
  return {
    component: repaired,
    componentsRemaining: availableComponents - 1,
    repairedFault: eligible!.fault,
    conditionGain: repaired.condition - originalCondition,
    issues: [],
  };
}
