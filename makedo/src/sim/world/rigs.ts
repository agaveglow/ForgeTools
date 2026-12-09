// The hand-placed rigs of 0.1: your dead box-van, the wrecks to strip, and a few
// working rigs around Graft. Each one is assembled from modules (see data/modules.ts).

import type { ModuleId, PartId } from '../data/modules';
import type { ModuleRef, PaletteKey, PartRef, Vehicle } from '../types';

const m = (def: ModuleId, condition: number, paint?: PaletteKey): ModuleRef => ({ def, condition, paint });
const p = (def: PartId, condition: number, extra: Partial<PartRef> = {}): PartRef => ({ def, condition, ...extra });

type Placement = { id: string; x: number; z: number; rot: number };

/**
 * Your rig: a box-van body bolted onto an old Brennan pickup chassis, with an antenna mast
 * and an odd Halden rear wheel. It's dead, with the four 0.1 faults:
 * flat battery, missing front wheel, seized worn brakes, holed exhaust and an empty tank.
 */
export function deadBoxVan(at: Placement): Vehicle {
  return {
    ...at,
    name: 'Your box-van rig',
    owner: 'player',
    frame: m('brennanPickupFrame', 0.7, 'rust'),
    engine: m('brennan24Diesel', 0.65),
    drivetrain: m('brennanRwd5', 0.7),
    body: m('boxVanBody', 0.6, 'sand'),
    wheels: [null, m('brennanSteel15', 0.6), m('haldenAlloy15', 0.7), m('brennanSteel15', 0.55)],
    parts: {
      battery: p('carBattery', 0.7, { charge: 0.04 }),
      exhaust: p('exhaustSection', 0.3, { holed: true }),
      brakePads: p('brakePadSet', 0),
      caliper: p('brakeCaliper', 0.5, { seized: true }),
    },
    mods: { roof: 'antennaMast', front: 'cableTiedLights' },
    fuel: 0,
    rev: 0,
  };
}

/** The wreck field: 2 to 4 useful things in each. */
export function wrecks(at: Placement[]): Vehicle[] {
  const [a, b, c, d] = at;
  return [
    {
      ...a,
      name: 'Wrecked Brennan pickup rig',
      owner: 'nobody',
      wreck: true,
      frame: m('brennanPickupFrame', 0.4, 'rust'),
      engine: null,
      drivetrain: m('brennanRwd5', 0.3),
      body: m('pickupCabBody', 0.3, 'teal'),
      // A matching Brennan wheel for your van's empty front hub.
      wheels: [m('brennanSteel15', 0.65), null, m('brennanSteel15', 0.4), null],
      parts: {
        battery: null,
        exhaust: p('exhaustSection', 0.75),
        brakePads: p('brakePadSet', 0.6),
        caliper: p('brakeCaliper', 0.6),
      },
      mods: { roof: 'scaffoldRack' },
      fuel: 0.8,
      rev: 0,
    },
    {
      ...b,
      name: 'Halden Estate wreck (pre-war)',
      owner: 'nobody',
      wreck: true,
      frame: m('haldenFloorpan', 0.4, 'slate'),
      engine: m('halden20Petrol', 0.35),
      drivetrain: m('haldenRwd5', 0.4),
      body: m('haldenEstateShell', 0.35, 'slate'),
      wheels: [m('haldenAlloy15', 0.6), m('haldenAlloy15', 0.5), null, m('haldenAlloy15', 0.45)],
      parts: {
        battery: p('carBattery', 0.8, { charge: 0.4 }),
        exhaust: p('exhaustSection', 0.2, { holed: true }),
        brakePads: p('brakePadSet', 0.55),
        caliper: p('brakeCaliper', 0.5),
      },
      mods: {},
      fuel: 0.6,
      rev: 0,
    },
    {
      ...c,
      name: 'Kestrel Hatch wreck (pre-war)',
      owner: 'nobody',
      wreck: true,
      frame: m('kestrelFloorpan', 0.35, 'sage'),
      engine: m('kestrel13Petrol', 0.4),
      drivetrain: m('kestrelFwd4', 0.4),
      body: m('kestrelHatchShell', 0.3, 'sage'),
      // Kestrel wheels: wrong bolt pattern for the van.
      wheels: [m('kestrelSteel13', 0.5), null, m('kestrelSteel13', 0.4), m('kestrelSteel13', 0.3)],
      parts: {
        battery: null,
        exhaust: p('exhaustSection', 0.6),
        brakePads: p('brakePadSet', 0.3),
        caliper: p('brakeCaliper', 0.4, { seized: true }),
      },
      mods: {},
      fuel: 0.4,
      rev: 0,
    },
    {
      ...d,
      name: 'Burnt-out scrap runner',
      owner: 'nobody',
      wreck: true,
      frame: m('tubeBuggyFrame', 0.3, 'rust'),
      engine: null,
      drivetrain: null,
      body: m('buggyCage', 0.4, 'terracotta'),
      wheels: [m('knobblyBuggy', 0.4), null, null, m('knobblyBuggy', 0.3)],
      parts: {},
      mods: { front: 'bullBar' },
      fuel: 0,
      rev: 0,
    },
  ];
}

/** Tomasz's convoy lorry cab, stranded on the A-road with a battery past saving. */
export function tomaszCab(at: Placement): Vehicle {
  return {
    ...at,
    name: "Tomasz's lorry cab",
    owner: 'npc',
    frame: m('varrickTruckFrame', 0.75, 'ink'),
    engine: m('varrick67Diesel', 0.8),
    drivetrain: m('varrickTruck6', 0.8),
    body: m('varrickCab', 0.7, 'terracotta'),
    wheels: [m('varrickTruck22', 0.7), m('varrickTruck22', 0.7), m('varrickTruck22', 0.6), m('varrickTruck22', 0.65)],
    parts: {
      battery: p('truckBattery', 0.15, { charge: 0.08 }),
      exhaust: p('exhaustSection', 0.8),
      brakePads: p('brakePadSet', 0.6),
      caliper: p('brakeCaliper', 0.8),
    },
    mods: { front: 'cableTiedLights', body: 'sidePlate' },
    fuel: 4,
    rev: 0,
  };
}

/** A working rig belonging to someone in town, parked up. */
export function townRig(at: Placement, name: string, kind: 'pickup' | 'mule', paint: PaletteKey): Vehicle {
  return {
    ...at,
    name,
    owner: 'npc',
    frame: m('brennanPickupFrame', 0.8, 'ink'),
    engine: m('brennan24Diesel', 0.8),
    drivetrain: m('brennanRwd5', 0.8),
    body: m(kind === 'mule' ? 'muleFlatbed' : 'pickupCabBody', 0.75, paint),
    wheels: [m('brennanSteel15', 0.8), m('brennanSteel15', 0.8), m('brennanSteel15', 0.7), m('haldenAlloy15', 0.7)],
    parts: {
      battery: p('carBattery', 0.8, { charge: 0.9 }),
      exhaust: p('exhaustSection', 0.8),
      brakePads: p('brakePadSet', 0.7),
      caliper: p('brakeCaliper', 0.8),
    },
    mods: kind === 'mule' ? { front: 'bullBar' } : { roof: 'scaffoldRack' },
    fuel: 2,
    rev: 0,
  };
}
