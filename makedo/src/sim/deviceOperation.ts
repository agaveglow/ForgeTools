/**
 * First operational device simulation: a reconstructed portable radio.
 *
 * This module is deterministic and simulation-only. The client supplies the
 * current signal environment and controls; this function evaluates the actual
 * assembled component graph and returns observable device behaviour.
 */
import type { DeviceAssembly } from './deviceAssembly';

export interface RadioSignal {
  stationId: string;
  name: string;
  frequencyMHz: number;
  strength: number;
}

export interface RadioOperatingInput {
  tunedFrequencyMHz: number;
  volume: number;
  supplyVoltage: number;
  signal: RadioSignal | null;
}

export type RadioState = 'unpowered' | 'incomplete' | 'searching' | 'receiving' | 'weak-signal';

export interface RadioOperatingResult {
  state: RadioState;
  powered: boolean;
  stationName: string | null;
  frequencyMHz: number;
  signalQuality: number;
  audioLevel: number;
  powerDrawWatts: number;
  faults: string[];
  explanation: string;
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));

function hasConnection(assembly: DeviceAssembly, leftInterface: string, rightInterface: string): boolean {
  return assembly.connections.some((connection) =>
    (connection.a.interfaceId === leftInterface && connection.b.interfaceId === rightInterface)
    || (connection.a.interfaceId === rightInterface && connection.b.interfaceId === leftInterface));
}

function hasHealthyComponent(assembly: DeviceAssembly, interfaceId: string): boolean {
  return assembly.components.some((component) =>
    component.interfaces.includes(interfaceId)
    && component.recovered
    && component.condition >= 0.2
    && component.faults.length === 0);
}

/** Evaluate one radio tick. Frequencies are MHz, supply voltage is volts, and
 * volume/signal strength are normalised 0..1 values. */
export function simulateRadio(assembly: DeviceAssembly, input: RadioOperatingInput): RadioOperatingResult {
  const faults: string[] = [];
  const board = assembly.components.find((component) =>
    component.interfaces.includes('signal.receive') && component.interfaces.includes('audio.output'));
  if (!board) faults.push('Receiver board is missing.');
  else if (!board.recovered || board.condition < 0.2 || board.faults.length) {
    faults.push('Receiver board is damaged or unavailable.');
  }

  const requiredPaths: Array<[string, string, string]> = [
    ['power.dc', 'power.input', 'Power supply path is not connected.'],
    ['signal.receive', 'rf.receive', 'Aerial path is not connected.'],
    ['audio.output', 'audio.input', 'Speaker path is not connected.'],
    ['input.analog', 'input.analog', 'Tuning controls are not connected.'],
  ];
  for (const [a, b, message] of requiredPaths) {
    if (!hasConnection(assembly, a, b)) faults.push(message);
  }

  const healthyInterfaces = ['power.dc', 'power.input', 'signal.receive', 'rf.receive',
    'audio.output', 'audio.input', 'input.analog'];
  for (const interfaceId of healthyInterfaces) {
    if (!hasHealthyComponent(assembly, interfaceId)) {
      faults.push(`No healthy component provides ${interfaceId}.`);
    }
  }

  const supplyVoltage = clamp(input.supplyVoltage, 0, 24);
  const frequencyMHz = clamp(input.tunedFrequencyMHz, 87.5, 108);
  const powerPathFault = faults.some((fault) =>
    fault.includes('Power supply') || fault.includes('power.dc') || fault.includes('power.input'));
  const powered = supplyVoltage >= 3 && !powerPathFault;
  if (!powered) {
    if (supplyVoltage < 3) faults.push('Supply voltage is below the radio operating threshold (3 V).');
    return {
      state: 'unpowered', powered: false, stationName: null, frequencyMHz,
      signalQuality: 0, audioLevel: 0, powerDrawWatts: 0,
      faults: [...new Set(faults)],
      explanation: 'The radio has no usable power supply.',
    };
  }

  // A powered but incomplete device may draw standby power, but must never
  // report reception or audio until every required signal path is healthy.
  if (faults.length) {
    return {
      state: 'incomplete', powered: true, stationName: null, frequencyMHz,
      signalQuality: 0, audioLevel: 0, powerDrawWatts: 0.15,
      faults: [...new Set(faults)],
      explanation: 'The radio has power, but a component or connection fault prevents operation.',
    };
  }

  const volume = clamp(input.volume, 0, 1);
  const signal = input.signal;
  const frequencyError = signal ? Math.abs(signal.frequencyMHz - frequencyMHz) : Infinity;
  const tuningFactor = signal ? clamp(1 - frequencyError / 0.35, 0, 1) : 0;
  const signalQuality = signal
    ? Math.round(clamp(signal.strength, 0, 1) * tuningFactor * 100) / 100
    : 0;
  const stationName = signal && signalQuality >= 0.25 ? signal.name : null;
  const state: RadioState = !signal || signalQuality < 0.08
    ? 'searching'
    : signalQuality < 0.25 ? 'weak-signal' : 'receiving';
  const audioLevel = Math.round(signalQuality * volume * 100) / 100;
  const powerDrawWatts = Math.round((0.35 + volume * 0.45 + signalQuality * 0.2) * 100) / 100;

  return {
    state, powered: true, stationName, frequencyMHz, signalQuality,
    audioLevel, powerDrawWatts, faults: [],
    explanation: state === 'receiving'
      ? `Receiving ${signal!.name} at ${frequencyMHz.toFixed(2)} MHz.`
      : state === 'weak-signal'
        ? 'A weak signal is present; improve aerial condition or tune more accurately.'
        : 'The radio is powered but no usable station is tuned.',
  };
}
