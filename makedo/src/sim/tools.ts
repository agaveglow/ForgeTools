// The DIY build tools' rules: what each tool would work on from where you stand,
// how long it takes, what it needs, and what happens when the job is done.
// The sim calls findToolTarget() every step; holding E works the target.

import { ITEMS, carryDef, type CarryId } from './data/items';
import { MODULES, PARTS, type ModuleId, type WheelDef } from './data/modules';
import { BAG_ITEM_LIMIT, BODY_SCRAP, BOLT_JOBS, CUT_RADIUS, HEAPS, SALVAGE_JOBS, TORQUE, WELD_JOBS, type BoltSlot, type Fixings, type SalvageSlot, type WeldJob } from './data/tools';
import { areaView, type InspectArea } from './inspect';
import { frameDef, rigStats } from './rig';
import type { Sim } from './sim';
import type { CarriedItem, Fixed, PartRef, Vehicle } from './types';
import { componentWorldPosition, nearbyPieceCluster, sectionAssemblyPosition } from './building';
import { distanceToBox, vehicleBox } from './collision';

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
  /** The fixings undone (or done up) as you hold, for the "2 of 4 out" text. */
  fixings?: Fixings;
  /** Doing fixings up rather than undoing them. */
  fitting?: boolean;
  /** A torque moment instead of a plain hold: called with how far the marker got when you let go. */
  torque?: (amount: number) => void;
}

/** How close a part must be to you to work on it (m). */
const REACH = 2.4;
/** How close a loose thing must be to grab it (m). */
const GRAB_REACH = 2.0;

const CORNERS: InspectArea[] = ['wheelFL', 'wheelFR', 'wheelRL', 'wheelRR'];
const CORNER_NAMES = ['front-left', 'front-right', 'rear-left', 'rear-right'];

