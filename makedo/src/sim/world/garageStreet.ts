// The one hand-built street for 0.1: Garage Street in Graft, a stone market town.
//
// Layout (looking down, +X is east, +Z is south):
//
//                                                         z -58 ┌─ wreck field ─┐
//                                                               │ wrecked rigs  │
//                         Corn Exchange                   z -31 ├──── gate ─────┤
//   houses  Dobson's   Graft Market (stalls)   houses           │ YOUR YARD     │
//                                                               │ lean-to, van  │
//   z  -7 ══════════════════════════════════════════════════════╧════ gate ═════╧══  pavement
//   z   0 ─────────────────────── Garage Street ─────────────────────────────────── A-road east ──▶
//   z   7 ══════════════════════════════════════════════════════════════════════  pavement
//   houses   Nell's café  ginnel  Hartley's Garage   houses
//
// Your yard is an empty fenced plot on the east edge of town: no garage yet (that's 0.2).
// Everything is placeholder blocks. Sizes in metres.

import { createRng } from '../rng';
import { generateSurvivorGroups } from './population';
import { instantiateWorldObject, WORLD_OBJECTS, type WorldObjectArchetype } from '../data/worldObjects';
import type { Block, Ground, Npc, PaletteKey, Place, Plot, Station, Vehicle, World } from '../types';
import { deadBoxVan, tomaszCab, townRig, wrecks } from './rigs';

const STREET_HALF = 4; // road is 8 m wide
const PAVE = 3; // pavement width
const FRONT_N = -(STREET_HALF + PAVE); // -7: north building line
const FRONT_S = STREET_HALF + PAVE; // 7: south building line
const TOWN_END_X = 68;
const AROAD_END_X = 268;

// Your yard and the wreck field behind it.
const YARD = { x0: 42, x1: 66, z0: FRONT_N - 0.3, z1: -31 };
const YARD_GATE = { x0: 49, x1: 57 }; // onto the street
const FIELD = { x0: 42, x1: 66, z0: -31, z1: -58 };
const FIELD_GATE = { x0: 52, x1: 56 }; // from the yard into the wreck field

