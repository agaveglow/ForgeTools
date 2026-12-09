// Clear Line palette and the time-of-day shift.

import * as THREE from 'three';
import type { PaletteKey } from '../sim/types';

// MakeDo's Sable-meets-cyber-goth palette: weathered materials with restrained
// electric accents. Neon is an accent, not a replacement for readable forms.
export const PALETTE: Record<PaletteKey, string> = {
  sand: '#B8AA91',
  terracotta: '#B76550',
  sage: '#718C83',
  teal: '#39A9B5',
  sky: '#8CA7B0',
  ink: '#171923',
  gritstone: '#777B7B',
  slate: '#454D5C',
  // Extra ground tones, mixed from the main palette.
  tarmac: '#555B63',
  grass: '#727F70',
  moor: '#827967',
  rust: '#96533F',
  cream: '#D5D0C1',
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

// Muted daylight gives way to blue-violet nights; dusk remains warm and dusty.
const MOODS: Mood[] = [
  { hour: 0, name: 'Night', tint: [0.42, 0.43, 0.68], sky: '#171B2B', shadow: 0.76 },
  { hour: 5, name: 'Night', tint: [0.42, 0.43, 0.68], sky: '#171B2B', shadow: 0.76 },
  { hour: 7, name: 'Morning', tint: [0.88, 0.83, 0.78], sky: '#B1A69B', shadow: 0.72 },
  { hour: 10, name: 'Morning', tint: [0.94, 0.93, 0.90], sky: '#AABBC0', shadow: 0.72 },
  { hour: 12, name: 'Midday', tint: [0.96, 0.95, 0.92], sky: '#AABBC0', shadow: 0.72 },
  { hour: 16.5, name: 'Afternoon', tint: [0.96, 0.88, 0.82], sky: '#B6A49B', shadow: 0.70 },
  { hour: 19, name: 'Dusk', tint: [0.95, 0.68, 0.62], sky: '#76566A', shadow: 0.68 },
  { hour: 20.5, name: 'Night', tint: [0.52, 0.48, 0.72], sky: '#302C4B', shadow: 0.76 },
  { hour: 22, name: 'Night', tint: [0.42, 0.43, 0.68], sky: '#171B2B', shadow: 0.76 },
  { hour: 24, name: 'Night', tint: [0.42, 0.43, 0.68], sky: '#171B2B', shadow: 0.76 },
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
