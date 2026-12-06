// Clear Line palette and the time-of-day shift.

import * as THREE from 'three';
import type { PaletteKey } from '../sim/types';

export const PALETTE: Record<PaletteKey, string> = {
  sand: '#EBD9B4',
  terracotta: '#D9744A',
  sage: '#A9C4A2',
  teal: '#3F8C8C',
  sky: '#DCEFF0',
  ink: '#1E1E24',
  gritstone: '#D8CDB8',
  slate: '#6E7681',
  // Extra ground tones, mixed from the main palette.
  tarmac: '#8A8C8E',
  grass: '#BFD3A8',
  moor: '#A89C7E',
  rust: '#B0603E',
  cream: '#F4EBD6',
  // Moorland: heather and dead bracken.
  heather: '#A88BA2',
  bracken: '#C4925F',
};

export const INK = PALETTE.ink;

interface Mood {
  hour: number;
  name: string;
  /** Multiplies every colour. */
  tint: [number, number, number];
  sky: string;
  /** How dark the one shadow tone is (1 = no shadow). */
  shadow: number;
}

// Key moments of the day; colours blend between them.
const MOODS: Mood[] = [
  { hour: 0, name: 'Night', tint: [0.34, 0.38, 0.58], sky: '#1F2638', shadow: 0.8 },
  { hour: 5, name: 'Night', tint: [0.34, 0.38, 0.58], sky: '#1F2638', shadow: 0.8 },
  { hour: 7, name: 'Morning', tint: [1.0, 0.93, 0.84], sky: '#F2E2C4', shadow: 0.74 },
  { hour: 10, name: 'Morning', tint: [1.0, 0.98, 0.95], sky: '#DCEFF0', shadow: 0.72 },
  { hour: 12, name: 'Midday', tint: [1, 1, 1], sky: '#DCEFF0', shadow: 0.72 },
  { hour: 16.5, name: 'Afternoon', tint: [1, 0.97, 0.92], sky: '#DCEFF0', shadow: 0.72 },
  { hour: 19, name: 'Dusk', tint: [1.0, 0.74, 0.6], sky: '#E7A27C', shadow: 0.68 },
  { hour: 20.5, name: 'Night', tint: [0.42, 0.42, 0.62], sky: '#3A3550', shadow: 0.78 },
  { hour: 22, name: 'Night', tint: [0.34, 0.38, 0.58], sky: '#1F2638', shadow: 0.8 },
  { hour: 24, name: 'Night', tint: [0.34, 0.38, 0.58], sky: '#1F2638', shadow: 0.8 },
];

export interface Lighting {
  name: string;
  tint: THREE.Color;
  sky: THREE.Color;
  shadow: number;
  sunDir: THREE.Vector3;
}

const tmpA = new THREE.Color();
const tmpB = new THREE.Color();

export function lightingAt(hourOfDay: number): Lighting {
  const h = ((hourOfDay % 24) + 24) % 24;
  let i = 0;
  while (i < MOODS.length - 2 && MOODS[i + 1].hour <= h) i++;
  const a = MOODS[i];
  const b = MOODS[i + 1];
  const t = (h - a.hour) / (b.hour - a.hour || 1);

  const tint = new THREE.Color(
    a.tint[0] + (b.tint[0] - a.tint[0]) * t,
    a.tint[1] + (b.tint[1] - a.tint[1]) * t,
    a.tint[2] + (b.tint[2] - a.tint[2]) * t,
  );
  const sky = tmpA.set(a.sky).clone().lerp(tmpB.set(b.sky), t);

  // Sun rises in the east (+X), crosses the south (+Z), sets in the west.
  // At night a fixed moon direction keeps the shapes readable.
  const day = Math.max(0, Math.min(1, (h - 6) / 14)); // 06:00..20:00
  const ang = day * Math.PI;
  const sunDir =
    h >= 6 && h <= 20
      ? new THREE.Vector3(Math.cos(ang), 0.35 + Math.sin(ang) * 0.9, 0.55).normalize()
      : new THREE.Vector3(-0.3, 0.9, 0.4).normalize();

  return { name: t < 0.5 ? a.name : b.name, tint, sky, shadow: a.shadow + (b.shadow - a.shadow) * t, sunDir };
}