export function buildGarageStreet(seed: number, modArchetypes: WorldObjectArchetype[] = []): World {
  // The landmark layout is authored; district dressing and object condition vary by seed.
  const rng = createRng(seed ^ 0x9a4a6e);
  const objects = [
    instantiateWorldObject('portableRadio', 'yard-radio-001', createRng(seed ^ 0x52414449), { x: 55.8, z: -29.2, y: 0.9 }),
    instantiateWorldObject('cordlessDrill', 'yard-drill-001', createRng(seed ^ 0x4452494c), { x: 59.2, z: -18.0, y: 0.9 }),
    instantiateWorldObject('desktopComputer', 'yard-computer-001', createRng(seed ^ 0x434f4d50), { x: 58.5, z: -26.3, y: 0.9 }),
    instantiateWorldObject('securityCamera', 'yard-camera-001', createRng(seed ^ 0x43414d45), { x: 48.5, z: -7.5, y: 2.1 }),
    instantiateWorldObject('networkRecorder', 'yard-recorder-001', createRng(seed ^ 0x4e565231), { x: 53.0, z: -28.0, y: 0.9 }),
  ];
  const yardSwitch = instantiateWorldObject('networkSwitch', 'yard-network-switch-001', createRng(seed ^ 0x53574954), { x: 56.0, z: -27.2, y: 0.45 });
  yardSwitch.deployedSwitch = {
    powered: true,
    state: yardSwitch.components.every(part => part.condition >= 0.2 && part.faults.length === 0) ? 'online' : 'fault',
    relayRangeMetres: 18,
    portCount: 8,
  };
  objects.push(yardSwitch);

  // Content packs contribute a small, deterministic set of recoverable finds.
  // Keep the first integration bounded so a large collection cannot flood the scene.
  const modRegistry: Record<string, WorldObjectArchetype> = { ...WORLD_OBJECTS };
  for (const archetype of modArchetypes) modRegistry[archetype.id] = archetype;
  const modObjects = modArchetypes.slice(0, 12).map((archetype, index) =>
    instantiateWorldObject(
      archetype.id,
      `mod-object:${archetype.id}:${index}`,
      createRng(seed ^ (0x4d4f4400 + index)),
      { x: 43.5 + (index % 6) * 3.7, z: -34.5 - Math.floor(index / 6) * 8, y: 0.12 },
      modRegistry,
    ),
  );
  objects.push(...modObjects);

  const ground: Ground[] = [];
  const blocks: Block[] = [];
  const places: Place[] = [];
  const plots: Plot[] = [];
  const stations: Station[] = [];
  const vehicles: Vehicle[] = [];
  const npcs: Npc[] = [];
  // A compact salvage workshop: every station is a distinct physical machine.
  // The layout leaves a clear approach to the van and keeps the lean-to accessible.
  stations.push(
    { id: 'yard-workbench', kind: 'workbench', plotId: 'player-plot', x: 59.2, z: -18.0, rot: 0 },
    { id: 'yard-device-workbench', kind: 'deviceWorkbench', plotId: 'player-plot', x: 51.0, z: -29.0, rot: 0 },
    { id: 'yard-tool-wall', kind: 'toolWall', plotId: 'player-plot', x: 59.0, z: -29.0, rot: 0 },
    { id: 'yard-parts-shelf', kind: 'partsShelf', plotId: 'player-plot', x: 63.0, z: -28.8, rot: 0 },
    { id: 'yard-generator', kind: 'generator', plotId: 'player-plot', x: 63.0, z: -23.0, rot: 0 },
    { id: 'yard-trolley-jack', kind: 'trolleyJack', plotId: 'player-plot', x: 48.0, z: -22.5, rot: 0 },
    { id: 'yard-lift', kind: 'lift', plotId: 'player-plot', x: 55.5, z: -23.0, rot: 0 },
    { id: 'yard-electronics-bench', kind: 'electronicsBench', plotId: 'player-plot', x: 58.5, z: -26.3, rot: 0 },
  );

  const salvage = [
    { id: 'salvage-timber-lean-to', kind: 'timber' as const, x: 47.2, z: -26.5, amount: 4 },
    { id: 'salvage-scrap-yard', kind: 'scrap' as const, x: 60.3, z: -27.8, amount: 6 },
    { id: 'salvage-fuel-generator', kind: 'fuel' as const, x: 64.0, z: -22.0, amount: 2 },
    { id: 'salvage-components-pickup', kind: 'components' as const, x: 44.8, z: -39.5, amount: 2 },
    { id: 'salvage-ethernet-coils', kind: 'cables' as const, x: 55.2, z: -30.2, amount: 4 },
    { id: 'salvage-scrap-halden', kind: 'scrap' as const, x: 63.0, z: -41.5, amount: 5 },
    { id: 'salvage-components-kestrel', kind: 'components' as const, x: 45.0, z: -52.5, amount: 4 },
    { id: 'salvage-timber-runner', kind: 'timber' as const, x: 64.0, z: -54.5, amount: 3 },
  ];

  let n = 0;
  const id = (prefix: string) => `${prefix}-${n++}`;

  const add = (b: Omit<Block, 'id'> & { id?: string }) => {
    const block: Block = { solid: true, roof: 'none', ...b, id: b.id ?? id('block') };
    blocks.push(block);
    return block;
  };

  /** Decoration that sits on a surface and never blocks you. */
  const deco = (b: Omit<Block, 'id' | 'solid'>) => add({ ...b, solid: false });

  /** A straight run between two points, as a rotated block. */
  const run = (x1: number, z1: number, x2: number, z2: number, b: Omit<Block, 'id' | 'x' | 'z' | 'd' | 'rot'>) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    add({ ...b, x: (x1 + x2) / 2, z: (z1 + z2) / 2, d: Math.hypot(dx, dz), rot: Math.atan2(dx, dz) });
  };

  /** Drystone wall between two points. */
  const drystone = (x1: number, z1: number, x2: number, z2: number) => {
    run(x1, z1, x2, z2, { w: 0.6, h: 1.15, color: 'gritstone' });
    run(x1, z1, x2, z2, { y: 1.15, w: 0.7, h: 0.18, color: 'slate', solid: false });
  };

  /** Scrappy yard fence: corrugated sheets of mismatched colours between timber posts. */
  const fence = (x1: number, z1: number, x2: number, z2: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const panels = Math.max(1, Math.round(len / 2.2));
    const colors: PaletteKey[] = ['slate', 'rust', 'slate', 'sage', 'slate', 'teal'];
    for (let i = 0; i < panels; i++) {
      const a = i / panels;
      const b = (i + 1) / panels;
      const h = rng.range(1.8, 2.1);
      run(x1 + (x2 - x1) * a, z1 + (z2 - z1) * a, x1 + (x2 - x1) * b, z1 + (z2 - z1) * b, {
        w: 0.08, h, color: colors[(i + Math.round(x1 + z1)) % colors.length],
      });
      add({ x: x1 + (x2 - x1) * a, z: z1 + (z2 - z1) * a, w: 0.16, h: h + 0.15, d: 0.16, color: 'moor' });
    }
    add({ x: x2, z: z2, w: 0.16, h: 2.1, d: 0.16, color: 'moor' });
  };

  /**
   * A stone building facing the street.
   * side 'north' = front faces south (+Z); 'south' = front faces north (-Z).
   */
  const building = (opts: {
    id?: string;
    x: number;
    w: number;
    d: number;
    h: number;
    side: 'north' | 'south';
    front: number;
    color: PaletteKey;
    roof?: 'gable' | 'flat';
    door?: PaletteKey;
    doorX?: number;
    windows?: boolean;
  }) => {
    const dir = opts.side === 'north' ? -1 : 1; // which way the body extends from the front line
    add({
      id: opts.id ?? id('house'),
      x: opts.x,
      z: opts.front + (dir * opts.d) / 2,
      w: opts.w,
      h: opts.h,
      d: opts.d,
      color: opts.color,
      roof: opts.roof ?? 'gable',
      roofColor: 'slate',
    });
    // Front face details sit 6 cm proud of the wall.
    const fz = opts.front - dir * 0.06;
    deco({ x: opts.x + (opts.doorX ?? -opts.w * 0.25), z: fz, w: 1.0, h: 2.1, d: 0.1, color: opts.door ?? 'teal' });
    if (opts.windows !== false) {
      deco({ x: opts.x + opts.w * 0.18, z: fz, y: 0.9, w: 1.2, h: 1.2, d: 0.1, color: 'ink' });
      if (opts.h > 4.5) {
        for (const wx of [opts.x - opts.w * 0.25, opts.x + opts.w * 0.18]) {
          deco({ x: wx, z: fz, y: opts.h - 2.0, w: 1.1, h: 1.1, d: 0.1, color: 'ink' });
        }
      }
    }
  };

  /** A run of terraced houses between two x positions. */
  const terrace = (x0: number, x1: number, side: 'north' | 'south') => {
    let x = x0;
    const colors: PaletteKey[] = ['gritstone', 'sand', 'cream', 'gritstone'];
    const doors: PaletteKey[] = ['teal', 'terracotta', 'sage', 'slate', 'ink'];
    while (x1 - x > 5) {
      const w = Math.min(rng.range(6, 8.5), x1 - x);
      building({
        x: x + w / 2,
        w,
        d: rng.range(8, 10),
        h: rng.range(5.6, 7),
        side,
        front: side === 'north' ? FRONT_N : FRONT_S,
        color: rng.pick(colors),
        door: rng.pick(doors),
      });
      x += w;
    }
  };

  // ── Ground ──────────────────────────────────────────────
  ground.push({ id: 'grass', x: 95, z: -15, w: 420, d: 200, color: 'grass', layer: 0 });
  ground.push({ id: 'road', x: 0, z: 0, w: TOWN_END_X * 2 + 8, d: STREET_HALF * 2, color: 'tarmac', layer: 1 });
  ground.push({ id: 'pave-n', x: 0, z: -(STREET_HALF + PAVE / 2), w: TOWN_END_X * 2 + 8, d: PAVE, color: 'gritstone', layer: 1 });
  ground.push({ id: 'pave-s', x: 0, z: STREET_HALF + PAVE / 2, w: TOWN_END_X * 2 + 8, d: PAVE, color: 'gritstone', layer: 1 });
  const aLen = AROAD_END_X - TOWN_END_X + 6;
  ground.push({ id: 'a-road', x: TOWN_END_X + aLen / 2, z: 0, w: aLen, d: 7, color: 'tarmac', layer: 1 });
  for (let x = -TOWN_END_X; x < AROAD_END_X; x += 6) {
    ground.push({ id: id('dash'), x, z: 0, w: 2.6, d: 0.16, color: 'cream', layer: 2 });
  }

  // ── North side, west to east ────────────────────────────
  terrace(-TOWN_END_X + 2, -38, 'north');

  // Dobson's Motor Factors (NPC parts shop).
  building({ id: 'dobsons', x: -27, w: 18, d: 12, h: 6.4, side: 'north', front: FRONT_N, color: 'gritstone', door: 'terracotta', doorX: 3 });
  deco({ x: -31, z: FRONT_N + 0.06, y: 0.8, w: 5, h: 1.8, d: 0.1, color: 'sky' });
  places.push({
    id: 'dobsons', name: "Dobson's Motor Factors", x: -27, z: -10, w: 19, d: 8,
    sign: { x: -27, y: 4.4, z: FRONT_N + 0.14, rot: 0, w: 10 },
  });

  // Graft Market: a paved square with stalls, in front of the old Corn Exchange.
  ground.push({ id: 'market-square', x: 0, z: -15.5, w: 30, d: 17, color: 'gritstone', layer: 1 });
  building({ id: 'corn-exchange', x: 0, w: 24, d: 10, h: 8, side: 'north', front: -24, color: 'gritstone', door: 'teal', doorX: 0 });
  places.push({
    id: 'market', name: 'Graft Market', x: 0, z: -15.5, w: 30, d: 17,
    sign: { x: 0, y: 5.8, z: -23.86, rot: 0, w: 8 },
  });
  const stallColors: PaletteKey[] = ['terracotta', 'teal', 'sage', 'terracotta'];
  [-10.5, -3.5, 3.5, 10.5].forEach((sx, i) => {
    add({ x: sx, z: -13, w: 3.6, h: 0.9, d: 1.1, color: 'sand' }); // table
    for (const [px, pz] of [[-1.7, -0.5], [1.7, -0.5], [-1.7, 0.5], [1.7, 0.5]]) {
      deco({ x: sx + px, z: -13.4 + pz, w: 0.1, h: 2.4, d: 0.1, color: 'ink' });
    }
    // Striped awning: three strips.
    for (let k = 0; k < 3; k++) {
      deco({ x: sx - 1.2 + k * 1.2, z: -13.4, y: 2.4, w: 1.2, h: 0.08, d: 2.2, color: k % 2 ? 'cream' : stallColors[i] });
    }
    // Goods on the table.
    for (let k = 0; k < 3; k++) {
      deco({ x: sx - 1.1 + k * 1.1, z: -13, y: 0.9, w: 0.7, h: rng.range(0.25, 0.5), d: 0.6, color: rng.pick(['rust', 'sage', 'terracotta', 'slate'] as PaletteKey[]) });
    }
  });
  // Market cross.
  add({ x: 0, z: -19.5, w: 1.8, h: 0.5, d: 1.8, color: 'gritstone' });
  add({ x: 0, z: -19.5, y: 0.5, w: 0.45, h: 3.2, d: 0.45, color: 'gritstone' });

  terrace(18, 40, 'north');

  // ── Your yard ───────────────────────────────────────────
  const yardCx = (YARD.x0 + YARD.x1) / 2;
  const yardCz = (YARD.z0 + YARD.z1) / 2;
  ground.push({ id: 'yard', x: yardCx, z: yardCz, w: YARD.x1 - YARD.x0, d: YARD.z0 - YARD.z1, color: 'sand', layer: 1 });
  ground.push({ id: 'yard-pad', x: yardCx + 1, z: -18, w: 9, d: 11, color: 'gritstone', layer: 2 }); // cracked concrete pad
  plots.push({ id: 'player-plot', owner: 'player', x: yardCx, z: yardCz, w: YARD.x1 - YARD.x0, d: YARD.z0 - YARD.z1 });
  places.push({
    id: 'yard', name: 'Your yard', x: yardCx, z: yardCz, w: YARD.x1 - YARD.x0, d: YARD.z0 - YARD.z1,
    sign: { x: (YARD.x0 + YARD_GATE.x0) / 2, y: 1.3, z: YARD.z0 + 0.1, rot: 0, w: 3.6 },
  });
  fence(YARD.x0, YARD.z0, YARD_GATE.x0, YARD.z0);
  fence(YARD_GATE.x1, YARD.z0, YARD.x1, YARD.z0);
  fence(YARD.x0, YARD.z0, YARD.x0, YARD.z1);
  fence(YARD.x1, YARD.z0, YARD.x1, YARD.z1);
  fence(YARD.x0, YARD.z1, FIELD_GATE.x0, YARD.z1);
  fence(FIELD_GATE.x1, YARD.z1, YARD.x1, YARD.z1);

  // Lean-to shelter against the back fence: three posts and a sloping tin roof.
  const LT = { x0: 43, x1: 51, zBack: YARD.z1 + 0.2, zFront: YARD.z1 + 5 };
  for (const px of [LT.x0, (LT.x0 + LT.x1) / 2, LT.x1]) {
    add({ x: px, z: LT.zFront, w: 0.18, h: 2.5, d: 0.18, color: 'moor' });
  }
  add({
    id: 'lean-to-roof', x: (LT.x0 + LT.x1) / 2, z: (LT.zBack + LT.zFront) / 2, y: 2.75,
    w: LT.x1 - LT.x0 + 0.6, h: 0.08, d: LT.zFront - LT.zBack + 0.8, pitch: 0.12,
    color: 'rust', solid: false, hideWhenInside: 'lean-to',
  });
  places.push({ id: 'lean-to', name: 'Lean-to', x: (LT.x0 + LT.x1) / 2, z: (LT.zBack + LT.zFront) / 2, w: LT.x1 - LT.x0, d: LT.zFront - LT.zBack });
  // Under the lean-to: a pallet stack and an old tarp (timber to collect later).
  add({ x: 45, z: -28.6, w: 1.2, h: 0.6, d: 1.0, color: 'sand' });
  add({ x: 45.1, z: -28.6, y: 0.6, w: 1.2, h: 0.15, d: 1.0, color: 'moor', solid: false });
  add({ x: 48.8, z: -29, w: 1.6, h: 0.5, d: 1.2, color: 'teal' });
  // Odds and ends: drums, a tyre stack, a heap of scrap.
  add({ x: 64.6, z: -9.5, w: 0.65, h: 0.9, d: 0.65, color: 'terracotta' });
  add({ x: 64.7, z: -10.6, w: 0.65, h: 0.9, d: 0.65, color: 'rust' });
  add({ x: 64.5, z: -28.5, w: 0.9, h: 0.9, d: 0.9, color: 'ink' });
  add({ x: 62.5, z: -29.2, w: 1.8, h: 0.7, d: 1.3, rot: 0.3, color: 'rust' });

  // Componentised objects are rendered from their archetypes by the world view.

  // Your dead box-van rig, in the middle of the yard.
  vehicles.push(deadBoxVan({ id: 'van', x: yardCx + 1, z: -18, rot: 0 }));

  // ── Wreck field ─────────────────────────────────────────
  const fieldCx = (FIELD.x0 + FIELD.x1) / 2;
  const fieldCz = (FIELD.z0 + FIELD.z1) / 2;
  ground.push({ id: 'wreck-ground', x: fieldCx, z: fieldCz, w: FIELD.x1 - FIELD.x0, d: FIELD.z0 - FIELD.z1, color: 'moor', layer: 1 });
  drystone(FIELD.x0, FIELD.z0, FIELD.x0, FIELD.z1);
  drystone(FIELD.x1, FIELD.z0, FIELD.x1, FIELD.z1);
  drystone(FIELD.x0, FIELD.z1, FIELD.x1, FIELD.z1);
  places.push({ id: 'wreck-field', name: 'Wreck field', x: fieldCx, z: fieldCz, w: FIELD.x1 - FIELD.x0, d: FIELD.z0 - FIELD.z1 });
  vehicles.push(
    ...wrecks([
      { id: 'wreck-pickup', x: 47, z: -38, rot: 0.5 },
      { id: 'wreck-halden', x: 60.5, z: -39.5, rot: -1.1 },
      { id: 'wreck-kestrel', x: 48, z: -50.5, rot: 2.4 },
      { id: 'wreck-runner', x: 61, z: -52, rot: 0.8 },
    ]),
  );
  for (let i = 0; i < 12; i++) {
    const s = rng.range(0.5, 1.1);
    add({
      x: rng.range(FIELD.x0 + 1.5, FIELD.x1 - 1.5), z: rng.range(FIELD.z1 + 1.5, FIELD.z0 - 4),
      w: s, h: s * 0.6, d: s * 1.2, rot: rng.range(0, Math.PI),
      color: rng.pick(['rust', 'slate', 'ink'] as PaletteKey[]), solid: s > 0.9,
    });
  }

  // ── South side ──────────────────────────────────────────
  terrace(-TOWN_END_X + 2, -18, 'south');

  // Nell's café, with the job board and two tables outside.
  building({ id: 'cafe', x: -9, w: 14, d: 10, h: 6.6, side: 'south', front: FRONT_S, color: 'cream', door: 'terracotta', doorX: 2 });
  deco({ x: -12.5, z: FRONT_S - 0.06, y: 0.7, w: 4.5, h: 1.8, d: 0.1, color: 'sky' });
  deco({ x: -9, z: FRONT_S - 0.6, y: 2.7, w: 13, h: 0.12, d: 1.2, color: 'terracotta' });
  places.push({
    id: 'cafe', name: "Nell's Café", x: -9, z: 7.5, w: 15, d: 5,
    sign: { x: -9, y: 4.3, z: FRONT_S - 0.14, rot: Math.PI, w: 7 },
  });
  add({ id: 'job-board', x: -3.2, z: 5.9, w: 1.8, h: 2.1, d: 0.25, color: 'sand' });
  places.push({
    id: 'job-board', name: 'Job board', x: -3.2, z: 4.8, w: 3, d: 2.2,
    sign: { x: -3.2, y: 2.25, z: 5.75, rot: Math.PI, w: 1.7 },
  });
  for (const tx of [-14.5, -11]) add({ x: tx, z: 5.6, w: 0.9, h: 0.75, d: 0.9, color: 'teal' });

  drystone(-2, FRONT_S + 9, 8, FRONT_S + 9); // back of the ginnel

  // Hartley's Garage (NPC rival).
  ground.push({ id: 'hartley-forecourt', x: 20, z: 9, w: 24, d: 4, color: 'slate', layer: 1 });
  building({ id: 'hartleys', x: 20, w: 22, d: 12, h: 5.6, side: 'south', front: FRONT_S + 4, color: 'sand', roof: 'flat', door: 'ink', doorX: -8, windows: false });
  deco({ x: 22, z: FRONT_S + 4 - 0.06, w: 8, h: 3.6, d: 0.1, color: 'teal' });
  places.push({
    id: 'hartleys', name: "Hartley's Garage", x: 20, z: 9, w: 24, d: 5,
    sign: { x: 20, y: 4.4, z: FRONT_S + 4 - 0.14, rot: Math.PI, w: 9 },
  });
  add({ x: 12, z: 9.4, w: 0.7, h: 1.7, d: 0.5, color: 'terracotta' }); // dry pump

  terrace(36, TOWN_END_X - 2, 'south');

  // ── Street furniture ────────────────────────────────────
  for (let x = -60; x <= 60; x += 20) {
    for (const z of [-(STREET_HALF + 0.5), STREET_HALF + 0.5]) {
      add({ x, z, w: 0.18, h: 4.8, d: 0.18, color: 'ink' });
      add({ x, z, y: 4.8, w: 0.5, h: 0.12, d: 0.9, color: 'teal', solid: false });
    }
  }
  // Checkpoint barrier stub at the edge of town, left from the war.
  add({ x: TOWN_END_X - 1, z: 5.2, w: 0.5, h: 1.1, d: 0.5, color: 'slate' });
  add({ x: TOWN_END_X - 1, z: 3.5, y: 0.8, w: 0.12, h: 0.18, d: 3, color: 'terracotta', solid: false });
  places.push({
    id: 'graft-sign', name: 'Graft', x: TOWN_END_X + 2, z: 5.6, w: 2, d: 1,
    sign: { x: TOWN_END_X + 2, y: 1.6, z: 5.6, rot: Math.PI / 2, w: 2.6 },
  });
  add({ x: TOWN_END_X + 2, z: 5.6, w: 0.12, h: 1.2, d: 0.12, color: 'ink' });

  places.push({ id: 'garage-street', name: 'Garage Street, Graft', x: 0, z: 0, w: TOWN_END_X * 2, d: 14 });

  // ── A-road east ─────────────────────────────────────────
  places.push({ id: 'a-road', name: 'A-road out of Graft', x: (TOWN_END_X + AROAD_END_X) / 2, z: 0, w: AROAD_END_X - TOWN_END_X, d: 16 });
  for (const z of [-8, 8]) {
    for (let x = TOWN_END_X + 4; x < AROAD_END_X; x += 50) drystone(x, z, Math.min(x + 46, AROAD_END_X), z);
  }
  for (let i = 0; i < 18; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    add({
      x: rng.range(-80, 300), z: side * rng.range(75, 120),
      w: rng.range(40, 80), h: rng.range(10, 26), d: rng.range(30, 50),
      color: rng.pick(['moor', 'sage'] as PaletteKey[]), shape: 'hill', solid: false,
    });
  }
  for (let i = 0; i < 10; i++) {
    const x = rng.range(TOWN_END_X + 10, AROAD_END_X - 5);
    const z = (rng.next() < 0.5 ? -1 : 1) * rng.range(11, 30);
    add({ x, z, w: 0.4, h: 2.2, d: 0.4, color: 'ink', solid: false });
    add({ x, z, y: 2.0, w: 3.2, h: 3.6, d: 3.2, color: 'sage', shape: 'hill', solid: false });
  }

  // Dispersed survivor groups are placed across the wider district, away from the town centre.
  const population = generateSurvivorGroups('graft', seed);
  npcs.push(...population.npcs);
  places.push(...population.places);
  ground.push(...population.ground);
  blocks.push(...population.blocks);

  // Tomasz's stranded lorry cab on the verge (his job starts when Nell mentions it).
  vehicles.push(tomaszCab({ id: 'tomasz-cab', x: 214, z: 2.4, rot: -Math.PI / 2 }));

  // Working rigs parked in town.
  vehicles.push(townRig({ id: 'nell-pickup', x: -9, z: 2.6, rot: Math.PI / 2 }, "Nell's pickup rig", 'pickup', 'teal'));
  vehicles.push(townRig({ id: 'ray-mule', x: 26, z: 9.2, rot: Math.PI / 2 }, "Ray's mule", 'mule', 'sage'));

  // ── People ──────────────────────────────────────────────
  npcs.push({ id: 'ada', name: 'Ada Dobson', role: 'Runs the parts shop', x: -24, z: -6.0, rot: 0, color: 'teal', dialogue: ['You after something specific, or just seeing what the shelves have left?', 'I can usually find a substitute if you bring me a sample and know what it needs to do.', 'Batteries and decent copper are getting harder to come by. Ask Wilf what he has been pulling out of the scrap.'] });
  npcs.push({ id: 'ray', name: 'Ray Hartley', role: 'Runs the rival garage', x: 15.5, z: 9.6, rot: Math.PI, color: 'slate', dialogue: ['Another engineer setting up shop? Graft is not short of people with big plans.', 'Customers care about a repair that lasts. A quick fix that fails on the road costs you twice.', 'Get that van moving before you start promising anyone a fleet service.'] });
  npcs.push({ id: 'nell', name: 'Nell', role: 'Keeps the café; hears everything', x: -6.2, z: 5.8, rot: Math.PI, color: 'terracotta', dialogue: ['Tea is on. You look like you have been underneath that van all morning.', 'A convoy came through before the road closed. One driver never made it back to the others.', 'Tomasz is stranded out past the old road. If you can tow him in, he might know what is happening further east.'] });
  npcs.push({ id: 'wilf', name: 'Wilf Tunnicliffe', role: 'Market trader: scrap for fuel', x: 3.5, z: -14.3, rot: 0, color: 'sage', dialogue: ['Scrap for fuel, copper for components. Nothing moves for free these days.', 'Bring me clean metal and I might make you a better deal than the yard price.', 'Keep an eye on the relay compound. The old equipment still has useful parts if you know what to look for.'] });
  npcs.push({ id: 'tomasz', name: 'Tomasz', role: 'Convoy driver, stranded', x: 210, z: 5.4, rot: Math.PI, color: 'sage', dialogue: ['You are the mechanic? My cab is dead and the convoy has gone on without me.', 'I heard a grinding noise before the drivetrain locked. I did not have the tools to strip it here.', 'If you can tow the cab somewhere safe, I can tell you which road is still passable.'] });

  return {
    seed,
    mapId: 'graft',
    name: 'Garage Street, Graft',
    bounds: { minX: -TOWN_END_X + 1, maxX: AROAD_END_X, minZ: -61, maxZ: 30 },
    ground,
    blocks,
    places,
    plots,
    stations,
    vehicles,
    npcs,
    salvage,
    objects,
    // Dropped off just inside your yard gate, looking at the dead van.
    spawn: { x: 52, z: -10, rot: Math.PI },
  };
}
