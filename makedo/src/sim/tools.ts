// The DIY build tools' rules: what each tool would work on from where you stand,
// how long it takes, what it needs, and what happens when the job is done.
// The sim calls findToolTarget() every step; holding E works the target.

import { ITEMS, carryDef, type CarryId } from './data/items';
import { BAG_ITEM_LIMIT, BODY_SCRAP, HEAPS, SALVAGE_JOBS, type SalvageSlot } from './data/tools';
import { areaView, type InspectArea } from './inspect';
import { rigStats } from './rig';
import type { Sim } from './sim';
import type { Vehicle } from './types';

export interface ToolTarget {
  /** Identifies the job, so progress resets if you turn to something else. */
  key: string;
  /** What it does, for the prompt: "Unbolt the front-left wheel". */
  text: string;
  /** How long to hold E. 0 means a single press does it. */
  seconds: number;
  /** Why you can't, if you can't (a missing tool, a full bag). */
  blocked?: string;
  /** Do it. */
  run: () => void;
}

/** How close a part must be to you to work on it (m). */
const REACH = 2.4;
/** How close a loose thing must be to grab it (m). */
const GRAB_REACH = 2.0;

const CORNERS: InspectArea[] = ['wheelFL', 'wheelFR', 'wheelRL', 'wheelRR'];
const CORNER_NAMES = ['front-left', 'front-right', 'rear-left', 'rear-right'];

/** What the tool you have out would do right now, if anything. */
export function findToolTarget(sim: Sim): ToolTarget | undefined {
  const p = sim.state.player;
  if (p.inVehicle) return undefined;
  switch (p.tool) {
    case 'salvage':
      return salvageTarget(sim);
    case 'grab':
      return grabTarget(sim);
    default:
      return undefined; // weld and bolt come next
  }
}

/**
 * A thing's name for a sentence: "the scrap metal bundle", "a Brennan steel wheel".
 * Makes (Brennan, Halden, Kestrel) keep their capital letter.
 */
export function thingName(id: CarryId, article?: 'a'): string {
  const d = carryDef(id);
  const name = d.kind === 'module' ? d.name : d.name.charAt(0).toLowerCase() + d.name.slice(1);
  if (!article) return name;
  return (/^[aeiou]/i.test(name) ? 'an ' : 'a ') + name;
}

// ── Salvage ─────────────────────────────────────────────────

interface Candidate extends ToolTarget {
  x: number;
  z: number;
}

function needs(sim: Sim, slot: SalvageSlot): string | undefined {
  const tool = SALVAGE_JOBS[slot].needs;
  return sim.carrying(tool) ? undefined : `needs a ${ITEMS[tool].name.toLowerCase()}`;
}

/** Everything you could take off one rig, each at the spot on the rig where it is. */
function rigCandidates(sim: Sim, v: Vehicle): Candidate[] {
  const out: Candidate[] = [];
  const at = (area: InspectArea) => sim.rigPoint(v, areaView(v, area).at);
  const job = (slot: SalvageSlot, key: string, text: string, pos: { x: number; z: number }, run: () => void) =>
    out.push({ key: `${v.id}:${key}`, text, seconds: SALVAGE_JOBS[slot].seconds, blocked: needs(sim, slot), run, ...pos });

  v.wheels.forEach((w, i) => {
    if (!w) return;
    const pos = at(CORNERS[i]);
    job('wheel', `wheel${i}`, `Unbolt the ${CORNER_NAMES[i]} wheel`, pos, () => {
      v.wheels[i] = null;
      sim.dropNear({ def: w.def, condition: w.condition, paint: w.paint }, pos);
      v.rev++;
    });
  });
  const bat = v.parts.battery;
  if (bat) {
    const pos = at('engineBay');
    job('battery', 'battery', 'Unbolt the battery', pos, () => {
      v.parts.battery = null;
      sim.dropNear({ ...bat }, pos);
      v.rev++;
    });
  }
  const ex = v.parts.exhaust;
  if (ex) {
    const pos = at('underside');
    job('exhaust', 'exhaust', 'Unbolt the exhaust section', pos, () => {
      v.parts.exhaust = null;
      sim.dropNear({ ...ex }, pos);
      v.rev++;
    });
  }
  // The brakes are behind a front wheel: take the wheel off first. Caliper first, then pads.
  const open = [0, 1].find((i) => !v.wheels[i]);
  if (open !== undefined) {
    const pos = at(CORNERS[open]);
    const cal = v.parts.caliper;
    const pads = v.parts.brakePads;
    if (cal) {
      job('caliper', 'caliper', 'Unbolt the brake caliper', pos, () => {
        v.parts.caliper = null;
        sim.dropNear({ ...cal }, pos);
        v.rev++;
      });
    } else if (pads) {
      job('brakePads', 'pads', 'Slide out the brake pads', pos, () => {
        v.parts.brakePads = null;
        sim.dropNear({ ...pads }, pos);
        v.rev++;
      });
    }
  }
  // Only wrecks get broken up: a body shell comes apart into scrap.
  if (v.wreck && v.body) {
    const body = v.body;
    const half = rigStats(v).length / 2;
    const pos = sim.rigPoint(v, { x: 0, z: -half });
    job('body', 'body', 'Break the body shell down for scrap', pos, () => {
      v.body = null;
      for (let k = 0; k < BODY_SCRAP; k++) sim.dropNear({ def: 'scrapBundle', condition: body.condition }, pos);
      v.rev++;
    });
  }
  return out;
}

