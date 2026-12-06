// The ground as a heightmap: a grid of heights and a colour per cell.
// The sim and the client both read heights from the same grid (heightAt), so what
// you see is exactly what the rules use. Built by the world generator from noise.

import type { PaletteKey, Terrain } from '../types';
import type { Rng } from '../rng';

/** Ground height at any point, by blending the four nearest grid heights. */
export function heightAt(t: Terrain, x: number, z: number): number {
  const fx = Math.max(0, Math.min(t.res - 1e-6, (x - t.x0) / t.cell));
  const fz = Math.max(0, Math.min(t.res - 1e-6, (z - t.z0) / t.cell));
  const i = Math.floor(fx);
  const j = Math.floor(fz);
  const u = fx - i;
  const v = fz - j;
  const n = t.res + 1;
  const h00 = t.heights[j * n + i];
  const h10 = t.heights[j * n + i + 1];
  const h01 = t.heights[(j + 1) * n + i];
  const h11 = t.heights[(j + 1) * n + i + 1];
  return h00 * (1 - u) * (1 - v) + h10 * u * (1 - v) + h01 * (1 - u) * v + h11 * u * v;
}

/** Smooth value noise in about -1..1, from a seeded RNG (never Math.random). */
export function makeNoise(rng: Rng) {
  const N = 256;
  const table = Array.from({ length: N * N }, () => rng.next() * 2 - 1);
  const at = (i: number, j: number) => table[(((j % N) + N) % N) * N + (((i % N) + N) % N)];
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const noise = (x: number, z: number) => {
    const i = Math.floor(x);
    const j = Math.floor(z);
    const u = smooth(x - i);
    const v = smooth(z - j);
    const a = at(i, j) + (at(i + 1, j) - at(i, j)) * u;
    const b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u;
    return a + (b - a) * v;
  };
  /** A few layers of noise, big shapes plus smaller bumps. */
  return (x: number, z: number, octaves = 3) => {
    let sum = 0;
    let amp = 1;
    let freq = 1;
    let norm = 0;
    for (let o = 0; o < octaves; o++) {
      sum += noise(x * freq + o * 17.3, z * freq - o * 9.1) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2.1;
    }
    return sum / norm;
  };
}

export interface Pt {
  x: number;
  z: number;
}

/** Closest point on a polyline: distance to it, and how far along it is (0..1). */
export function nearestOnLine(path: Pt[], x: number, z: number) {
  let best = { d: Infinity, t: 0 };
  let total = 0;
  const lens: number[] = [];
  for (let i = 0; i < path.length - 1; i++) {
    const l = Math.hypot(path[i + 1].x - path[i].x, path[i + 1].z - path[i].z);
    lens.push(l);
    total += l;
  }
  let run = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const l2 = dx * dx + dz * dz || 1;
    const s = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
    const d = Math.hypot(x - (a.x + dx * s), z - (a.z + dz * s));
    if (d < best.d) best = { d, t: (run + lens[i] * s) / total };
    run += lens[i];
  }
  return best;
}

/** Build a terrain grid from a height function and a colour function. */
export function buildTerrain(
  x0: number,
  z0: number,
  size: number,
  res: number,
  height: (x: number, z: number) => number,
  color: (x: number, z: number, h: number, slope: number) => PaletteKey,
): Terrain {
  const cell = size / res;
  const n = res + 1;
  const heights: number[] = new Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) heights[j * n + i] = height(x0 + i * cell, z0 + j * cell);
  const colors: PaletteKey[] = new Array(res * res);
  for (let j = 0; j < res; j++) {
    for (let i = 0; i < res; i++) {
      const hs = [heights[j * n + i], heights[j * n + i + 1], heights[(j + 1) * n + i], heights[(j + 1) * n + i + 1]];
      const slope = (Math.max(...hs) - Math.min(...hs)) / cell;
      const mid = hs.reduce((a, b) => a + b, 0) / 4;
      colors[j * res + i] = color(x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell, mid, slope);
    }
  }
  return { x0, z0, cell, res, heights, colors };
}
