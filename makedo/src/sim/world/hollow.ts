// The one hand-made place for 0.1: a junkland in a hollow of rolling Yorkshire moorland.
//
// Looking down (+X is east, +Z is south). Heights in metres.
//
//            Hob Tor (gritstone stack on the rim)         beck comes off the moor (NE)
//                 ▲                                            ╲
//        heather moor, drystone walls          ┌──── rim ────┐  ╲
//                                              │  junk heaps  │   ╲            Old moor road
//      Mags's caravan ·  YOUR PATCH (lean-to,  │   wrecks     │ ford ═ track ══ climbs out ══ ║  Tomasz's
//                        dead van)             │              │   ╱                          ║  lorry cab
//                                              └──── rim ────┘  ╱                           ║
//                                    beck drains out SW through a cleft
//
// The floor of the hollow is about 0 m; the rim about 18 m up; the moor rolls beyond.
// Everything is placeholder blocks. It ignores the seed for now (real generation is 0.7):
// noise uses a fixed seed so the hollow never changes.

import { FIRST_PLAYER } from '../types';
import { createRng } from '../rng';
import type { Block, Ground, Heap, MistBank, Npc, PaletteKey, Piece, Place, Plot, Station, Vehicle, World } from '../types';
import { HEAPS, type HeapKind } from '../data/tools';
import { deadBoxVan, tomaszCab, wrecks } from './rigs';
import { buildTerrain, heightAt, makeNoise, nearestOnLine, type Pt } from './terrain';

const HALF = 236; // the map runs from -HALF to +HALF on both axes
const RES = 118; // 4 m terrain cells

/** The beck: from the moor in the north-east, through the hollow, out through a cleft in the south-west. */
const BECK: Pt[] = [
  { x: 150, z: -232 }, { x: 98, z: -122 }, { x: 58, z: -58 }, { x: 40, z: -20 },
  { x: 36, z: 18 }, { x: 18, z: 56 }, { x: -30, z: 96 }, { x: -92, z: 150 }, { x: -150, z: 234 },
];
/** Height of the beck bed at each point above (it only ever runs downhill). */
const BECK_BED = [22, 9, 1.5, -0.9, -1.1, -1.3, -1.8, -3.5, -7];

/** The track out of your patch, across the beck at a ford, and up out of the hollow to the moor road. */
const TRACK: Pt[] = [
  { x: -6, z: 6 }, { x: 14, z: 4 }, { x: 36, z: 2 }, { x: 80, z: -4 }, { x: 140, z: -14 }, { x: 207, z: -18 },
];
/** The old moor road along the top, north to south. */
const ROAD: Pt[] = [{ x: 200, z: -236 }, { x: 210, z: -120 }, { x: 207, z: -18 }, { x: 214, z: 80 }, { x: 206, z: 236 }];

const TOR = { x: -82, z: -118 };

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const smooth01 = (t: number) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};

