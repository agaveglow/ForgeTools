/**
 * Capability-based item specification and validation.
 *
 * Specifications describe what an item must achieve; blueprints describe one
 * possible construction. The build instance is authoritative. This module is
 * deliberately renderer- and item-family-independent so conventional and
 * speculative devices can use the same validation contract.
 */

import type { ObjectComponentInstance } from './data/worldObjects';

export type CapabilityKind =
  | 'structure'
  | 'power'
  | 'input'
  | 'processing'
  | 'actuation'
  | 'transmission'
  | 'sensing'
  | 'cooling'
  | 'containment'
  | 'control'
  | 'custom';

export type RequirementSeverity = 'required' | 'optional';

export interface CapabilityEvidence {
  /** Stable capability identifier, e.g. "signal.transmit". */
  capability: string;
  /** Optional interface/protocol identifier required by the specification. */
  interface?: string;
  /** Measured capacity/value supplied by the implementation. */
  value?: number;
  /** Unit for value, e.g. "W", "V", "m", "N". */
  unit?: string;
  /** Whether the capability is currently available in this build. */
  available: boolean;
  /** Human-readable source/component explanation for diagnostics. */
  providedBy?: string;
  /** Source component state retained for diagnosis; condition is not a capacity value. */
  condition?: number;
  faults?: string[];
}

export interface FunctionalRequirement {
  id: string;
  label: string;
  description: string;
  kind: CapabilityKind;
  severity: RequirementSeverity;
  capability: string;
  interface?: string;
  /** Minimum numeric capability, when the requirement is quantitative. */
  minimum?: number;
  unit?: string;
}

export interface AcceptanceTest {
  id: string;
  label: string;
  description: string;
  /** Test result is supplied by the simulation/test harness, not the UI. */
  passed: boolean;
  measured?: number;
  target?: number;
  unit?: string;
  detail?: string;
}

export interface ItemSpecification {
  id: string;
  name: string;
  purpose: string;
  requirements: FunctionalRequirement[];
  /** Operational tests that must pass before the item is considered functional. */
  acceptanceTestIds: string[];
}

export interface BuildInstance {
  id: string;
  specificationId: string;
  /** Actual capabilities exposed by the assembled components and connections. */
  capabilities: CapabilityEvidence[];
  /** Results from running the item through its real simulation tests. */
  tests: AcceptanceTest[];
  /** Structural assembly checks performed against the physical build. */
  structuralIssues: string[];
}

export type RequirementStatus = 'missing' | 'incompatible' | 'insufficient' | 'satisfied';

export interface RequirementResult {
  requirementId: string;
  label: string;
  status: RequirementStatus;
  explanation: string;
  providedBy?: string;
  actual?: number;
  minimum?: number;
  unit?: string;
}

export type BuildState =
  | 'invalid-construction'
  | 'incomplete'
  | 'prototype'
  | 'functional'
  | 'degraded';

export interface ItemValidationReport {
  specificationId: string;
  buildId: string;
  state: BuildState;
  structuralIssues: string[];
  requirements: RequirementResult[];
  tests: AcceptanceTest[];
  missingAcceptanceTests: string[];
  summary: string;
}


/** Convert recovered component interfaces into build evidence without inventing capacities.
 * Components with reported faults remain visible to the builder but are not assumed functional.
 */
export function capabilitiesFromRecoveredComponents(components: readonly ObjectComponentInstance[]): CapabilityEvidence[] {
  return components.flatMap((component) => component.interfaces.map((interfaceId) => ({
    capability: interfaceId,
    interface: interfaceId,
    available: component.recovered && component.condition > 0.05 && component.faults.length === 0,
    condition: component.condition,
    faults: [...component.faults],
    providedBy: `${component.name} (${component.id})`,
  })));
}

function findProvider(
  requirement: FunctionalRequirement,
  capabilities: CapabilityEvidence[],
): CapabilityEvidence | undefined {
  return capabilities.find((candidate) => candidate.capability === requirement.capability
    && candidate.available
    && (!requirement.interface || candidate.interface === requirement.interface));
}

