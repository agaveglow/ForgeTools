import type { World } from './types';
import type { RadioSignal } from './deviceOperation';

export interface RadioTransmitter extends RadioSignal {
  x: number;
  z: number;
  rangeMetres: number;
  power: number;
}

const STATION_NAMES = ['Graft Local', 'Northline Radio', 'Moorland FM', 'Relay 7', 'Community Voice'];
const FREQUENCIES = [88.1, 91.4, 94.7, 99.5, 103.2, 106.6];
const hash = (value: number) => {
  let x = value | 0;
  x ^= x >>> 16; x = Math.imul(x, 0x7feb352d);
  x ^= x >>> 15; x = Math.imul(x, 0x846ca68b);
  x ^= x >>> 16;
  return x >>> 0;
};
const random01 = (seed: number, index: number) => hash(seed ^ Math.imul(index + 1, 0x9e3779b1)) / 0x100000000;

/** Stable transmitters generated from the world seed; no runtime randomness or save duplication. */
export function createRadioTransmitters(world: Pick<World, 'seed' | 'bounds'>): RadioTransmitter[] {
  const { minX, maxX, minZ, maxZ } = world.bounds;
  const width = maxX - minX;
  const depth = maxZ - minZ;
  if (![minX, maxX, minZ, maxZ].every(Number.isFinite) || width <= 0 || depth <= 0) return [];

  return STATION_NAMES.slice(0, 4).map((name, index) => {
    const edge = index % 2 === 0 ? 0.08 : 0.92;
    const alongX = random01(world.seed, index * 3);
    const alongZ = random01(world.seed, index * 3 + 1);
    const x = index < 2 ? minX + width * edge : minX + width * alongX;
    const z = index < 2 ? minZ + depth * alongZ : minZ + depth * (index === 2 ? 0.08 : 0.92);
    return {
      stationId: `radio-${hash(world.seed + index).toString(16)}`,
      name,
      frequencyMHz: FREQUENCIES[(hash(world.seed + index * 17) % FREQUENCIES.length)],
      strength: 1,
      x, z,
      rangeMetres: 520 + random01(world.seed, index * 3 + 2) * 380,
      power: 0.65 + random01(world.seed, index * 3 + 2) * 0.35,
    };
  });
}

function segmentIntersectsRect(
  ax: number, az: number, bx: number, bz: number,
  minX: number, minZ: number, maxX: number, maxZ: number,
): boolean {
  let tMin = 0, tMax = 1;
  const dx = bx - ax, dz = bz - az;
  for (const [origin, delta, min, max] of [
    [ax, dx, minX, maxX], [az, dz, minZ, maxZ],
  ]) {
    if (Math.abs(delta) < 1e-9) {
      if (origin < min || origin > max) return false;
      continue;
    }
    let near = (min - origin) / delta;
    let far = (max - origin) / delta;
    if (near > far) [near, far] = [far, near];
    tMin = Math.max(tMin, near);
    tMax = Math.min(tMax, far);
    if (tMin > tMax) return false;
  }
  return tMax > 0.015 && tMin < 0.985;
}

/** Return the strongest audible-band FM station at a position, including building attenuation. */
export function radioSignalAt(
  world: Pick<World, 'seed' | 'bounds' | 'blocks'>,
  x: number,
  z: number,
  tunedFrequencyMHz?: number,
): RadioSignal | null {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  const transmitters = createRadioTransmitters(world);
  let best: RadioSignal | null = null;
  for (const station of transmitters) {
    const distance = Math.hypot(station.x - x, station.z - z);
    if (distance >= station.rangeMetres) continue;
    const distanceStrength = Math.pow(1 - distance / station.rangeMetres, 1.35) * station.power;
    let attenuation = 1;
    for (const block of world.blocks) {
      if (block.solid === false) continue;
      if (segmentIntersectsRect(x, z, station.x, station.z,
        block.x - block.w / 2, block.z - block.d / 2,
        block.x + block.w / 2, block.z + block.d / 2)) attenuation *= 0.58;
      if (attenuation < 0.08) break;
    }
    const strength = Math.max(0, Math.min(1, distanceStrength * attenuation));
    if (strength < 0.025) continue;
    if (tunedFrequencyMHz !== undefined
      && Math.abs(station.frequencyMHz - tunedFrequencyMHz) > 1.2) continue;
    if (!best || strength > best.strength) {
      best = {
        stationId: station.stationId,
        name: station.name,
        frequencyMHz: station.frequencyMHz,
        strength: Math.round(strength * 1000) / 1000,
      };
    }
  }
  return best;
}
