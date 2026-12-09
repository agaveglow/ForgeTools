import type { CircuitComponent } from './types';

/** The workshop battery is modelled as a 12 V, 7 Ah unit (84 Wh). */
export const DEVICE_BATTERY_CAPACITY_WH = 84;

export interface BatteryLoadResult {
  battery: CircuitComponent;
  supplied: boolean;
  requestedWh: number;
  deliveredWh: number;
  remainingCharge: number;
  reason: string;
}

/**
 * Apply a device's electrical load to the existing electronics-bench battery.
 * Time is expressed in in-game hours, matching the world clock and generator.
 * The input is never mutated; callers replace the saved component with result.battery.
 */
export function applyBatteryLoad(
  battery: CircuitComponent | undefined,
  powerDrawWatts: number,
  gameHours: number,
  capacityWh = DEVICE_BATTERY_CAPACITY_WH,
): BatteryLoadResult {
  const validBattery = !!battery && battery.kind === 'battery';
  const validLoad = Number.isFinite(powerDrawWatts) && powerDrawWatts >= 0;
  const validTime = Number.isFinite(gameHours) && gameHours >= 0;
  const validCapacity = Number.isFinite(capacityWh) && capacityWh > 0;

  if (!validBattery || !validLoad || !validTime || !validCapacity) {
    return {
      battery: battery ? { ...battery } : { id: 'missing-battery', kind: 'battery', condition: 0, charge: 0 },
      supplied: false,
      requestedWh: 0,
      deliveredWh: 0,
      remainingCharge: 0,
      reason: !validBattery ? 'A valid battery is not installed.'
        : !validLoad ? 'Power draw must be a finite, non-negative value.'
          : !validTime ? 'Elapsed game time must be finite and non-negative.'
            : 'Battery capacity must be finite and greater than zero.',
    };
  }

  const current = battery!;
  const charge = Math.max(0, Math.min(1, current.charge ?? 1));
  const requestedWh = powerDrawWatts * gameHours;
  const availableWh = capacityWh * charge * Math.max(0, Math.min(1, current.condition));
  const deliveredWh = Math.min(requestedWh, availableWh);
  const remainingWh = Math.max(0, availableWh - deliveredWh);
  const effectiveCapacityWh = capacityWh * Math.max(0, Math.min(1, current.condition));
  const remainingCharge = effectiveCapacityWh > 0
    ? Math.max(0, Math.min(1, remainingWh / effectiveCapacityWh))
    : 0;

  return {
    battery: { ...current, charge: remainingCharge },
    supplied: requestedWh === 0 || deliveredWh >= requestedWh,
    requestedWh,
    deliveredWh,
    remainingCharge,
    reason: deliveredWh >= requestedWh
      ? 'Battery supplied the requested load.'
      : 'Battery depleted before the requested load could be supplied.',
  };
}