function salvageTarget(sim: Sim): ToolTarget | undefined {
  const p = sim.state.player;
  const all: Candidate[] = [];
  for (const v of sim.state.world.vehicles) {
    // Wrecks, and your own rig (to swap its parts). Never someone else's.
    if (!v.wreck && v.owner !== 'player') continue;
    if (Math.hypot(v.x - p.x, v.z - p.z) > rigStats(v).length + REACH) continue;
    all.push(...rigCandidates(sim, v));
  }
  for (const h of sim.state.world.heaps) {
    if (h.left <= 0) continue;
    const def = HEAPS[h.kind];
    all.push({
      key: h.id, x: h.x, z: h.z, seconds: def.seconds,
      text: `Pull ${thingName(def.gives, 'a')} from the ${def.name}`,
      run: () => {
        h.left--;
        sim.dropNear({ def: def.gives, condition: 0.6 }, h);
      },
    });
  }
  let best: Candidate | undefined;
  let bestD = REACH;
  for (const c of all) {
    const d = Math.hypot(c.x - p.x, c.z - p.z);
    if (d < bestD) {
      best = c;
      bestD = d;
    }
  }
  return best;
}

// ── Grab ────────────────────────────────────────────────────

function grabTarget(sim: Sim): ToolTarget | undefined {
  const p = sim.state.player;
  const held = p.hands;
  if (held) {
    return {
      key: 'putdown', seconds: 0, text: `Put down the ${thingName(held.def)}`,
      run: () => {
        p.hands = undefined;
        sim.dropNear(held, { x: p.x + Math.sin(p.rot) * 0.8, z: p.z + Math.cos(p.rot) * 0.8 }, 0);
      },
    };
  }
  let best: { id: string; d: number } | undefined;
  for (const pc of sim.state.world.pieces) {
    const d = Math.hypot(pc.x - p.x, pc.z - p.z);
    if (d < GRAB_REACH && (!best || d < best.d)) best = { id: pc.id, d };
  }
  if (!best) return undefined;
  const piece = sim.state.world.pieces.find((pc) => pc.id === best.id)!;
  const def = carryDef(piece.thing.def);
  const name = thingName(piece.thing.def);
  const take = (into: 'bag' | 'hands') => () => {
    sim.state.world.pieces = sim.state.world.pieces.filter((pc) => pc !== piece);
    if (into === 'bag') p.bag.push(piece.thing);
    else p.hands = piece.thing;
  };
  const fitsBag = def.weight <= BAG_ITEM_LIMIT && sim.bagWeight() + def.weight <= sim.bagCapacity();
  if (fitsBag) return { key: `grab:${piece.id}`, seconds: 0, text: `Put the ${name} in your bag`, run: take('bag') };
  // Too big for the bag, or the bag is full: carry it in your hands.
  return { key: `grab:${piece.id}`, seconds: 0, text: `Pick up the ${name}`, run: take('hands') };
}