/**
 * Validate a physical build against a capability-based functional contract.
 * No exact component names or blueprint recipes are required.
 */
export function validateItemBuild(
  specification: ItemSpecification,
  build: BuildInstance,
): ItemValidationReport {
  const requirements = specification.requirements.map((requirement): RequirementResult => {
    const anyCapability = build.capabilities.find((candidate) => candidate.capability === requirement.capability);
    const provider = findProvider(requirement, build.capabilities);

    if (!provider) {
      const status = anyCapability ? 'incompatible' : 'missing';
      return {
        requirementId: requirement.id,
        label: requirement.label,
        status,
        explanation: anyCapability
          ? `A provider exists, but it does not satisfy the required interface${requirement.interface ? ` "${requirement.interface}"` : ''} or is unavailable.`
          : `No component or subsystem currently provides ${requirement.capability}.`,
        minimum: requirement.minimum,
        unit: requirement.unit,
      };
    }

    if (requirement.minimum !== undefined && (provider.value === undefined || provider.value < requirement.minimum)) {
      return {
        requirementId: requirement.id,
        label: requirement.label,
        status: 'insufficient',
        explanation: provider.value === undefined
          ? 'The capability is present but has no measured capacity.'
          : `Measured ${provider.value}${provider.unit ? ` ${provider.unit}` : ''}; requires at least ${requirement.minimum}${requirement.unit ? ` ${requirement.unit}` : ''}.`,
        providedBy: provider.providedBy,
        actual: provider.value,
        minimum: requirement.minimum,
        unit: requirement.unit,
      };
    }

    return {
      requirementId: requirement.id,
      label: requirement.label,
      status: 'satisfied',
      explanation: provider.providedBy
        ? `Provided by ${provider.providedBy}.`
        : 'Required capability is available.',
      providedBy: provider.providedBy,
      actual: provider.value,
      minimum: requirement.minimum,
      unit: requirement.unit,
    };
  });

  const missingAcceptanceTests = specification.acceptanceTestIds.filter(
    (id) => !build.tests.some((test) => test.id === id),
  );
  const selectedTests = build.tests.filter((test) => specification.acceptanceTestIds.includes(test.id));
  const requiredFailed = requirements.some((result) => {
    const requirement = specification.requirements.find((item) => item.id === result.requirementId);
    return requirement?.severity === 'required' && result.status !== 'satisfied';
  });
  const failedTests = selectedTests.filter((test) => !test.passed);
  const structuralIssues = [...build.structuralIssues];
  const optionalIssues = requirements.some((result) => {
    const requirement = specification.requirements.find((item) => item.id === result.requirementId);
    return requirement?.severity === 'optional' && result.status !== 'satisfied';
  });

  let state: BuildState;
  let summary: string;
  if (structuralIssues.length) {
    state = 'invalid-construction';
    summary = `Construction has ${structuralIssues.length} structural issue(s) to resolve.`;
  } else if (requiredFailed) {
    state = 'incomplete';
    summary = 'One or more minimum functional requirements are not satisfied.';
  } else if (missingAcceptanceTests.length) {
    state = 'prototype';
    summary = 'Minimum capabilities are present; operational testing is still required.';
  } else if (failedTests.length) {
    state = 'degraded';
    summary = `${failedTests.length} operational test(s) failed. Diagnose the measured results.`;
  } else if (optionalIssues) {
    state = 'functional';
    summary = 'The item meets its minimum function. Optional capabilities remain available for improvement.';
  } else {
    state = 'functional';
    summary = 'The item meets its functional requirements and passed its acceptance tests.';
  }

  return {
    specificationId: specification.id,
    buildId: build.id,
    state,
    structuralIssues,
    requirements,
    tests: selectedTests,
    missingAcceptanceTests,
    summary,
  };
}