export function buildHollow(seed: number): World {
  const rng = createRng(0x9a4a6e);
  const noise = makeNoise(createRng(0x40f7));

  // ── Height ──────────────────────────────────────────────
  /** The lie of the land before the beck and the track cut into it. */
  const lumpy = (x: number, z: number, fine: boolean) => {
    const r = Math.hypot(x, z / 0.85);
    let h = 18 * smooth01((r - 50) / 85); // the bowl: flat floor, rising to the rim
    h += noise(x / 150, z / 150, 3) * 11 * smooth01((r - 70) / 90); // rolling moor beyond
    if (fine) {
      h += noise(x / 35, z / 35, 2) * 1.8 * smooth01((r - 40) / 60); // bumps on the slopes
      h += noise(x / 18, z / 18, 2) * 0.3; // a slightly uneven floor
    }
    const tor = (x - TOR.x) ** 2 + (z - TOR.z) ** 2;
    h += 12 * Math.exp(-tor / (2 * 19 ** 2));
    return h;
  };
  const trackStart = lumpy(TRACK[0].x, TRACK[0].z, false);
  const trackEnd = lumpy(TRACK[TRACK.length - 1].x, TRACK[TRACK.length - 1].z, false);

  const height = (x: number, z: number) => {
    let h = lumpy(x, z, true);
    // The beck cuts a channel with gently sloping banks.
    const b = nearestOnLine(BECK, x, z);
    const seg = b.t * (BECK.length - 1);
    const k = Math.min(BECK.length - 2, Math.floor(seg));
    const bed = BECK_BED[k] + (BECK_BED[k + 1] - BECK_BED[k]) * (seg - k);
    h = Math.min(h, bed + 0.3 * Math.max(0, b.d - 2.5));
    // The track climbs steadily out of the hollow (about 1 in 10) and fords the beck.
    const t = nearestOnLine(TRACK, x, z);
    const th = trackStart + (trackEnd - trackStart) * smooth01(t.t * 1.15 - 0.08);
    const tw = 1 - smooth01((t.d - 3.5) / 7);
    h = h * (1 - tw) + th * tw;
    // The moor road keeps to the smooth lie of the land.
    const r = nearestOnLine(ROAD, x, z);
    const rw = 1 - smooth01((r.d - 4) / 8);
    h = h * (1 - rw) + lumpy(x, z, false) * rw;
    return h;
  };

  const color = (x: number, z: number, h: number, slope: number): PaletteKey => {
    if (nearestOnLine(ROAD, x, z).d < 4) return 'tarmac';
    if (nearestOnLine(TRACK, x, z).d < 3) return 'moor';
    if (nearestOnLine(BECK, x, z).d < 3) return 'teal';
    const r = Math.hypot(x, z / 0.85);
    const tor = Math.hypot(x - TOR.x, z - TOR.z);
    if (tor < 16 && slope > 0.2) return 'gritstone';
    if (r < 46) return noise(x / 9, z / 9, 2) > 0.05 ? 'moor' : 'grass'; // trodden junkland ground
    if (slope > 0.5 && noise(x / 20 - 30, z / 20, 2) > 0.25) return 'bracken'; // dead bracken on the steepest banks
    if (h > 9 && noise(x / 45 + 40, z / 45, 3) > 0.12) return 'heather'; // heather in big patches up on the moor
    return noise(x / 25 - 7, z / 25, 2) > 0.2 ? 'sage' : 'grass';
  };

  const terrain = buildTerrain(-HALF, -HALF, HALF * 2, RES, height, color);
  const groundY = (x: number, z: number) => heightAt(terrain, x, z);

  const ground: Ground[] = [];
  const blocks: Block[] = [];
  const places: Place[] = [];
  const plots: Plot[] = [];
  const stations: Station[] = [];
  const vehicles: Vehicle[] = [];
  const npcs: Npc[] = [];
  const mist: MistBank[] = [];
  const heaps: Heap[] = [];
  const pieces: Piece[] = [];
  const heap = (kind: HeapKind, x: number, z: number, rot = 0) => heaps.push({ id: id('heap'), kind, x, z, rot, left: HEAPS[kind].count });

  let n = 0;
  const id = (prefix: string) => `${prefix}-${n++}`;
  /** A block standing on the ground (its y is the ground height plus any lift). */
  const add = (b: Omit<Block, 'id'> & { id?: string; lift?: number }) => {
    const { lift, ...rest } = b;
    const block: Block = { solid: true, roof: 'none', ...rest, y: groundY(b.x, b.z) + (lift ?? 0), id: b.id ?? id('block') };
    blocks.push(block);
    return block;
  };
  const deco = (b: Omit<Block, 'id' | 'solid'> & { lift?: number }) => add({ ...b, solid: false });

  const nearTrack = (x: number, z: number, gap: number) =>
    nearestOnLine(TRACK, x, z).d < gap || nearestOnLine(ROAD, x, z).d < gap;

  /**
   * A drystone wall following the ground, in short lengths, with gaps for the track and the beck.
   * `ruin` (0 to 1) is how much of it has tumbled down: fallen stretches leave a low line of rubble.
   */
  const drystone = (path: Pt[], ruin = 0.25) => {
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i];
      const b = path[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const steps = Math.max(1, Math.round(len / 2.5));
      for (let s = 0; s < steps; s++) {
        const x1 = a.x + ((b.x - a.x) * s) / steps;
        const z1 = a.z + ((b.z - a.z) * s) / steps;
        const x2 = a.x + ((b.x - a.x) * (s + 1)) / steps;
        const z2 = a.z + ((b.z - a.z) * (s + 1)) / steps;
        const mx = (x1 + x2) / 2;
        const mz = (z1 + z2) / 2;
        if (nearTrack(mx, mz, 7) || nearestOnLine(BECK, mx, mz).d < 4) continue;
        // Fallen stretches come in runs, not every other stone.
        const fallen = noise(mx / 16 + 40, mz / 16, 2) < 0.1 - ruin * 1.2;
        // Tilt each length to follow the slope, sunk a little into the ground.
        const y1 = groundY(x1, z1);
        const y2 = groundY(x2, z2);
        const run = Math.hypot(x2 - x1, z2 - z1);
        const seg = Math.hypot(run, y2 - y1) + 0.05;
        const rot = Math.atan2(x2 - x1, z2 - z1);
        const pitch = -Math.atan2(y2 - y1, run);
        const y = (y1 + y2) / 2 - 0.2;
        if (fallen) {
          if (s % 2 === 0) blocks.push({ id: id('rubble'), x: mx, z: mz, y, w: 0.9, h: 0.45, d: seg * 0.9, rot: rot + 0.15, pitch, color: 'gritstone', solid: false, roof: 'none' });
          continue;
        }
        blocks.push({ id: id('wall'), x: mx, z: mz, y, w: 0.6, h: 1.3, d: seg, rot, pitch, color: 'gritstone', solid: true, roof: 'none' });
        blocks.push({ id: id('coping'), x: mx, z: mz, y: y + 1.3 * Math.cos(pitch), w: 0.7, h: 0.16, d: seg, rot, pitch, color: 'slate', solid: false, roof: 'none' });
      }
    }
  };

  /** Scrappy fence: corrugated sheets of mismatched colours between timber posts. */
  const fence = (x1: number, z1: number, x2: number, z2: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const panels = Math.max(1, Math.round(len / 2.2));
    const colors: PaletteKey[] = ['slate', 'rust', 'slate', 'sage', 'slate', 'teal'];
    for (let i = 0; i < panels; i++) {
      const a = i / panels;
      const b = (i + 1) / panels;
      const ax = x1 + (x2 - x1) * a;
      const az = z1 + (z2 - z1) * a;
      const bx = x1 + (x2 - x1) * b;
      const bz = z1 + (z2 - z1) * b;
      const h = rng.range(1.6, 2.0);
      add({ x: (ax + bx) / 2, z: (az + bz) / 2, w: 0.08, h, d: Math.hypot(bx - ax, bz - az), rot: Math.atan2(bx - ax, bz - az), color: colors[i % colors.length], lift: -0.1 });
      add({ x: ax, z: az, w: 0.16, h: h + 0.15, d: 0.16, color: 'moor', lift: -0.1 });
    }
  };

  // ── Your patch: a lean-to, a few fence sheets, and the dead van ────
  const LT = { x0: -21, x1: -13, zBack: -15, zFront: -10.5 };
  for (const px of [LT.x0, (LT.x0 + LT.x1) / 2, LT.x1]) add({ x: px, z: LT.zFront, w: 0.18, h: 2.5, d: 0.18, color: 'moor' });
  add({
    id: 'lean-to-roof', x: (LT.x0 + LT.x1) / 2, z: (LT.zBack + LT.zFront) / 2, lift: 2.75,
    w: LT.x1 - LT.x0 + 0.6, h: 0.08, d: LT.zFront - LT.zBack + 0.8, pitch: 0.12,
    color: 'rust', solid: false, hideWhenInside: 'lean-to',
  });
  places.push({ id: 'lean-to', name: 'Lean-to', x: (LT.x0 + LT.x1) / 2, z: (LT.zBack + LT.zFront) / 2, w: LT.x1 - LT.x0, d: LT.zFront - LT.zBack });
  fence(-23, -15.5, -11, -15.5); // the back wall of the lean-to
  fence(-23, -15.5, -23, -10); // and one side
  add({ x: -14.5, z: -12.6, w: 1.6, h: 0.5, d: 1.2, color: 'teal' }); // old tool chest
  // An old buzz-box welder left by the tool chest: grab it to use the weld tool.
  pieces.push({ id: 'welder', thing: { def: 'buzzWelder', condition: 0.6 }, x: -16.4, z: -11.4, rot: 0.3 });
  plots.push({ id: 'player-plot', owner: FIRST_PLAYER, x: -12, z: -1, w: 24, d: 30 });
  places.push({ id: 'patch', name: 'Your patch', x: -12, z: -1, w: 24, d: 30 });
  vehicles.push(deadBoxVan({ id: 'van', x: -9, z: 1, rot: 0 }));

  // ── The junkland: wrecks dumped across the hollow floor ────
  places.push({ id: 'junkland', name: 'The junkland', x: 0, z: 0, w: 96, d: 84 });
  vehicles.push(
    ...wrecks([
      { id: 'wreck-pickup', x: 12, z: -14, rot: 0.5 },
      { id: 'wreck-halden', x: 22, z: 16, rot: -1.1 },
      { id: 'wreck-kestrel', x: -30, z: -22, rot: 2.4 },
      { id: 'wreck-runner', x: 4, z: 24, rot: 0.8 },
    ]),
  );
  // Junk heaps to pull materials from: scrap, old pallets (timber), car seats (straps).
  heap('scrap', -1, -19, 0.4);
  heap('scrap', 27, -7, -0.3);
  heap('pallets', -17.5, -13, 0.1); // under the lean-to
  heap('seats', 9, -26, 0.9);
  // The war's big junk, few and far between, half sunk in the moor: a shipping container,
  // a toppled pylon and a wind-turbine blade. Landmarks to steer by, not clutter.
  add({ id: 'container', x: 36, z: -24, w: 2.4, h: 2.6, d: 12, rot: 0.45, pitch: 0.1, color: 'teal', lift: -0.9 });
  for (const t of [-4.5, -1.5, 1.5, 4.5]) {
    // Corrugation ribs down each side.
    for (const side of [-1, 1]) {
      const ox = Math.cos(0.45) * side * 1.22 + Math.sin(0.45) * t;
      const oz = -Math.sin(0.45) * side * 1.22 + Math.cos(0.45) * t;
      deco({ x: 36 + ox, z: -24 + oz, w: 0.08, h: 1.6, d: 0.2, rot: 0.45, color: 'ink', lift: -0.2 });
    }
  }
  // The pylon lies where it fell, on the slope north of the patch: two legs and cross braces.
  const PY = { x: -12, z: -40, rot: 1.35, len: 20 };
  const along = (t: number, side: number) => ({
    x: PY.x + Math.sin(PY.rot) * t + Math.cos(PY.rot) * side,
    z: PY.z + Math.cos(PY.rot) * t - Math.sin(PY.rot) * side,
  });
  for (const side of [-1.6, 1.6]) {
    const c = along(0, side * (1 - 0.0));
    deco({ x: c.x, z: c.z, w: 0.3, h: 0.3, d: PY.len, rot: PY.rot, color: 'slate', lift: 0.1 });
  }
  for (let t = -PY.len / 2 + 1.5; t < PY.len / 2; t += 3) {
    const c = along(t, 0);
    deco({ x: c.x, z: c.z, w: 3.4, h: 0.16, d: 0.16, rot: PY.rot, color: 'slate', lift: 0.18 });
    const k = along(t + 1.5, 0);
    deco({ x: k.x, z: k.z, w: 3.6, h: 0.12, d: 0.12, rot: PY.rot + 0.75, color: 'slate', lift: 0.18 });
  }
  const top = along(PY.len / 2 + 1.2, 0); // the crossarm that hit the ground first
  deco({ x: top.x, z: top.z, w: 7, h: 0.25, d: 0.25, rot: PY.rot, color: 'slate', lift: 0.05 });
  // A turbine blade, long and pale, sticking out of the heather on the south side.
  const BL = { x: -22, z: 34, rot: 1.15 };
  [[0, 2.2, 7], [6.2, 1.6, 6], [11.4, 1.0, 5]].forEach(([t, w, d], i) => {
    deco({ x: BL.x + Math.sin(BL.rot) * t, z: BL.z + Math.cos(BL.rot) * t, w, h: 0.35, d, rot: BL.rot, pitch: -0.08, color: 'cream', lift: 0.1 + i * 0.45 });
  });

  // ── Mags's caravan, on the west side of the hollow ────
  const MC = { x: -36, z: 14 };
  add({ id: 'caravan', x: MC.x, z: MC.z, w: 2.3, h: 2.5, d: 6, rot: 0.25, color: 'cream', lift: 0.25 });
  deco({ x: MC.x + 0.55, z: MC.z + 0.15, w: 1.25, h: 0.4, d: 6.05, rot: 0.25, color: 'teal', lift: 1.5 }); // stripe
  deco({ x: MC.x + 2.6, z: MC.z + 0.6, w: 2.6, h: 0.06, d: 4, rot: 0.25, color: 'terracotta', lift: 2.3 }); // awning
  for (const [dx, dz] of [[3.8, -1.2], [3.6, 2.6]]) deco({ x: MC.x + dx, z: MC.z + dz, w: 0.08, h: 2.3, d: 0.08, color: 'ink' });
  add({ x: MC.x + 4.5, z: MC.z + 3.5, w: 0.6, h: 0.85, d: 0.6, color: 'rust' }); // fire drum
  places.push({
    id: 'mags', name: "Mags's caravan", x: MC.x + 2, z: MC.z + 1, w: 12, d: 11,
    sign: { x: MC.x + 1.2, y: groundY(MC.x, MC.z) + 3.1, z: MC.z + 0.3, rot: Math.PI / 2 + 0.25, w: 3.2 },
  });
  npcs.push({ id: 'mags', name: 'Mags', role: 'Lives in the hollow. Scrap and swaps.', x: MC.x + 3.4, z: MC.z + 1.2, rot: Math.PI / 2, color: 'sage' });

  // ── Hob Tor: a stack of gritstone slabs on the rim ────
  places.push({ id: 'tor', name: 'Hob Tor', x: TOR.x, z: TOR.z, w: 34, d: 34 });
  const slabs: [number, number, number, number, number, number][] = [
    // dx, dz, w, h, d, lift
    [0, 0, 11, 4, 8, -0.6], [0.9, 0.5, 9, 3, 6.5, 3.3], [-0.5, -0.3, 6.5, 2.6, 5, 6.2], [0.6, 0, 4.2, 2, 3.5, 8.7],
    [0.2, 0.4, 2.4, 1.2, 2, 10.6], [-10, 5, 6.5, 3, 5, -0.5], [-9.6, 5.3, 4.5, 2.2, 3.2, 2.4], [9, -6.5, 5.5, 2.4, 4.2, -0.5],
  ];
  slabs.forEach(([dx, dz, w, h, d, lift], i) => {
    const base = groundY(TOR.x, TOR.z);
    blocks.push({ id: id('tor'), x: TOR.x + dx, z: TOR.z + dz, y: base + lift, w, h, d, rot: 0.3 + i * 0.17, color: 'gritstone', solid: true, roof: 'none' });
  });
  for (let i = 0; i < 18; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(8, 30);
    const s = rng.range(0.6, 1.8);
    add({ x: TOR.x + Math.cos(a) * r, z: TOR.z + Math.sin(a) * r, w: s * 1.3, h: s * 0.7, d: s, rot: rng.range(0, 3), color: 'gritstone', solid: s > 1.1, lift: -0.2 });
  }

  // ── Drystone walls on the moor: a ring along the rim and a few old field walls ────
  const ring: Pt[] = [];
  for (let a = 3.5; a <= 6.1; a += 0.12) ring.push({ x: Math.cos(a) * 112, z: Math.sin(a) * 96 });
  drystone(ring, 0.4); // the rim wall is the oldest and most tumbled
  drystone([{ x: 118, z: -200 }, { x: 132, z: -110 }, { x: 128, z: -40 }]);
  drystone([{ x: 132, z: 30 }, { x: 150, z: 120 }, { x: 186, z: 150 }]);
  drystone([{ x: -150, z: -30 }, { x: -118, z: -70 }, { x: -110, z: -150 }]);
  drystone([{ x: -200, z: 40 }, { x: -140, z: 60 }, { x: -110, z: 120 }]);
  drystone([{ x: 60, z: 140 }, { x: 40, z: 200 }]);

  // ── Heather clumps, boulders and a few wind-bent hawthorns ────
  for (let i = 0; i < 60; i++) {
    const x = rng.range(-HALF + 10, HALF - 10);
    const z = rng.range(-HALF + 10, HALF - 10);
    if (Math.hypot(x, z) < 70 || nearTrack(x, z, 6)) continue;
    const s = rng.range(1.5, 3.5);
    deco({ x, z, w: s, h: s * 0.35, d: s * 0.9, color: 'heather', shape: 'hill', lift: -0.1 });
  }
  for (let i = 0; i < 22; i++) {
    const x = rng.range(-HALF + 10, HALF - 10);
    const z = rng.range(-HALF + 10, HALF - 10);
    if (Math.hypot(x, z) < 60 || nearTrack(x, z, 6)) continue;
    const s = rng.range(0.7, 1.6);
    add({ x, z, w: s * 1.4, h: s * 0.8, d: s, rot: rng.range(0, 3), color: 'gritstone', solid: s > 1.1, lift: -0.2 });
  }
  for (const [x, z] of [[46, -36], [30, 40], [-14, 80], [-60, 122]]) {
    const lean = rng.range(-0.4, 0.4);
    add({ x, z, w: 0.3, h: 2.2, d: 0.3, color: 'ink', solid: false, pitch: lean });
    deco({ x: x + Math.sin(lean) * 0.6, z: z - 0.3, w: 3, h: 2.2, d: 2.4, color: 'sage', shape: 'hill', lift: 1.8 });
  }

  // ── The beck and the ford ────
  places.push({ id: 'ford', name: 'The ford', x: 37, z: 2, w: 14, d: 12 });
  for (const dz of [-3.8, 3.8]) add({ x: 37 + dz * 0.1, z: 2 + dz, w: 1.6, h: 0.45, d: 0.6, rot: 0.1, color: 'gritstone', lift: -0.15 });

  // ── Mist: low banks that sit in the hollow and along the beck ────
  mist.push({ x: 0, z: 4, r: 70, h: 2.2, y: 2.5 });
  for (const t of [0.2, 0.35, 0.55, 0.7, 0.85]) {
    const i = Math.floor(t * (BECK.length - 1));
    const f = t * (BECK.length - 1) - i;
    const x = BECK[i].x + (BECK[i + 1].x - BECK[i].x) * f;
    const z = BECK[i].z + (BECK[i + 1].z - BECK[i].z) * f;
    mist.push({ x, z, r: 30, h: 2, y: groundY(x, z) + 1.5 });
  }

  // ── The old moor road, and Tomasz's lorry cab broken down on it ────
  places.push({ id: 'moor-road', name: 'Old moor road', x: 208, z: 0, w: 22, d: HALF * 2 });
  places.push({ id: 'track', name: 'Track out of the hollow', x: 120, z: -10, w: 160, d: 24 });
  vehicles.push(tomaszCab({ id: 'tomasz-cab', x: 217, z: 60, rot: Math.PI - 0.07 }));
  npcs.push({ id: 'tomasz', name: 'Tomasz', role: 'Convoy driver, stranded', x: 221, z: 64, rot: -Math.PI / 2, color: 'terracotta' });

  return {
    seed,
    name: 'The hollow',
    bounds: { minX: -HALF + 2, maxX: HALF - 2, minZ: -HALF + 2, maxZ: HALF - 2 },
    terrain,
    ground,
    blocks,
    places,
    plots,
    stations,
    vehicles,
    npcs,
    mist,
    heaps,
    pieces,
    assemblies: [],
    nextAssemblyId: 1,
    // Dropped off beside the van, looking at it.
    spawn: { x: -5, z: 8, rot: Math.PI + 0.4 },
  };
}
