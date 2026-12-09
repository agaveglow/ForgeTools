import type { CircuitBoard, CircuitConnection, CircuitTestResult } from '../types';

export const CIRCUIT_COMPONENTS = {
  battery: { name: '12 V battery', cost: 1, voltage: 12 },
  switch: { name: 'Toggle switch', cost: 1, voltage: 0 },
  fuse: { name: '50 mA glass fuse', cost: 1, rating: 0.05 },
  resistor: { name: 'Current-limiting resistor', cost: 1, resistance: 470 },
  led: { name: 'Indicator LED', cost: 1, voltage: 2 },
} as const;

export const CIRCUIT_BUILD_ORDER = ['battery', 'switch', 'fuse', 'resistor', 'led'] as const;
export type CircuitKind = keyof typeof CIRCUIT_COMPONENTS;

export function newCircuitBoard(): CircuitBoard {
  return { components: [], connections: [], sourceIndex: 0, targetIndex: 1 };
}

function freeTerminal(board: CircuitBoard, componentId: string): 0 | 1 | undefined {
  for (const terminal of [0, 1] as const) {
    const used = board.connections.some((wire) =>
      (wire.a.componentId === componentId && wire.a.terminal === terminal) ||
      (wire.b.componentId === componentId && wire.b.terminal === terminal));
    if (!used) return terminal;
  }
  return undefined;
}

/** Connect the first free terminal on each selected component. Each terminal accepts one wire. */
export function connectCircuitComponents(board: CircuitBoard): boolean {
  const a = board.components[board.sourceIndex];
  const b = board.components[board.targetIndex];
  if (!a || !b || a.id === b.id) return false;
  const duplicateIndex = board.connections.findIndex((wire) =>
    (wire.a.componentId === a.id && wire.b.componentId === b.id) ||
    (wire.a.componentId === b.id && wire.b.componentId === a.id));
  if (duplicateIndex >= 0) {
    board.connections.splice(duplicateIndex, 1);
    board.lastTest = undefined;
    return true;
  }
  const aTerminal = freeTerminal(board, a.id);
  const bTerminal = freeTerminal(board, b.id);
  if (aTerminal === undefined || bTerminal === undefined) return false;
  board.connections.push({
    a: { componentId: a.id, terminal: aTerminal },
    b: { componentId: b.id, terminal: bTerminal },
  });
  board.lastTest = undefined;
  return true;
}

function otherEnd(wire: CircuitConnection, componentId: string, terminal: 0 | 1) {
  return wire.a.componentId === componentId && wire.a.terminal === terminal ? wire.b : wire.a;
}

/** Trace current from battery +, through the component chain, to battery -. */
export function testCircuit(board: CircuitBoard, testedAt: number): CircuitTestResult {
  const get = (kind: CircuitKind) => board.components.find((part) => part.kind === kind);
  const battery = get('battery');
  const toggle = get('switch');
  const fuse = get('fuse');
  const resistor = get('resistor');
  const led = get('led');
  if (!battery || !toggle || !fuse || !resistor || !led || board.components.length !== 5) {
    return { status: 'incomplete', message: 'Board incomplete: fit a battery, switch, fuse, resistor and LED', voltage: 0, testedAt };
  }
  const terminalUsed = (id: string, terminal: 0 | 1) => board.connections.some((wire) =>
    (wire.a.componentId === id && wire.a.terminal === terminal) ||
    (wire.b.componentId === id && wire.b.terminal === terminal));
  if (board.connections.length < 5 ||
      board.components.some((part) => !terminalUsed(part.id, 0) || !terminalUsed(part.id, 1))) {
    return { status: 'open', message: 'Open circuit: one or more terminals are not connected', voltage: 0, testedAt };
  }

  const visited = new Set<string>();
  let currentId = battery.id;
  let terminal: 0 | 1 = 0; // battery terminal 0 is positive
  for (let step = 0; step < 5; step++) {
    const wire = board.connections.find((item) =>
      (item.a.componentId === currentId && item.a.terminal === terminal) ||
      (item.b.componentId === currentId && item.b.terminal === terminal));
    if (!wire) return { status: 'open', message: 'Open circuit: current cannot leave the battery', voltage: 0, testedAt };
    const next = otherEnd(wire, currentId, terminal);
    if (next.componentId === battery.id) {
      if (next.terminal !== 1 || visited.size !== 4) {
        return { status: 'short', message: 'Short circuit: battery terminals are bridged incorrectly', voltage: 0, testedAt };
      }
      break;
    }
    const part = board.components.find((item) => item.id === next.componentId);
    if (!part || visited.has(part.id)) {
      return { status: 'short', message: 'Short circuit or duplicate connection detected', voltage: 0, testedAt };
    }
    visited.add(part.id);
    if (part.kind === 'led' && next.terminal !== 0) {
      return { status: 'reversed', message: 'LED polarity is reversed: swap its connections', voltage: 0, testedAt };
    }
    if (part.kind === 'switch' && (!part.closed || part.condition < 0.1)) {
      return { status: 'open', message: 'Switch is open: close it to complete the circuit', voltage: 0, testedAt };
    }
    if (part.kind === 'resistor' && part.condition < 0.1) {
      return { status: 'open', message: 'Resistor is damaged: replace it', voltage: 0, testedAt };
    }
    currentId = part.id;
    terminal = next.terminal === 0 ? 1 : 0;
  }

  if (visited.size !== 4 || !visited.has(toggle.id) || !visited.has(fuse.id) || !visited.has(resistor.id) || !visited.has(led.id)) {
    return { status: 'short', message: 'Circuit path bypasses a component or returns to the wrong terminal', voltage: 0, testedAt };
  }
  if (led.condition < 0.1) return { status: 'open', message: 'LED has failed open: replace the indicator', voltage: 0, testedAt };
  const voltage = Math.max(0, (CIRCUIT_COMPONENTS.battery.voltage - CIRCUIT_COMPONENTS.led.voltage) * (battery.charge ?? 1) * battery.condition);
  const effectiveResistance = (resistor.resistanceOhms ?? CIRCUIT_COMPONENTS.resistor.resistance) / Math.max(0.1, resistor.condition);
  const current = voltage / effectiveResistance;
  if ((battery.charge ?? 1) < 0.05) return { status: 'open', message: 'Battery is discharged: recharge or replace it', voltage: 0, testedAt };
  if (current > CIRCUIT_COMPONENTS.fuse.rating) {
    fuse.condition = 0;
    return { status: 'open', message: 'Overcurrent: the 50 mA fuse has blown. Replace it before testing again', voltage: 0, testedAt };
  }
  const result: CircuitTestResult = current >= 0.001
    ? { status: 'powered', message: `Circuit live: ${voltage.toFixed(1)} V, ${(current * 1000).toFixed(1)} mA through the LED`, voltage, testedAt }
    : { status: 'open', message: 'Current is too low to illuminate the LED', voltage, testedAt };
  return result;
}
