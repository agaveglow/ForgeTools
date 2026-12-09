import type { CircuitComponent, GeneratorState } from '../types';

/**
 * Advance the yard generator and the electronics battery by in-game hours.
 * A fuel can provides two hours; the generator charges at 50% per hour.
 * A live circuit draws 15% battery charge per hour.
 */
export function advanceGenerator(
  generator: GeneratorState,
  battery: CircuitComponent | undefined,
  gameHours: number,
  circuitPowered: boolean,
) {
  if (!Number.isFinite(gameHours) || gameHours <= 0) return;
  if (battery && circuitPowered) {
    battery.charge = Math.max(0, (battery.charge ?? 1) - gameHours * 0.15);
  }
  if (!generator.running) return;
  if (battery && (battery.charge ?? 1) >= 1) {
    generator.running = false;
    return;
  }
  generator.fuelHours = Math.max(0, generator.fuelHours - gameHours);
  if (battery) battery.charge = Math.min(1, (battery.charge ?? 1) + gameHours * 0.5);
  if (generator.fuelHours <= 0 || (battery && (battery.charge ?? 1) >= 1)) {
    generator.running = false;
  }
}
