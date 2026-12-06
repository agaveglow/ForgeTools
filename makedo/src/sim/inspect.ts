// Inspecting a rig: rules only. The player walks up, presses inspect, and looks at one
// area at a time (each wheel, the engine bay, the underside, the dashboard). Each area
// has a few checks: look, measure, turn the key. What a check finds is written to the
// job notebook. The player is never told the answer outright: they gather clues.

import { ITEMS, type ItemId } from './data/items';
import { PARTS } from './data/modules';
import { canStart, engineDef, frameDef, rigStats, wheelDef } from './rig';
import type { Vehicle } from './types';

export type InspectArea = 'wheelFL' | 'wheelFR' | 'wheelRL' | 'wheelRR' | 'engineBay' | 'underside' | 'dashboard';
export type CheckId = 'wheel' | 'brakes' | 'engine' | 'battery' | 'voltage' | 'exhaust' | 'fuelGauge' | 'key';

/** The order areas come round in as you step through them. */
export const AREA_ORDER: InspectArea[] = ['wheelFL', 'engineBay', 'wheelFR', 'wheelRR', 'underside', 'wheelRL', 'dashboard'];

export const AREA_NAMES: Record<InspectArea, string> = {
  wheelFL: 'Front-left wheel',
  wheelFR: 'Front-right wheel',
  wheelRL: 'Rear-left wheel',
  wheelRR: 'Rear-right wheel',
  engineBay: 'Engine bay',
  underside: 'Underneath',
  dashboard: 'Dashboard',
};

interface CheckDef {
  label: string;
  /** A tool you must carry to do it. */
  needs?: ItemId;
}

export const CHECKS: Record<CheckId, CheckDef> = {
  wheel: { label: 'Look at the wheel' },
  brakes: { label: 'Look at the brake through the spokes' },
  engine: { label: 'Look at the engine' },
  battery: { label: 'Look at the battery' },
  voltage: { label: 'Measure the battery', needs: 'multimeter' },
  exhaust: { label: 'Look at the exhaust' },
  fuelGauge: { label: 'Check the fuel gauge' },
  key: { label: 'Turn the key' },
};

const WHEEL_INDEX: Partial<Record<InspectArea, number>> = { wheelFL: 0, wheelFR: 1, wheelRL: 2, wheelRR: 3 };

/** Which checks each area offers. Only the front wheels have the (0.1) brakes. */
export function areaChecks(area: InspectArea): CheckId[] {
  switch (area) {
    case 'wheelFL':
    case 'wheelFR':
      return ['wheel', 'brakes'];
    case 'wheelRL':
    case 'wheelRR':
      return ['wheel'];
    case 'engineBay':
      return ['engine', 'battery', 'voltage'];
    case 'underside':
      return ['exhaust'];
    case 'dashboard':
      return ['fuelGauge', 'key'];
  }
}

/**
 * Where an area is on the rig, and where the camera looks from, in the rig's own space
 * (+Z forward, +X left, Y up). Worked out from the frame and body sizes.
 */
export function areaView(v: Vehicle, area: InspectArea) {
  const f = frameDef(v.frame);
  const s = rigStats(v);
  const i = WHEEL_INDEX[area];
  if (i !== undefined) {
    const side = i % 2 === 0 ? 1 : -1;
    const z = i < 2 ? f.frontAxle : f.rearAxle;
    const x = side * (f.track / 2);
    return { at: { x, y: 0.4, z }, from: { x: x + side * 2.2, y: 1.3, z: z + (i < 2 ? 1.4 : -1.4) } };
  }
  switch (area) {
    case 'engineBay':
      return { at: { x: 0, y: f.deckHeight + 0.4, z: s.length / 2 - 0.7 }, from: { x: 0.9, y: s.height + 1.0, z: s.length / 2 + 2.0 } };
    case 'underside':
      return { at: { x: 0, y: 0.25, z: -0.4 }, from: { x: s.width / 2 + 1.6, y: 0.45, z: -0.6 } };
    default: // dashboard: through the driver's (right-hand) door
      return { at: { x: 0, y: f.deckHeight + 0.7, z: s.length / 2 - 1.1 }, from: { x: -s.width / 2 - 2.6, y: f.deckHeight + 2.0, z: s.length / 2 - 0.6 } };
  }
}

export interface Finding {
  text: string;
  /** True if this is something wrong. */
  problem: boolean;
  /**
   * Which fault it points at, so two clues about the same thing (the multimeter and
   * "just a click" both say the battery) count as one problem in the notebook.
   */
  fault?: string;
}

/** What a beginner can tell from a condition, in words. */
function looks(c: number) {
  return c >= 0.85 ? 'good' : c >= 0.6 ? 'used but fine' : c >= 0.3 ? 'worn' : 'nearly scrap';
}

