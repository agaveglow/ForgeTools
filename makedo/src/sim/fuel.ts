/** Pure fuel transfer rules. Fuel is measured in cans; one full can holds 1.0 unit. */
export interface FuelTransfer {
  fuel: number;
  added: number;
  remaining: number;
}

export function refuelFromCan(currentFuel: number, capacity: number, canFuel = 1): FuelTransfer {
  if (![currentFuel, capacity, canFuel].every(Number.isFinite)
    || currentFuel < 0 || capacity < 0 || canFuel < 0 || canFuel > 1 || currentFuel > capacity) {
    throw new Error('Fuel amounts must be finite, non-negative and within tank capacity');
  }
  const added = Math.min(canFuel, capacity - currentFuel);
  return {
    fuel: currentFuel + added,
    added,
    remaining: Math.max(0, canFuel - added),
  };
}

/** Move a measured amount of fuel from a wreck's tank into a reusable can. */
export function siphonIntoCan(canFuel: number, canCapacity: number, sourceFuel: number, requested = 0.25) {
  if (![canFuel, canCapacity, sourceFuel, requested].every(Number.isFinite)
    || canFuel < 0 || canCapacity < 0 || sourceFuel < 0 || requested <= 0
    || canFuel > canCapacity) {
    throw new Error('Siphon amounts must be finite, non-negative and within container capacity');
  }
  const transferred = Math.min(requested, sourceFuel, canCapacity - canFuel);
  return {
    canFuel: canFuel + transferred,
    sourceFuel: sourceFuel - transferred,
    transferred,
  };
}