/** What the tool you have out would do right now, if anything. */
export function findToolTarget(sim: Sim): ToolTarget | undefined {
  const p = sim.me;
  if (p.inVehicle) return undefined;
  switch (p.tool) {
    case 'salvage':
      return salvageTarget(sim);
    case 'grab':
      return grabTarget(sim);
    case 'siphon':
      return siphonTarget(sim);
    case 'bolt':
      return boltTarget(sim);
    case 'weld':
      return weldTarget(sim);
    default:
      return undefined;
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

/** A part as a loose thing: how tight it was is about the rig, not the part. */
function bare<T extends Fixed>(ref: T): Omit<T, keyof Fixed> {
  const { torqued: _t, under: _u, felt: _f, ...rest } = ref;
  return rest;
}

interface Candidate extends ToolTarget {
  x: number;
  z: number;
  /** When several jobs are at the same spot, the lower one comes first (pads before caliper before wheel). */
  order?: number;
}

/**
 * Where you reach a part from, on the rig's outline: the battery from the front, the exhaust
 * from the middle of whichever side you're on, brakes and wheels at their corner.
 */
function partSpot(sim: Sim, v: Vehicle, slot: 'battery' | 'exhaust' | 'alternator') {
  const s = rigStats(v);
  if (slot === 'battery') return sim.rigPoint(v, { x: 0, z: s.length / 2 - 0.2 });
  if (slot === 'alternator') return sim.rigPoint(v, { x: 0.35, z: s.length / 2 - 0.7 });
  const p = sim.me;
  // Which side of the rig you're on: the rig's +X is its left.
  const side = Math.sign((p.x - v.x) * Math.cos(v.rot) - (p.z - v.z) * Math.sin(v.rot)) || 1;
  return sim.rigPoint(v, { x: side * (s.width / 2), z: -0.4 });
}

const BUILD_REACH = 1.8;
const MAX_BUILD_PIECES = 6;

/** Scrap held by the player; ground pieces may themselves be part of the construction. */
function carriedScrapCount(sim: Sim): number {
  return (sim.me.hands?.def === 'scrapBundle' ? 1 : 0)
    + sim.me.bag.filter((item) => item.def === 'scrapBundle').length;
}

function consumeCarriedScrap(sim: Sim, count: number) {
  for (let i = 0; i < count; i++) {
    if (sim.me.hands?.def === 'scrapBundle') {
      sim.me.hands = undefined;
      continue;
    }
    const index = sim.me.bag.findIndex((item) => item.def === 'scrapBundle');
    if (index >= 0) sim.me.bag.splice(index, 1);
  }
}

/**
 * Connect a deliberately arranged cluster of loose pieces. The same assembly model is used
 * by Bolt and Weld; only the connection method and required materials differ.
 */
function assemblyCandidate(sim: Sim, method: 'bolt' | 'weld'): Candidate | undefined {
  const p = sim.me;
  if (p.holdingAssembly) {
    const assembly = sim.state.world.assemblies.find((item) => item.id === p.holdingAssembly && item.owner === p.id);
    if (!assembly) return undefined;
    const piece = sim.state.world.pieces
      .filter((item) => !item.vel && Math.hypot(item.x - p.x, item.z - p.z) <= BUILD_REACH)
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (!piece) return undefined;
    const blocked = method === 'bolt'
      ? !sim.carrying('socketSet') ? 'needs a socket set' : undefined
      : !sim.carrying('buzzWelder') ? 'needs a welder'
        : carriedScrapCount(sim) < 1 ? 'needs a scrap bundle in your bag or hands' : undefined;
    return {
      key: `assembly:add:${assembly.id}:${piece.id}:${method}`,
      text: `${method === 'bolt' ? 'Bolt' : 'Weld'} the ${thingName(piece.thing.def)} onto the construction`,
      seconds: 1.2,
      blocked,
      x: piece.x,
      z: piece.z,
      order: -3,
      run: () => {
        if (method === 'weld') consumeCarriedScrap(sim, 1);
        const changed = sim.addPieceToAssemblyFromWorld(assembly.id, piece.id, method);
        p.said = { text: changed.function === 'unclassified' ? 'Part added to the construction.' : `The construction is now a ${changed.function === 'trolleyJack' ? 'trolley jack' : changed.function === 'workbench' ? 'workbench' : 'generator frame'}.`, at: sim.state.clock };
      },
    };
  }
  const pieces = nearbyPieceCluster(
    sim.state.world.pieces,
    p.x,
    p.z,
    BUILD_REACH,
    1.45,
    MAX_BUILD_PIECES,
  );
  if (pieces.length < 2) return undefined;
  const joins = pieces.length - 1;
  const blocked = method === 'bolt'
    ? !sim.carrying('socketSet') ? 'needs a socket set'
      : undefined
    : !sim.carrying('buzzWelder') ? 'needs a welder'
      : carriedScrapCount(sim) < joins ? `needs ${joins} scrap bundle${joins === 1 ? '' : 's'} in your bag or hands`
        : undefined;
  const x = pieces.reduce((sum, piece) => sum + piece.x, 0) / pieces.length;
  const z = pieces.reduce((sum, piece) => sum + piece.z, 0) / pieces.length;
  return {
    key: `assembly:${method}:${pieces.map((piece) => piece.id).join(':')}`,
    text: method === 'bolt'
      ? `Bolt ${pieces.length} loose parts together`
      : `Weld ${pieces.length} loose parts together`,
    seconds: 1.2 * joins,
    blocked,
    x,
    z,
    order: -2,
    run: () => {
      if (method === 'weld') consumeCarriedScrap(sim, joins);
      sim.createAssemblyFromPieces(pieces.map((piece) => piece.id), method);
      const created = sim.state.world.assemblies[sim.state.world.assemblies.length - 1];
      const label = created?.function === 'unclassified' ? 'a new construction' : `a ${created.function === 'workbench' ? 'workbench' : created.function === 'trolleyJack' ? 'trolley jack' : 'generator frame'}`;
      p.said = { text: `Connected ${pieces.length} parts into ${label}.`, at: sim.state.clock };
    },
  };
}

/** The job you mean: the nearest one you can do, putting jobs at the same spot in working order. */
function choose(cands: Candidate[], p: { x: number; z: number }): Candidate | undefined {
  let best: Candidate | undefined;
  let bestScore = Infinity;
  for (const c of cands) {
    const d = Math.hypot(c.x - p.x, c.z - p.z);
    if (d > REACH) continue;
    const score = d + (c.blocked ? 1.5 : 0) + (c.order ?? 0) * 0.4;
    if (score < bestScore) {
      best = c;
      bestScore = score;
    }
  }
  return best;
}

function needs(sim: Sim, slot: SalvageSlot): string | undefined {
  const tool = SALVAGE_JOBS[slot].needs;
  return sim.carrying(tool) ? undefined : `needs a ${ITEMS[tool].name.toLowerCase()}`;
}

/** Everything you could take off one rig, each at the spot on the rig where it is. */
function rigCandidates(sim: Sim, v: Vehicle): Candidate[] {
  const out: Candidate[] = [];
  const at = (area: InspectArea) => sim.rigPoint(v, areaView(v, area).at);
  // Cutting the body comes after the parts near you (its spot follows you round the rig).
  const job = (slot: SalvageSlot, key: string, text: string, pos: { x: number; z: number }, run: () => void) =>
    out.push({ key: `${v.id}:${key}`, text, seconds: SALVAGE_JOBS[slot].seconds, fixings: SALVAGE_JOBS[slot].fixings, blocked: needs(sim, slot), run, order: slot === 'body' ? 3 : 0, ...pos });

  v.wheels.forEach((w, i) => {
    if (!w) return;
    const pos = at(CORNERS[i]);
    job('wheel', `wheel${i}`, `Unbolt the ${CORNER_NAMES[i]} wheel`, pos, () => {
      v.wheels[i] = null;
      sim.dropNear({ def: w.def, condition: w.condition, paint: w.paint }, pos);
      v.rev++;
    });
  });
  const engine = v.engine;
  if (engine) {
    const pos = sim.rigPoint(v, { x: 0, z: rigStats(v).length / 2 - 0.9 });
    job('engine', 'engine', 'Unbolt the engine', pos, () => {
      v.engine = null;
      sim.dropNear({ def: engine.def, condition: engine.condition }, pos, 0.8, 1.0);
      v.rev++;
    });
  }
  const alternator = v.parts.alternator;
  if (alternator) {
    const pos = partSpot(sim, v, 'alternator');
    job('alternator', 'alternator', 'Unbolt the alternator', pos, () => {
      v.parts.alternator = null;
      sim.dropNear(bare(alternator), pos, 0.5, 0.8);
      v.rev++;
    });
  }
  const bat = v.parts.battery;
  if (bat) {
    const pos = partSpot(sim, v, 'battery');
    job('battery', 'battery', 'Unbolt the battery', pos, () => {
      v.parts.battery = null;
      sim.dropNear(bare(bat), pos);
      v.rev++;
    });
  }
  const ex = v.parts.exhaust;
  if (ex) {
    const pos = partSpot(sim, v, 'exhaust');
    job('exhaust', 'exhaust', 'Unbolt the exhaust section', pos, () => {
      v.parts.exhaust = null;
      sim.dropNear(bare(ex), pos);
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
        sim.dropNear(bare(cal), pos);
        v.rev++;
      });
    } else if (pads) {
      job('brakePads', 'pads', 'Slide out the brake pads', pos, () => {
        v.parts.brakePads = null;
        sim.dropNear(bare(pads), pos);
        v.rev++;
      });
    }
  }
  // Only wrecks get broken up: each cut takes a panel out of the body shell, and a scrap
  // bundle falls out of the hole. After BODY_SCRAP cuts the shell is gone.
  if (v.wreck && v.body) {
    const body = v.body;
    const hole = nextCut(sim, v);
    const pos = sim.rigPoint(v, hole);
    const cuts = v.cuts?.length ?? 0;
    const last = cuts + 1 >= BODY_SCRAP;
    job('body', 'body', last ? 'Cut away the last of the body shell' : 'Cut a panel out of the body', pos, () => {
      sim.dropNear({ def: 'scrapBundle', condition: body.condition }, pos, 0.9, hole.y);
      if (last) {
        v.body = null;
        delete v.cuts;
      } else (v.cuts ??= []).push(hole);
      v.rev++;
    });
  }
  return out;
}

/**
 * Where the next hole goes: on the side of the body facing you, level with your chest, and
 * moved along if there's already a hole there.
 */
function nextCut(sim: Sim, v: Vehicle) {
  const st = rigStats(v);
  const p = sim.me;
  // You, in the rig's own space.
  const c = Math.cos(v.rot);
  const s = Math.sin(v.rot);
  const dx = p.x - v.x;
  const dz = p.z - v.z;
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const halfW = st.width / 2;
  const halfL = st.length / 2;
  const deck = frameDef(v.frame).deckHeight;
  const y = Math.min(st.height - CUT_RADIUS * 0.6, deck + 0.75);
  // Which face is nearest: a side, the front or the back.
  const sideward = Math.abs(lx) / halfW > Math.abs(lz) / halfL;
  const spot = sideward
    ? { x: Math.sign(lx) * halfW, z: Math.max(-halfL + 0.5, Math.min(halfL - 0.5, lz)) }
    : { x: Math.max(-halfW + 0.4, Math.min(halfW - 0.4, lx)), z: Math.sign(lz) * halfL };
  const taken = (q: { x: number; z: number }) => (v.cuts ?? []).some((h) => Math.hypot(h.x - q.x, h.z - q.z) < CUT_RADIUS * 1.6);
  // Step along the face until there's clean metal.
  for (let k = 0; taken(spot) && k < 8; k++) {
    const dir = k % 2 ? -1 : 1;
    const stepBy = CUT_RADIUS * 1.7 * Math.ceil((k + 1) / 2) * dir;
    if (sideward) spot.z = Math.max(-halfL + 0.4, Math.min(halfL - 0.4, lz + stepBy));
    else spot.x = Math.max(-halfW + 0.3, Math.min(halfW - 0.3, lx + stepBy));
  }
  return { x: spot.x, y, z: spot.z, r: CUT_RADIUS };
}

function salvageTarget(sim: Sim): ToolTarget | undefined {
  const p = sim.me;
  const all: Candidate[] = [];
  for (const v of sim.state.world.vehicles) {
    // Wrecks, and your own rig (to swap its parts). Never someone else's.
    if (!v.wreck && v.owner !== sim.me.id) continue;
    if (Math.hypot(v.x - p.x, v.z - p.z) > rigStats(v).length + REACH) continue;
    all.push(...rigCandidates(sim, v));
  }
  for (const assembly of sim.state.world.assemblies) {
    if (assembly.owner !== p.id || p.holdingAssembly === assembly.id) continue;
    if (Math.hypot(assembly.x - p.x, assembly.z - p.z) > REACH) continue;
    all.push({
      key: `assembly:dismantle:${assembly.id}:${assembly.rev}`,
      text: `Dismantle ${assembly.components.length} connected parts`,
      x: assembly.x,
      z: assembly.z,
      seconds: Math.max(1.5, assembly.components.length * 0.8),
      order: -2,
      run: () => {
        for (const component of assembly.components) {
          sim.restoreAssemblyComponent(assembly, component);
        }
        sim.state.world.assemblies = sim.state.world.assemblies.filter((item) => item.id !== assembly.id);
        p.said = { text: 'The construction has been dismantled into its parts.', at: sim.state.clock };
      },
    });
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
  return choose(all, p);
}

// ── Bolt ────────────────────────────────────────────────────

/** Where a thing would bolt on: a wheel to a hub, a part to its slot. */
function slotOf(t: CarriedItem): BoltSlot | undefined {
  if (t.def in MODULES) return MODULES[t.def as ModuleId].slot === 'wheel' ? 'wheel' : undefined;
  if (t.def in PARTS) return PARTS[t.def as keyof typeof PARTS].slot;
  return undefined;
}

/**
 * Fit what you're holding (or a part from your bag) onto a rig next to you. Every part knows
 * what has to come off first: the old one, and for brakes, the front wheel. Pads go in before
 * the caliper. Wheels must match the hub's stud pattern.
 */
function boltTarget(sim: Sim): ToolTarget | undefined {
  const p = sim.me;
  // What you could fit: your hands first, then anything bolt-on in your bag.
  const sources: { thing: CarriedItem; from: 'hands' | 'bag' }[] = [];
  if (p.hands && slotOf(p.hands)) sources.push({ thing: p.hands, from: 'hands' });
  for (const t of p.bag) if (slotOf(t)) sources.push({ thing: t, from: 'bag' });

  const all: Candidate[] = [];
  let nearRig: Vehicle | undefined;
  for (const v of sim.state.world.vehicles) {
    if (!v.wreck && v.owner !== sim.me.id) continue;
    if (Math.hypot(v.x - p.x, v.z - p.z) > rigStats(v).length + REACH) continue;
    nearRig = v;
    all.push(...torqueCandidates(sim, v));
    for (const src of sources) all.push(...fitCandidates(sim, v, src.thing, src.from));
  }
  if (sim.carrying('socketSet')) {
    for (const assembly of sim.state.world.assemblies) {
      if (assembly.owner !== p.id || Math.hypot(assembly.x - p.x, assembly.z - p.z) > REACH) continue;
      const byId = new Map(assembly.components.map((component) => [component.id, component]));
      for (const joint of assembly.connections) {
        if (joint.method !== 'bolt') continue;
        const a = byId.get(joint.a);
        const b = byId.get(joint.b);
        if (!a || !b) continue;
        const pa = componentWorldPosition(assembly, a);
        const pb = componentWorldPosition(assembly, b);
        all.push({
          key: `unbolt:${assembly.id}:${joint.id}`,
          text: 'Undo this bolted connection',
          x: (pa.x + pb.x) / 2,
          z: (pa.z + pb.z) / 2,
          seconds: 1.2,
          order: -3,
          run: () => {
            sim.disconnectAssemblyConnection(assembly.id, joint.id);
            p.said = { text: 'Bolt undone.', at: sim.state.clock };
          },
        });
      }
    }
  }
  const build = assemblyCandidate(sim, 'bolt');
  if (build) all.push(build);
  const best = choose(all, p);
  if (best) return best;
  if (nearRig && p.hands && slotOf(p.hands)) {
    const name = thingName(p.hands.def);
    return { key: 'nowhere', seconds: 0, text: `Fit the ${name}`, blocked: 'nowhere free for it here (take the old one off first)', run: () => {} };
  }
  return undefined;
}

/** Has this got fixings still to torque? */
function loose(ref: Fixed | null | undefined, slot: BoltSlot): boolean {
  const n = BOLT_JOBS[slot].fixings?.count ?? 0;
  return !!ref && ref.torqued !== undefined && ref.torqued < n;
}

/** Which front corner the brakes are worked on from: the one with its wheel off. */
function caliperCorner(v: Vehicle): number {
  return [0, 1].find((i) => !v.wheels[i]) ?? 0;
}

/**
 * The torque moment, one fixing at a time, for everything fitted but not yet done up.
 * Let go in the green: tight. Under it: loose (you'll feel it on the test drive). Past it:
 * the thread strips and that one has to be done again.
 */
function torqueCandidates(sim: Sim, v: Vehicle): Candidate[] {
  const out: Candidate[] = [];
  const p = sim.me;
  const at = (area: InspectArea) => sim.rigPoint(v, areaView(v, area).at);
  const say = (text: string) => (p.said = { text, at: sim.state.clock });
  const add = (ref: Fixed & { condition: number }, slot: BoltSlot, where: string, pos: { x: number; z: number }) => {
    const fx = BOLT_JOBS[slot].fixings;
    if (!fx) return;
    const tool = BOLT_JOBS[slot].needs;
    const done = ref.torqued ?? 0;
    // Felt something loose on the drive: go round the fixings again, one loose one at a time.
    if (!loose(ref, slot) && ref.felt && (ref.under ?? 0) > 0) {
      out.push({
        key: `${v.id}:retorque:${where}:${ref.under}`, x: pos.x, z: pos.z, order: -1, seconds: 0,
        text: `Go round the ${where}${fx.names} again`,
        blocked: sim.carrying(tool) ? undefined : `needs a ${ITEMS[tool].name.toLowerCase()}`,
        run: () => {},
        torque: (amount) => {
          if (amount < 0.12) return;
          if (amount > TORQUE.green[1]) return void say(`Too tight: stripped the thread on that ${fx.name}. Go again.`);
          if (amount < TORQUE.green[0]) return void say(`Still not quite tight.`);
          ref.under = (ref.under ?? 1) - 1;
          if (!ref.under) delete ref.felt;
          say(ref.under ? 'Tight. There’s another loose one.' : `All the ${fx.names} are tight now.`);
          v.rev++;
        },
      });
      return;
    }
    if (!loose(ref, slot)) return;
    out.push({
      key: `${v.id}:torque:${where}:${done}`, x: pos.x, z: pos.z, order: -1, seconds: 0,
      text: `Torque the ${where}${fx.names} (${done + 1} of ${fx.count})`,
      blocked: sim.carrying(tool) ? undefined : `needs a ${ITEMS[tool].name.toLowerCase()}`,
      run: () => {},
      torque: (amount) => {
        if (amount < 0.12) return; // just a tap: nothing happened
        if (amount > TORQUE.green[1]) {
          ref.condition = Math.max(0, ref.condition - 0.03);
          say(`Too tight: stripped the thread on that ${fx.name}. Back it off and go again.`);
          return;
        }
        ref.torqued = done + 1;
        if (amount < TORQUE.green[0]) {
          ref.under = (ref.under ?? 0) + 1;
          say(`That ${fx.name} isn't quite tight.`);
        } else say(ref.torqued === fx.count ? `All ${fx.count} ${fx.names} done.` : 'Tight.');
        v.rev++;
      },
    });
  };
  v.wheels.forEach((w, i) => w && add(w, 'wheel', `${CORNER_NAMES[i]} `, at(CORNERS[i])));
  if (v.parts.battery) add(v.parts.battery, 'battery', 'battery ', partSpot(sim, v, 'battery'));
  if (v.parts.exhaust) add(v.parts.exhaust, 'exhaust', '', partSpot(sim, v, 'exhaust'));
  if (v.parts.caliper) add(v.parts.caliper, 'caliper', '', at(CORNERS[caliperCorner(v)]));
  return out;
}

function fitCandidates(sim: Sim, v: Vehicle, thing: CarriedItem, from: 'hands' | 'bag'): Candidate[] {
  const p = sim.me;
  const out: Candidate[] = [];
  const slot = slotOf(thing)!;
  const at = (area: InspectArea) => sim.rigPoint(v, areaView(v, area).at);
  const tool = BOLT_JOBS[slot].needs;
  const missing = sim.carrying(tool) ? undefined : `needs a ${ITEMS[tool].name.toLowerCase()}`;
  const name = thingName(thing.def);
  const fromText = from === 'bag' ? ' (from your bag)' : '';
  /** Take it out of your hands or bag. */
  const takeIt = () => {
    if (from === 'hands') p.hands = undefined;
    else p.bag.splice(p.bag.indexOf(thing), 1);
  };
  // Fitted hand-tight: each fixing still needs torquing (see torqueCandidates).
  const fx = BOLT_JOBS[slot].fixings?.count ? { torqued: 0, under: 0 } : {};
  const part = (): PartRef => ({ def: thing.def as PartRef['def'], condition: thing.condition, charge: thing.charge, seized: thing.seized, holed: thing.holed, ...fx });
  // Fitting order at a front corner: pads, then caliper, then the wheel over them.
  const order = { brakePads: 0, caliper: 1, wheel: 2, battery: 0, exhaust: 0, alternator: 0 }[slot];
  const add = (key: string, text: string, pos: { x: number; z: number }, run: () => void, blocked = missing) =>
    out.push({ key: `${v.id}:fit:${key}`, text: text + fromText, seconds: BOLT_JOBS[slot].seconds, fixings: BOLT_JOBS[slot].fixings, fitting: true, blocked, run, order, ...pos });

  switch (slot) {
    case 'wheel': {
      const hub = frameDef(v.frame).boltPattern;
      const wheel = MODULES[thing.def as ModuleId] as WheelDef;
      const studs = (pattern: string) => `${pattern.split('x')[0]}-stud`;
      v.wheels.forEach((w, i) => {
        if (w) return;
        const fits = wheel.boltPattern === hub;
        add(`wheel${i}`, `Bolt the ${name} on the ${CORNER_NAMES[i]} hub`, at(CORNERS[i]), () => {
          v.wheels[i] = { def: thing.def as ModuleId, condition: thing.condition, paint: thing.paint, ...fx };
          takeIt();
          v.rev++;
        }, !fits ? `it's ${studs(wheel.boltPattern)}, the hub is ${studs(hub)}`
          : i < 2 && i === caliperCorner(v) && loose(v.parts.caliper, 'caliper') ? 'torque the caliper bolts first' : missing);
      });
      break;
    }
    case 'battery':
      if (!v.parts.battery) add('battery', `Bolt the ${name} in`, partSpot(sim, v, 'battery'), () => {
        v.parts.battery = part();
        takeIt();
        v.rev++;
      });
      break;
    case 'exhaust':
      if (!v.parts.exhaust) add('exhaust', `Bolt the ${name} on`, partSpot(sim, v, 'exhaust'), () => {
        v.parts.exhaust = part();
        takeIt();
        v.rev++;
      });
      break;
    case 'brakePads':
    case 'caliper': {
      // Brakes sit behind a front wheel. Pads go in first, then the caliper over them.
      const open = [0, 1].find((i) => !v.wheels[i]);
      if (open === undefined) break;
      if (slot === 'brakePads' && !v.parts.brakePads && !v.parts.caliper) {
        add('pads', `Fit the ${name}`, at(CORNERS[open]), () => {
          v.parts.brakePads = part();
          takeIt();
          v.rev++;
        });
      }
      if (slot === 'caliper' && !v.parts.caliper) {
        add('caliper', `Bolt the ${name} on`, at(CORNERS[open]), () => {
          v.parts.caliper = part();
          takeIt();
          v.rev++;
        }, v.parts.brakePads ? missing : 'fit brake pads first');
      }
      break;
    }
  }
  return out;
}

// ── Weld ────────────────────────────────────────────────────

/** How near scrap on the ground must be to weld with it (m): drop a pile by the rig and work. */
const SCRAP_PILE_REACH = 3;

/** Scrap bundles lying on the ground within reach. */
function scrapOnGround(sim: Sim) {
  const p = sim.me;
  return sim.state.world.pieces.filter((pc) => pc.thing.def === 'scrapBundle' && Math.hypot(pc.x - p.x, pc.z - p.z) <= SCRAP_PILE_REACH);
}

/** Scrap bundles you have to hand: in your hands, your bag, and on the ground beside you. */
function scrapToHand(sim: Sim): number {
  const p = sim.me;
  return (p.hands?.def === 'scrapBundle' ? 1 : 0) + p.bag.filter((t) => t.def === 'scrapBundle').length + scrapOnGround(sim).length;
}

/** Burn some scrap: from your hands first, then the ground beside you, then your bag. */
function useScrap(sim: Sim, n: number) {
  const p = sim.me;
  for (let k = 0; k < n; k++) {
    if (p.hands?.def === 'scrapBundle') {
      p.hands = undefined;
      continue;
    }
    const pile = scrapOnGround(sim)[0];
    if (pile) sim.state.world.pieces = sim.state.world.pieces.filter((pc) => pc !== pile);
    else p.bag.splice(p.bag.findIndex((t) => t.def === 'scrapBundle'), 1);
  }
}

/** Weld on your own rig: patch a holed exhaust, or weld scrap plate onto its side. */
function weldTarget(sim: Sim): ToolTarget | undefined {
  const p = sim.me;
  const all: Candidate[] = [];
  const job = (v: Vehicle, kind: WeldJob, text: string, pos: { x: number; z: number }, order: number, run: () => void) => {
    const { scrap, seconds } = WELD_JOBS[kind];
    const blocked = !sim.carrying('buzzWelder')
      ? 'needs a welder (there was an old one by the lean-to)'
      : scrapToHand(sim) < scrap
        ? `needs ${scrap} scrap bundle${scrap > 1 ? 's' : ''}`
        : undefined;
    all.push({ key: `${v.id}:weld:${kind}`, text, seconds, blocked, order, ...pos, run: () => {
      useScrap(sim, scrap);
      run();
      v.rev++;
    } });
  };
  for (const v of sim.state.world.vehicles) {
    if (v.owner !== sim.me.id) continue;
    if (Math.hypot(v.x - p.x, v.z - p.z) > rigStats(v).length + REACH) continue;
    const ex = v.parts.exhaust;
    if (ex?.holed) {
      job(v, 'patchExhaust', 'Weld a patch over the hole in the exhaust', partSpot(sim, v, 'exhaust'), 0, () => {
        ex.holed = false;
        ex.condition = Math.max(ex.condition, 0.5);
      });
    }
    if (!v.mods.body) {
      const side = partSpot(sim, v, 'exhaust');
      job(v, 'sidePlate', 'Weld a scrap plate onto the side', side, 1, () => {
        v.mods.body = 'sidePlate';
      });
    }
  }
  for (const assembly of sim.state.world.assemblies) {
    if (assembly.owner !== p.id) continue;
    for (const component of assembly.components) {
      const kind = carryDef(component.thing.def).kind;
      if (kind !== 'material' && kind !== 'part' && kind !== 'module') continue;
      const condition = typeof component.thing.condition === 'number' ? component.thing.condition : 1;
      if (condition >= 0.999) continue;
      const pose = componentWorldPosition(assembly, component);
      const blocked = !sim.carrying('buzzWelder')
        ? 'needs a welder'
        : scrapToHand(sim) < 1 ? 'needs a scrap bundle in your bag, hands or on the ground' : undefined;
      all.push({
        key: `assembly:repair:${assembly.id}:${component.id}`,
        text: `Weld-repair the ${thingName(component.thing.def)}`,
        seconds: 4,
        blocked,
        x: pose.x,
        z: pose.z,
        order: -1,
        run: () => {
          useScrap(sim, 1);
          const changed = sim.repairAssemblyComponent(assembly.id, component.id, 0.25, p.id);
          const repaired = changed.components.find((part) => part.id === component.id);
          p.said = { text: `Repaired to ${Math.round((repaired?.thing.condition ?? 0) * 100)}% condition.`, at: sim.state.clock };
        },
      });
    }
  }
  for (const assembly of sim.state.world.assemblies) {
    if (assembly.owner !== p.id) continue;
    for (const section of assembly.sections ?? []) {
      if (section.condition >= 0.999) continue;
      const pose = sectionAssemblyPosition(assembly, section.id);
      const blocked = !sim.carrying('buzzWelder')
        ? 'needs a welder'
        : scrapToHand(sim) < 1 ? 'needs a scrap bundle in your bag, hands or on the ground' : undefined;
      all.push({
        key: `assembly:repair-section:${assembly.id}:${section.id}`,
        text: `Weld-repair the ${section.name} section`,
        seconds: 4,
        blocked,
        x: pose.x,
        z: pose.z,
        order: -1,
        run: () => {
          useScrap(sim, 1);
          const changed = sim.repairAssemblySection(assembly.id, section.id, 0.25, p.id);
          const repaired = changed.sections?.find((item) => item.id === section.id);
          p.said = { text: `Section repaired to ${Math.round((repaired?.condition ?? 0) * 100)}% condition.`, at: sim.state.clock };
        },
      });
    }
  }
  const build = assemblyCandidate(sim, 'weld');
  if (build) all.push(build);
  return choose(all, p);
}

/** Recover fuel from the nearest wreck into an empty or partly filled can. */
function siphonTarget(sim: Sim): Candidate | undefined {
  const p = sim.me;
  const nearbyWrecks = sim.state.world.vehicles
    .filter((vehicle) => vehicle.wreck)
    .map((vehicle) => ({ vehicle, distance: distanceToBox(p.x, p.z, vehicleBox(vehicle)) }))
    .filter((entry) => entry.distance <= REACH)
    .sort((a, b) => a.distance - b.distance || a.vehicle.id.localeCompare(b.vehicle.id));
  const wreck = nearbyWrecks.find((entry) => entry.vehicle.fuel > 0) ?? nearbyWrecks[0];
  if (!wreck) return undefined;
  const can = (p.hands?.def === 'fuelCan' && (p.hands.fuel ?? 1) < 1)
    ? p.hands
    : p.bag.find((item) => item.def === 'fuelCan' && (item.fuel ?? 1) < 1);
  const blocked = !sim.carrying('siphonHose')
    ? 'needs a siphon hose'
    : !can ? 'needs an empty or partly filled fuel can'
      : wreck.vehicle.fuel <= 0 ? 'this wreck has no recoverable fuel' : undefined;
  const dx = wreck.vehicle.x - p.x;
  const dz = wreck.vehicle.z - p.z;
  const centreDistance = Math.hypot(dx, dz) || 1;
  const x = p.x + (dx / centreDistance) * wreck.distance;
  const z = p.z + (dz / centreDistance) * wreck.distance;
  return {
    key: `siphon:${wreck.vehicle.id}`,
    text: `Siphon fuel from ${wreck.vehicle.name} (${wreck.vehicle.fuel.toFixed(1)} can left)`,
    seconds: 4,
    blocked,
    x,
    z,
    order: -1,
    run: () => {
      const transfer = sim.siphonFuelFromWreck(wreck.vehicle.id, 0.25, p.id);
      const remaining = can?.fuel ?? transfer.transferred;
      p.said = {
        text: `Recovered ${transfer.transferred.toFixed(2)} can of fuel. Container now holds ${remaining.toFixed(2)}.`,
        at: sim.state.clock,
      };
    },
  };
}

// ── Grab ────────────────────────────────────────────────────

function grabTarget(sim: Sim): ToolTarget | undefined {
  const p = sim.me;
  if (p.holdingAssembly) {
    const assembly = sim.state.world.assemblies.find((item) => item.id === p.holdingAssembly && item.owner === p.id);
    if (!assembly) {
      p.holdingAssembly = undefined;
      return undefined;
    }
    return {
      key: `putdown-assembly:${assembly.id}`,
      seconds: 0,
      text: 'Put down the construction',
      run: () => {
        assembly.x = p.x + Math.sin(p.rot) * 1.15;
        assembly.z = p.z + Math.cos(p.rot) * 1.15;
        assembly.y = sim.groundY(assembly.x, assembly.z);
        assembly.rot = p.rot;
        p.holdingAssembly = undefined;
        p.said = { text: 'Construction put down.', at: sim.state.clock };
      },
    };
  }
  const held = p.hands;
  if (held) {
    return {
      key: 'putdown', seconds: 0, text: `Put down the ${thingName(held.def)}`,
      run: () => {
        p.hands = undefined;
        sim.dropNear(held, { x: p.x + Math.sin(p.rot) * 0.8, z: p.z + Math.cos(p.rot) * 0.8 }, 0, 0.6);
      },
    };
  }
  const assembly = sim.state.world.assemblies
    .filter((item) => item.owner === p.id)
    .map((item) => ({ item, d: Math.hypot(item.x - p.x, item.z - p.z) }))
    .filter(({ d }) => d < GRAB_REACH)
    .sort((a, b) => a.d - b.d)[0]?.item;
  if (assembly) {
    return {
      key: `grab-assembly:${assembly.id}`,
      seconds: 0,
      text: `Pick up the ${assembly.components.length}-part construction`,
      run: () => {
        p.holdingAssembly = assembly.id;
        p.said = { text: 'You are carrying the construction as one object.', at: sim.state.clock };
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

