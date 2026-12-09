import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const { diagnoseComponent, diagnoseAssembly } = await server.ssrLoadModule('/src/sim/componentDiagnostics.ts');
  const component = (id, condition, faults = []) => ({
    id, slot: id, def: id, name: id, material: 'circuit-board',
    interfaces: ['power.dc'], condition, faults, recovered: true,
  });

  const healthy = diagnoseComponent(component('healthy', 0.92));
  assert.equal(healthy.health, 'good');
  assert.equal(healthy.findings.length, 0);
  assert.match(healthy.summary, /Functional testing is still required/);

  const corroded = diagnoseComponent(component('corroded', 0.6, ['corroded contacts']));
  assert.equal(corroded.findings[0].category, 'contamination');
  assert.equal(corroded.repairableAtBench, true);
  const dryBearing = diagnoseComponent(component('dry-bearing', 0.6, ['dry bearing']));
  assert.equal(dryBearing.repairableAtBench, true);
  const wornBearing = diagnoseComponent(component('worn-bearing', 0.6, ['worn bearing']));
  assert.equal(wornBearing.repairableAtBench, false, 'major mechanical wear must not be advertised as a simple bench service');
  assert.ok(corroded.findings[0].suggestedChecks.length > 0);

  const burnt = diagnoseComponent(component('burnt', 0.4, ['burnt trace']));
  assert.equal(burnt.findings[0].category, 'electrical');
  assert.equal(burnt.findings[0].severity, 'critical');
  assert.equal(burnt.repairableAtBench, false);

  const critical = diagnoseComponent(component('critical', 0.12, ['worn bearing']));
  assert.equal(critical.health, 'critical');
  assert.equal(critical.findings[0].severity, 'critical');

  const lowCondition = diagnoseComponent(component('worn', 0.32));
  assert.equal(lowCondition.findings.length, 1);
  assert.match(lowCondition.findings[0].fault, /Low measured condition/);

  const reports = diagnoseAssembly([
    component('a', 0.9),
    component('b', 0.3, ['failed capacitor']),
  ]);
  assert.equal(reports.length, 2);
  assert.equal(reports[1].findings[0].category, 'electrical');
  console.log('Component diagnostics checks passed: health bands, fault classification, severity, bench suitability and assembly reports.');
} finally {
  await server.close();
}