/** Battery charge to a voltage reading. Under 12.2 V a battery won't turn an engine over. */
export function batteryVolts(charge: number) {
  return 11.6 + 1.1 * Math.max(0, Math.min(1, charge));
}

/** Do one check and say what you find. */
export function runCheck(v: Vehicle, area: InspectArea, check: CheckId): Finding {
  const i = WHEEL_INDEX[area];
  switch (check) {
    case 'wheel': {
      const w = v.wheels[i ?? 0];
      const fault = `wheel-${area}`;
      if (!w) return { text: 'No wheel. Just a bare hub, and that corner is down on the ground.', problem: true, fault };
      const wd = wheelDef(w);
      const hub = frameDef(v.frame).boltPattern;
      if (wd.boltPattern !== hub) {
        return { text: `${wd.name}, ${studs(wd.boltPattern)}: won't fit this ${studs(hub)} hub.`, problem: true, fault };
      }
      return { text: `${wd.name}. Tyre looks ${looks(w.condition)}.`, problem: w.condition < 0.3, fault };
    }
    case 'brakes': {
      const pads = v.parts.brakePads;
      const cal = v.parts.caliper;
      const bits: string[] = [];
      let problem = false;
      if (!cal) {
        bits.push('No caliper.');
        problem = true;
      } else if (cal.seized) {
        bits.push('Caliper rusted solid, so the wheel will not turn.');
        problem = true;
      }
      if (!pads) {
        bits.push('No pads at all.');
        problem = true;
      } else if (pads.condition < 0.1) {
        bits.push('Pads worn down to the metal.');
        problem = true;
      } else bits.push(`Pads look ${looks(pads.condition)}.`);
      if (!problem && cal) bits.unshift('Caliper moves freely.');
      return { text: bits.join(' '), problem, fault: 'brakes' };
    }
    case 'engine': {
      if (!v.engine) return { text: "No engine. Someone's had it out.", problem: true, fault: 'engine' };
      return { text: `${engineDef(v.engine).name}. Looks ${looks(v.engine.condition)}.`, problem: false };
    }
    case 'battery': {
      const b = v.parts.battery;
      if (!b) return { text: 'No battery. Just the clamp and two loose leads.', problem: true, fault: 'battery' };
      return { text: `${PARTS[b.def].name}, terminals a bit furry. Looks ${looks(b.condition)}.`, problem: false };
    }
    case 'voltage': {
      const b = v.parts.battery;
      if (!b) return { text: 'Nothing to measure: no battery.', problem: true, fault: 'battery' };
      const volts = batteryVolts(b.charge ?? 0);
      if (volts < 12.2) return { text: `${volts.toFixed(1)} V. Flat: it needs charging, or a better battery.`, problem: true, fault: 'battery' };
      return { text: `${volts.toFixed(1)} V. Charged.`, problem: false };
    }
    case 'exhaust': {
      const ex = v.parts.exhaust;
      if (!ex) return { text: 'No exhaust mid-section, just a gap in the pipe.', problem: true, fault: 'exhaust' };
      if (ex.holed) return { text: 'Exhaust mid-section rusted through. It will roar.', problem: true, fault: 'exhaust' };
      return { text: `Exhaust looks ${looks(ex.condition)}.`, problem: false };
    }
    case 'fuelGauge': {
      const cap = rigStats(v).fuelCapacity;
      if (v.fuel <= 0.01) return { text: 'Needle on empty. The tank is dry.', problem: true, fault: 'fuel' };
      return { text: `About ${Math.round((v.fuel / cap) * 4)}/4 of a tank.`, problem: false };
    }
    case 'key': {
      if (!v.engine) return { text: 'Nothing happens. There is no engine.', problem: true, fault: 'engine' };
      const b = v.parts.battery;
      if (!b) return { text: 'Nothing at all. No battery.', problem: true, fault: 'battery' };
      if (batteryVolts(b.charge ?? 0) < 12.2) return { text: 'Just a click. Sounds like the battery.', problem: true, fault: 'battery' };
      if (v.fuel <= 0.01) return { text: 'It cranks but never fires. No fuel?', problem: true, fault: 'fuel' };
      return canStart(v)
        ? { text: 'It fires up!', problem: false }
        : { text: 'It cranks but something is wrong.', problem: true };
    }
  }
}

/** Can you do this check with what you carry? Returns the missing tool's name, if any. */
export function missingTool(check: CheckId, has: (id: ItemId) => boolean): string | undefined {
  const need = CHECKS[check].needs;
  return need && !has(need) ? ITEMS[need].name : undefined;
}

function studs(pattern: string) {
  return `${pattern.split('x')[0]}-stud`;
}
