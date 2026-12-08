/** Pure fuel transfer rules. Fuel is measured in cans; one full can holds 1.0 unit. */
export interface FuelTransfer {
  fuel: number;
  added: number;
  remaining: number;
}

export function refuelFromCan(currentFuel: number, capacity: number, canFuel = 1): FuelTransfer {
  if (![currentFuel, capacity, canFuel].every(Number.isFinite)
    || currentFuel < 0 || capacity < 0 || canFuel < 0 || currentFuel > capacity) {
    throw new Error('Fuel amounts must be finite, non-negative and within tank capacity');
  }
  const added = Math.min(canFuel, capacity - currentFuel);
  return {
    fuel: currentFuel + added,
    added,
    remaining: Math.max(0, canFuel - added),
  };
}
