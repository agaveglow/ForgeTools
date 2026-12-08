// The simulation: all game rules live here. No rendering, no DOM.
// Actions go in, state comes out. The same code will run on a co-op host
// or a dedicated server later.

import { buildStaticColliders, distanceToBox, resolveCircle, vehicleBox, type Box } from './collision';
import { addPieceToAssembly, assemblyFromPieces, componentWorldPosition, connectedGroups, connectComponents, disconnectComponents, nextAssemblySequence, organiseGeneratorSections, recogniseAssembly, removeComponentFromAssembly, nearestAssemblyComponent, repairAssemblyComponent, repairBuildSection, sectionAssemblyPosition, replaceComponentInAssembly } from './building';
import { canDrive, canRoll, canStart, frameDef, rigProblems, rigStats, feelLoose, wheelDef, wheelLooseness } from './rig';
import { carryDef, type ItemId } from './data/items';
import { MODULES, PARTS } from './data/modules';
import { HEAVY_IN_HANDS, TORQUE } from './data/tools';
import { findToolTarget, type ToolTarget } from './tools';
import { AREA_NAMES, CHECKS, missingTool, runCheck, type CheckId, type InspectArea } from './inspect';
import { Physics, bodyYaw, initPhysics } from './physics';
import { FIRST_PLAYER } from './types';
import { loadedPacks } from './content';
import { SAVE_VERSION, copy, validateSavedAssemblies, validateSavedInventories, type ProfileSave, type WorldSave } from './save';
import type { Action, BuildAssembly, BuildConnection, CarriedItem, GameState, Hint, PlayerState, Piece, Place, Vehicle } from './types';
import { PUSHABLE, pieceSize } from './data/sizes';
import { generateWorld } from './world/generate';
import { heightAt } from './world/terrain';
import { refuelFromCan, siphonIntoCan } from './fuel';

export const RULES = {
  walkSpeed: 3.4, // m/s
  runSpeed: 6.2,
  accel: 14, // how fast you reach full speed
  turnRate: 12, // how fast the body turns to face where you walk
  playerRadius: 0.35,
  /** One in-game hour per real minute. */
  gameHoursPerSecond: 1 / 60,
  startHour: 8,
  /** Sim steps are always this long (seconds). */
  dt: 1 / 60,
  /** How close you must be to a vehicle's side to get in (m). */
  reachVehicle: 1.3,
  /** You can't get out above this speed (m/s). */
  exitSpeed: 1.5,
  /** Steering wheel turn speed and return speed (per second). */
  steerRate: 3.2,
  steerReturn: 5,
  /** Fuel cans used per second with your foot down: about one can per 15 minutes. */
  fuelPerSecond: 1 / (15 * 60),
  /** Gravity, for rolling down slopes (m/s²). */
  gravity: 9.8,
  /** Slowing down when you let off the throttle (m/s²). */
  coastDecel: 0.9,

  /** How close you must be to a vehicle to inspect it (m). */
  reachInspect: 2.2,

  /** How much your bag holds, kg (a first guess; the barrow and the van carry more). */
  bagCapacity: 30,

  // Towing (0.1: a tow rope behind the van, slow and twitchy).
  /** Rope length, metres. The two tow eyes must be this close to hook up. */
  ropeLength: 4.5,
  /** How close you must stand to a tow eye to hook up or unhook. */
  towReach: 2.4,
  /** Speed limit while towing, m/s (about 27 mph). */
  towTopSpeed: 12,
  /** Towing doubles fuel use. */
  towFuelFactor: 2,
  /** How quickly the towed car's wheels follow the rope (lower = more wobble). */
  towedSteerRate: 1.8,
  /** Sideways sway on the towed car, grows with speed. */
  towedSway: 0.3,
};

interface DriveInput {
  throttle: number;
  steer: number;
  handbrake: boolean;
}

/** The player on this device in single-player (and the host in co-op). */
export const LOCAL_PLAYER = FIRST_PLAYER;

/** What one player's keys are doing, plus their walking velocity and any held job. */
interface Controls {
  velX: number;
  velZ: number;
  wantX: number;
  wantZ: number;
  wantRun: boolean;
  drive: DriveInput;
  wantInteract: boolean;
  wantTow: boolean;
  /** The use key (E): held now, and held last step. */
  useHeld: boolean;
  usePrev: boolean;
  /** A held job in progress. */
  job?: { key: string; seconds: number };
  /** After a job finishes, let go of E before the next one starts. */
  needRelease: boolean;
}

function newControls(): Controls {
  return {
    velX: 0, velZ: 0, wantX: 0, wantZ: 0, wantRun: false,
    drive: { throttle: 0, steer: 0, handbrake: false },
    wantInteract: false, wantTow: false, useHeld: false, usePrev: false, needRelease: false,
  };
}

export class Sim {
  readonly state: GameState;
  private statics: Box[];
  private physics: Physics;
  /** Each player's controls this step (not saved: they're just what the keys are doing). */
  private controls = new Map<string, Controls>();
  /**
   * The player the sim is working for right now. Rules that say "you" (your bag, your
   * reach, your notebook) read it; the sim points it at each player in turn every step.
   */
  me!: PlayerState;
  private c!: Controls;
  /** Counts dropped pieces, for ids and a little scatter. */
  private dropCount = 0;
  /** Rope span last step, to tell if the towed car is catching up. */
  private lastRopeSpan?: number;
  /** Seconds since the game started; drives the towed car's sway. */
  private time = 0;

  /** Make a new game from a seed. Async because the physics engine has to load. */
  static async create(seed: number): Promise<Sim> {
    await initPhysics();
    return new Sim(seed);
  }

  /** Carry on a saved world: rebuilt from its seed, then everything that changed put back. */
  static async load(save: WorldSave): Promise<Sim> {
    if (save.version !== SAVE_VERSION) throw new Error(`Save version ${save.version} isn't supported`);
    const assemblies = (save.changed as Partial<WorldSave['changed']> | undefined)?.assemblies ?? [];
    if (!validateSavedAssemblies(assemblies)) {
      throw new Error('This save contains invalid or duplicate construction data');
    }
    if (!validateSavedInventories(save.players)) {
      throw new Error('This save contains invalid player inventory data');
    }
    await initPhysics();
    return new Sim(save.seed, copy(save));
  }

  private constructor(seed: number, save?: WorldSave) {
    const world = generateWorld(seed);
    this.state = { world, packs: loadedPacks.map((p) => p.id), players: [], clock: RULES.startHour };
    if (save) {
      Object.assign(world, save.changed);
      // Early snapshots may predate player constructions or their nested inspection tree.
      // Keep those worlds loadable and normalise absent hierarchy metadata in memory.
      world.assemblies ??= [];
      for (const assembly of world.assemblies) assembly.sections ??= [];
      // Older snapshots predate the explicit counter. Derive a safe next id from saved
      // assemblies so loading them can never reuse an existing construction id.
      world.nextAssemblyId = nextAssemblySequence(world.assemblies, world.nextAssemblyId);
      this.state.clock = save.clock;
      this.dropCount = save.nextPiece;
      const missing = save.packs.filter((id) => !this.state.packs.includes(id));
      if (missing.length) console.warn(`This world was made with packs that aren't loaded: ${missing.join(', ')}`);
    }
    this.statics = buildStaticColliders(world);
    this.physics = new Physics(world, this.statics, RULES.dt);
    if (save?.players.length) {
      for (const wp of save.players) {
        this.state.players.push({ ...wp, speed: 0 });
        this.controls.set(wp.id, newControls());
      }
      this.as(save.players[0].id);
    } else {
      this.addPlayer(LOCAL_PLAYER);
    }
    if (save?.tow) this.hookUp(this.vehicle(save.tow.towing)!, this.vehicle(save.tow.towed)!);
  }

  /** The world half of a save (see save.ts). */
  saveWorld(): WorldSave {
    const { world, clock, tow, packs } = this.state;
    return copy({
      version: SAVE_VERSION,
      seed: world.seed,
      packs,
      clock,
      changed: { vehicles: world.vehicles, pieces: world.pieces, heaps: world.heaps, stations: world.stations, plots: world.plots, assemblies: world.assemblies, nextAssemblyId: world.nextAssemblyId },
      players: this.state.players.map(({ id, x, z, rot, inVehicle, bag, hands, tool, holdingAssembly, notebook }) => ({ id, x, z, rot, inVehicle, bag, hands, tool, holdingAssembly, notebook })),
      tow: tow && { towing: tow.towing, towed: tow.towed, length: tow.length },
      nextPiece: this.dropCount,
    });
  }

  /** The profile half of a save: who this player is, in any world (see save.ts). */
  saveProfile(id = LOCAL_PLAYER): ProfileSave {
    const p = this.player(id);
    return { version: SAVE_VERSION, id: p.id, name: p.name ?? 'You', skills: {}, blueprints: [], favours: [] };
  }

  /**
   * Turn a deliberately arranged cluster of settled loose pieces into one connected assembly.
   * Called only by the tool layer; validation and world mutation stay inside the simulation.
   */
  createAssemblyFromPieces(pieceIds: string[], method: Extract<BuildConnection['method'], 'bolt' | 'weld'>): BuildAssembly {
    const ids = [...new Set(pieceIds)];
    if (ids.length < 2) throw new Error('An assembly needs at least two loose pieces');
    const world = this.state.world;
    const pieces = ids.map((id) => world.pieces.find((piece) => piece.id === id));
    if (pieces.some((piece) => !piece)) throw new Error('One or more loose pieces are no longer available');
    const selected = pieces as Piece[];
    if (selected.some((piece) => piece.vel)) throw new Error('Let the pieces settle before connecting them');
    if (selected.some((piece) => Math.hypot(piece.x - this.me.x, piece.z - this.me.z) > 2.4)) {
      throw new Error('Move closer to the pieces before connecting them');
    }
    const grounded = selected.map((piece) => ({
      ...piece,
      y: piece.y ?? this.groundY(piece.x, piece.z),
    }));
    const id = `assembly-${world.seed}-${world.nextAssemblyId}`;
    world.nextAssemblyId++;
    let assembly = assemblyFromPieces(id, this.me.id, grounded);
    // Build a short, deterministic nearest-neighbour spanning tree. This mirrors the physical
    // arrangement rather than linking pieces in arbitrary array order.
    const connected = new Set([assembly.components[0].id]);
    while (connected.size < assembly.components.length) {
      let best: { a: string; b: string; distance: number } | undefined;
      for (const a of assembly.components) {
        if (!connected.has(a.id)) continue;
        for (const b of assembly.components) {
          if (connected.has(b.id)) continue;
          const distance = Math.hypot(a.x - b.x, a.z - b.z);
          if (!best || distance < best.distance) best = { a: a.id, b: b.id, distance };
        }
      }
      if (!best) throw new Error('Could not connect the selected pieces');
      assembly = connectComponents(assembly, best.a, best.b, method);
      connected.add(best.b);
    }
    const selectedIds = new Set(ids);
    world.pieces = world.pieces.filter((piece) => !selectedIds.has(piece.id));
    assembly.function = recogniseAssembly(assembly, MODULES);
    if (assembly.function === 'generator') assembly = organiseGeneratorSections(assembly, MODULES);
    world.assemblies.push(assembly);
    return assembly;
  }

  /** Attach one settled loose piece to a construction the current player owns. */
  addPieceToAssemblyFromWorld(assemblyId: string, pieceId: string, method: Extract<BuildConnection['method'], 'bolt' | 'weld'>) {
    const world = this.state.world;
    const assembly = world.assemblies.find((item) => item.id === assemblyId && item.owner === this.me.id);
    if (!assembly) throw new Error('That construction is not yours to alter');
    const piece = world.pieces.find((item) => item.id === pieceId);
    if (!piece || piece.vel) throw new Error('That loose part is no longer available');
    if (Math.hypot(piece.x - this.me.x, piece.z - this.me.z) > 2.4) throw new Error('Move closer to the loose part');
    let number = 1;
    while (assembly.components.some((component) => component.id === `${assembly.id}-part-${number}`)) number++;
    const groundedPiece = { ...piece, y: piece.y ?? this.groundY(piece.x, piece.z) };
    const target = nearestAssemblyComponent(assembly, groundedPiece);
    if (!target) throw new Error('That construction has no fitted components to connect to');
    let changed = addPieceToAssembly(
      assembly,
      groundedPiece,
      `${assembly.id}-part-${number}`,
      target.id,
      method,
    );
    changed.function = recogniseAssembly(changed, MODULES);
    if (changed.function === 'generator') changed = organiseGeneratorSections(changed, MODULES);
    world.pieces = world.pieces.filter((item) => item.id !== pieceId);
    world.assemblies = world.assemblies.map((item) => item.id === assemblyId ? changed : item);
    return changed;
  }

  /**
   * Return a construction component to the loose world without throwing it away from its
   * original position or orientation. This keeps stacked and carefully aligned builds intact.
   */
  restoreAssemblyComponent(assembly: BuildAssembly, component: BuildAssembly['components'][number]) {
    const pose = componentWorldPosition(assembly, component);
    const id = this.dropCount++;
    const ground = this.groundY(pose.x, pose.z);
    const piece: Piece = {
      id: `piece-${id}`,
      thing: component.thing,
      x: pose.x,
      z: pose.z,
      rot: pose.rot,
      ...(pose.y > ground + 0.02 ? { y: pose.y } : {}),
      ...(pose.tilt ? { tilt: pose.tilt } : {}),
    };
    this.state.world.pieces.push(piece);
  }

  /** Consume one scrap bundle from the player's hands, bag or nearby ground. */
  private consumeScrapForWork() {
    if (this.me.hands?.def === 'scrapBundle') {
      this.me.hands = undefined;
      return;
    }
    const bagIndex = this.me.bag.findIndex((item) => item.def === 'scrapBundle');
    if (bagIndex >= 0) {
      this.me.bag.splice(bagIndex, 1);
      return;
    }
    const nearest = this.state.world.pieces
      .filter((piece) => piece.thing.def === 'scrapBundle' && Math.hypot(piece.x - this.me.x, piece.z - this.me.z) <= RULES.reachInspect)
      .sort((a, b) => Math.hypot(a.x - this.me.x, a.z - this.me.z) - Math.hypot(b.x - this.me.x, b.z - this.me.z))[0];
    if (!nearest) throw new Error('You need a scrap bundle in your hands, bag or nearby on the ground');
    this.state.world.pieces = this.state.world.pieces.filter((piece) => piece.id !== nearest.id);
  }

  /** Undo a bolt or cut a weld, splitting the construction if it falls into separate groups. */
  disconnectAssemblyConnection(
    assemblyId: string,
    connectionId: string,
    playerId = LOCAL_PLAYER,
    method: 'bolt' | 'weld' = 'bolt',
  ) {
    this.as(playerId);
    const world = this.state.world;
    const assembly = world.assemblies.find((item) => item.id === assemblyId && item.owner === this.me.id);
    if (!assembly) throw new Error('That construction is not yours to alter');
    const connection = assembly.connections.find((item) => item.id === connectionId);
    if (!connection) throw new Error('That connection no longer exists');
    const a = assembly.components.find((part) => part.id === connection.a);
    const b = assembly.components.find((part) => part.id === connection.b);
    if (!a || !b) throw new Error('That connection no longer has two fitted components');
    const poseA = componentWorldPosition(assembly, a);
    const poseB = componentWorldPosition(assembly, b);
    const reach = Math.min(
      Math.hypot(poseA.x - this.me.x, poseA.z - this.me.z),
      Math.hypot(poseB.x - this.me.x, poseB.z - this.me.z),
    );
    if (reach > RULES.reachInspect + 0.3) throw new Error('Move closer to the connection before undoing it');
    if (connection.method !== method) {
      throw new Error(method === 'weld' ? 'That connection is not a weld' : 'A welded joint must be cut or the whole construction dismantled');
    }
    if (method === 'weld') {
      if (this.me.tool !== 'weld' || !this.carrying('buzzWelder')) throw new Error('Select and carry a buzz-box welder to cut this joint');
      this.consumeScrapForWork();
    }
    const changed = disconnectComponents(assembly, connectionId);
    const groups = connectedGroups(changed);
    if (groups.length === 1) {
      changed.function = recogniseAssembly(changed, MODULES);
      world.assemblies = world.assemblies.map((item) => item.id === assemblyId ? changed : item);
      return;
    }
    const split: BuildAssembly[] = [];
    groups.forEach((components, index) => {
      if (components.length === 1) {
        this.restoreAssemblyComponent(changed, components[0]);
        return;
      }
      const componentIds = new Set(components.map((part) => part.id));
      const connections = changed.connections.filter((joint) => componentIds.has(joint.a) && componentIds.has(joint.b));
      const id = index === 0 ? assembly.id : `assembly-${world.seed}-${world.nextAssemblyId++}`;
      const partAssembly: BuildAssembly = {
        ...changed,
        id,
        components,
        connections,
        function: 'unclassified',
        rev: changed.rev + 1,
      };
      partAssembly.function = recogniseAssembly(partAssembly, MODULES);
      split.push(partAssembly);
    });
    world.assemblies = world.assemblies.filter((item) => item.id !== assemblyId).concat(split);
  }

  /**
   * Remove one fitted component and return it to the world as a loose part.
   * Refuse a removal that would leave multiple disconnected groups: the player must
   * undo the relevant bolts first so every resulting object has an explicit identity.
   */
  removeAssemblyComponent(assemblyId: string, componentId: string, playerId = LOCAL_PLAYER) {
    this.as(playerId);
    const world = this.state.world;
    const assembly = world.assemblies.find((item) => item.id === assemblyId && item.owner === this.me.id);
    if (!assembly) throw new Error('That construction is not yours to alter');
    const component = assembly.components.find((item) => item.id === componentId);
    if (!component) throw new Error('That component is no longer fitted');
    const pose = componentWorldPosition(assembly, component);
    if (Math.hypot(pose.x - this.me.x, pose.z - this.me.z) > RULES.reachInspect + 0.3) {
      throw new Error('Move closer to the component before removing it');
    }
    const changed = removeComponentFromAssembly(assembly, componentId);
    if (changed.components.length > 1 && connectedGroups(changed).length > 1) {
      throw new Error('Undo the surrounding bolt connections first so the remaining parts stay together');
    }
    this.restoreAssemblyComponent(assembly, component);
    if (changed.components.length < 2) {
      for (const remaining of changed.components) this.restoreAssemblyComponent(changed, remaining);
      world.assemblies = world.assemblies.filter((item) => item.id !== assemblyId);
      return undefined;
    }
    changed.function = recogniseAssembly(changed, MODULES);
    let next = changed;
    if (next.function === 'generator') next = organiseGeneratorSections(next, MODULES);
    world.assemblies = world.assemblies.map((item) => item.id === assemblyId ? next : item);
    return next;
  }

  /** Repair one owned construction component with a validated amount of work. */
  repairAssemblyComponent(assemblyId: string, componentId: string, amount = 0.25, playerId = LOCAL_PLAYER) {
    this.as(playerId);
    const assembly = this.state.world.assemblies.find((item) => item.id === assemblyId && item.owner === this.me.id);
    if (!assembly) throw new Error('That construction is not yours to repair');
    const component = assembly.components.find((item) => item.id === componentId);
    if (!component) throw new Error('That component is no longer fitted');
    const pose = componentWorldPosition(assembly, component);
    if (Math.hypot(pose.x - this.me.x, pose.z - this.me.z) > RULES.reachInspect + 0.3) {
      throw new Error('Move closer to the component before repairing it');
    }
    const changed = repairAssemblyComponent(assembly, componentId, amount);
    this.state.world.assemblies = this.state.world.assemblies.map((item) => item.id === assemblyId ? changed : item);
    return changed;
  }

  /** Repair the structural condition of one owned construction section. */
  repairAssemblySection(assemblyId: string, sectionId: string, amount = 0.25, playerId = LOCAL_PLAYER) {
    this.as(playerId);
    const assembly = this.state.world.assemblies.find((item) => item.id === assemblyId && item.owner === this.me.id);
    if (!assembly) throw new Error('That construction is not yours to repair');
    const section = (assembly.sections ?? []).find((item) => item.id === sectionId);
    if (!section) throw new Error('That section is no longer part of the construction');
    const pose = sectionAssemblyPosition(assembly, sectionId);
    if (Math.hypot(pose.x - this.me.x, pose.z - this.me.z) > RULES.reachInspect + 0.3) {
      throw new Error('Move closer to the section before repairing it');
    }
    const changed = repairBuildSection(assembly, sectionId, amount);
    this.state.world.assemblies = this.state.world.assemblies.map((item) => item.id === assemblyId ? changed : item);
    return changed;
  }

  /** Whether two salvage items can occupy the same mechanical/material slot. */
  private replacementCompatible(currentId: string, replacementId: string): boolean {
    const current = carryDef(currentId);
    const replacement = carryDef(replacementId);
    if (current.kind !== replacement.kind) return false;
    if (current.kind === 'module') return MODULES[currentId]?.slot === MODULES[replacementId]?.slot;
    if (current.kind === 'part') return PARTS[currentId]?.slot === PARTS[replacementId]?.slot;
    return current.kind === 'material';
  }

  /** Find the nearest loose item that can replace a selected fitted component. */
  findAssemblyReplacement(assemblyId: string, componentId: string, playerId = LOCAL_PLAYER): Piece | undefined {
    this.as(playerId);
    const assembly = this.state.world.assemblies.find((item) => item.id === assemblyId && item.owner === this.me.id);
    const component = assembly?.components.find((item) => item.id === componentId);
    if (!assembly || !component) return undefined;
    const pose = componentWorldPosition(assembly, component);
    const joints = assembly.connections.filter((joint) => joint.a === componentId || joint.b === componentId);
    if (this.me.tool !== 'bolt' || !this.carrying('socketSet') || joints.some((joint) => joint.method !== 'bolt')) return undefined;
    if (Math.hypot(pose.x - this.me.x, pose.z - this.me.z) > RULES.reachInspect + 0.3) return undefined;
    return this.state.world.pieces
      .filter((piece) => !piece.vel
        && piece.thing.def !== component.thing.def
        && this.replacementCompatible(component.thing.def, piece.thing.def)
        && Math.hypot(piece.x - this.me.x, piece.z - this.me.z) <= RULES.reachInspect
        && Math.hypot(piece.x - pose.x, piece.z - pose.z) <= RULES.reachInspect)
      .sort((a, b) => Math.hypot(a.x - pose.x, a.z - pose.z) - Math.hypot(b.x - pose.x, b.z - pose.z)
        || a.id.localeCompare(b.id))[0];
  }

  /** Replace a fitted item in place, keeping its component identity and all existing connections. */
  replaceAssemblyComponent(assemblyId: string, componentId: string, pieceId: string, playerId = LOCAL_PLAYER) {
    this.as(playerId);
    const world = this.state.world;
    const assembly = world.assemblies.find((item) => item.id === assemblyId && item.owner === this.me.id);
    if (!assembly) throw new Error('That construction is not yours to alter');
    const component = assembly.components.find((item) => item.id === componentId);
    if (!component) throw new Error('That component is no longer fitted');
    const piece = world.pieces.find((item) => item.id === pieceId);
    if (!piece || piece.vel) throw new Error('That replacement part is no longer available');
    const pose = componentWorldPosition(assembly, component);
    if (Math.hypot(pose.x - this.me.x, pose.z - this.me.z) > RULES.reachInspect + 0.3
      || Math.hypot(piece.x - this.me.x, piece.z - this.me.z) > RULES.reachInspect
      || Math.hypot(piece.x - pose.x, piece.z - pose.z) > RULES.reachInspect) {
      throw new Error('Move closer to the component and replacement part');
    }
    if (!this.replacementCompatible(component.thing.def, piece.thing.def)) {
      throw new Error('That part is not compatible with this component slot');
    }
    const joints = assembly.connections.filter((joint) => joint.a === componentId || joint.b === componentId);
    if (this.me.tool !== 'bolt' || !this.carrying('socketSet')) throw new Error('Select and carry a socket set to replace a fitted component');
    if (joints.some((joint) => joint.method !== 'bolt')) {
      throw new Error('Disconnect welded or service connections before replacing this component');
    }
    const returned: Piece = {
      id: `piece-${this.dropCount++}`,
      thing: component.thing,
      x: piece.x,
      z: piece.z,
      rot: piece.rot,
      ...(piece.y !== undefined ? { y: piece.y } : {}),
      ...(piece.tilt ? { tilt: piece.tilt } : {}),
    };
    let changed = replaceComponentInAssembly(assembly, componentId, piece.thing);
    changed.function = recogniseAssembly(changed, MODULES);
    if (changed.function === 'generator') changed = organiseGeneratorSections(changed, MODULES);
    world.pieces = world.pieces.filter((item) => item.id !== pieceId);
    world.pieces.push(returned);
    world.assemblies = world.assemblies.map((item) => item.id === assemblyId ? changed : item);
    return changed;
  }

  /** Someone joins this world: they start at the spawn point with the starting kit. */
  addPlayer(id: string): PlayerState {
    const old = this.state.players.find((p) => p.id === id);
    if (old) return old;
    const w = this.state.world;
    const p: PlayerState = { id, x: w.spawn.x, z: w.spawn.z, rot: w.spawn.rot, speed: 0, bag: startingKit(), notebook: [] };
    this.state.players.push(p);
    this.controls.set(id, newControls());
    if (!this.me) this.as(id);
    return p;
  }

  /** A player by id (the one on this device if no id is given). */
  player(id = LOCAL_PLAYER): PlayerState {
    const p = this.state.players.find((pl) => pl.id === id);
    if (!p) throw new Error(`No player ${id}`);
    return p;
  }

  /** Point "you" at this player (see `me`). */
  private as(id: string) {
    this.me = this.player(id);
    this.c = this.controls.get(id)!;
  }

  /** An action from a player. Every action is keyed by who sent it. */
  send(action: Action, playerId = LOCAL_PLAYER) {
    this.as(playerId);
    switch (action.type) {
      case 'move': {
        const len = Math.hypot(action.dirX, action.dirZ);
        const k = len > 1 ? 1 / len : 1;
        this.c.wantX = action.dirX * k;
        this.c.wantZ = action.dirZ * k;
        this.c.wantRun = action.run;
        break;
      }
      case 'drive':
        this.c.drive = {
          throttle: clamp(action.throttle, -1, 1),
          steer: clamp(action.steer, -1, 1),
          handbrake: action.handbrake,
        };
        break;
      case 'interact':
        this.c.wantInteract = true;
        break;
      case 'tow':
        this.c.wantTow = true;
        break;
      case 'inspect':
        this.inspect(action.vehicle, action.area, action.check);
        break;
      case 'use':
        this.c.useHeld = action.held;
        break;
      case 'tool':
        this.me.tool = action.tool;
        this.c.job = undefined;
        this.me.work = undefined;
        break;
    }
  }

  /** Advance the world by one fixed step (RULES.dt seconds). */
  step() {
    const dt = RULES.dt;
    const s = this.state;

    s.clock += dt * RULES.gameHoursPerSecond;

    this.time += dt;

    // Each player's E, tool and tow key, in turn.
    for (const p of s.players) {
      this.as(p.id);
      if (this.c.wantInteract) {
        this.c.wantInteract = false;
        this.interact();
      }
      this.useStep(dt);
      if (this.c.wantTow) {
        this.c.wantTow = false;
        this.toggleTow();
      }
    }
    this.piecesStep(dt);

    // Vehicles: controls in, physics step, positions out.
    for (const v of s.world.vehicles) {
      if (v.wreck) continue;
      if (s.tow?.towed === v.id) this.controlTowed(v, dt);
      else {
        const driver = s.players.find((p) => p.inVehicle === v.id);
        this.controlVehicle(v, driver && this.controls.get(driver.id)!.drive, dt);
        if (driver && Math.abs(v.speed ?? 0) > 4) feelLoose(v);
      }
    }
    this.physics.step();
    if (s.tow) {
      const a = this.towEye(this.vehicle(s.tow.towing)!, 'rear');
      const b = this.towEye(this.vehicle(s.tow.towed)!, 'front');
      const stretch = Math.hypot(a.x - b.x, a.z - b.z) - (s.tow.length - 0.6);
      s.tow.tension = clamp(stretch / 0.6, 0, 1);
    }
    for (const v of s.world.vehicles) {
      const body = this.physics.bodies.get(v.id);
      if (!body || v.wreck) continue;
      const t = body.translation();
      v.x = t.x;
      v.z = t.z;
      v.rot = bodyYaw(body);
    }

    for (const p of s.players) {
      this.as(p.id);
      if (p.inVehicle) {
        const v = this.vehicle(p.inVehicle)!;
        p.x = v.x;
        p.z = v.z;
        p.rot = v.rot;
        p.speed = Math.abs(v.speed ?? 0);
      } else {
        this.walk(dt);
      }
    }
    this.as(LOCAL_PLAYER);
  }

  // ── Walking ───────────────────────────────────────────────
  private walk(dt: number) {
    const s = this.state;
    const p = this.me;

    // Ease velocity towards the wanted velocity. Something heavy in your hands slows you to a walk.
    const heavy = !!p.hands && carryDef(p.hands.def).weight > HEAVY_IN_HANDS;
    const top = heavy ? RULES.walkSpeed * 0.8 : this.c.wantRun ? RULES.runSpeed : RULES.walkSpeed;
    const a = Math.min(1, RULES.accel * dt);
    this.c.velX += (this.c.wantX * top - this.c.velX) * a;
    this.c.velZ += (this.c.wantZ * top - this.c.velZ) * a;

    let nx = p.x + this.c.velX * dt;
    let nz = p.z + this.c.velZ * dt;
    const fixed = resolveCircle(nx, nz, RULES.playerRadius, this.obstacles());
    nx = fixed.x;
    nz = fixed.z;

    const b = s.world.bounds;
    nx = clamp(nx, b.minX, b.maxX);
    nz = clamp(nz, b.minZ, b.maxZ);

    p.speed = Math.hypot(nx - p.x, nz - p.z) / dt;
    p.x = nx;
    p.z = nz;

    // Turn the body to face the way you're walking.
    if (Math.hypot(this.c.wantX, this.c.wantZ) > 0.1) {
      const target = Math.atan2(this.c.wantX, this.c.wantZ);
      const diff = Math.atan2(Math.sin(target - p.rot), Math.cos(target - p.rot));
      p.rot += diff * Math.min(1, RULES.turnRate * dt);
    }

    // A construction is carried as one rigid group in front of its owner.
    if (p.holdingAssembly) {
      const assembly = s.world.assemblies.find((item) => item.id === p.holdingAssembly && item.owner === p.id);
      if (!assembly) p.holdingAssembly = undefined;
      else {
        assembly.x = p.x + Math.sin(p.rot) * 1.15;
        assembly.z = p.z + Math.cos(p.rot) * 1.15;
        assembly.y = this.groundY(assembly.x, assembly.z);
        assembly.rot = p.rot;
      }
    }
  }

  /** Everything you can bump into on foot, including vehicles where they are now. */
  private obstacles(): Box[] {
    return this.statics.concat(this.state.world.vehicles.map(vehicleBox));
  }

  // ── Driving ───────────────────────────────────────────────
  /**
   * Arcade handling, keyboard-friendly: throttle pushes along the vehicle's nose,
   * the tyres kill most sideways slide, and steering turns like a bicycle model
   * (tighter at low speed, gentler at high speed). Parked vehicles sit on the handbrake.
   */
  private controlVehicle(v: Vehicle, input: DriveInput | undefined, dt: number) {
    const body = this.physics.bodies.get(v.id);
    if (!body) return;
    const m = rigStats(v);

    const rot = bodyYaw(body);
    const fx = Math.sin(rot);
    const fz = Math.cos(rot);
    const rx = -fz; // right-hand side of the vehicle
    const rz = fx;
    const lv = body.linvel();
    let vF = lv.x * fx + lv.z * fz; // forward speed
    let vR = lv.x * rx + lv.z * rz; // sideways slide

    // Hills: gravity pulls you back going up and on going down.
    const slopeAcc = this.slopeAccel(v, rot);
    const throttleIn = input ? input.throttle : 0;
    const handbrake = input ? input.handbrake : true;
    // A dead rig won't fire, and one with a missing wheel or seized brakes won't budge.
    const hasFuel = canDrive(v);
    // Pulling another vehicle: heavier, slower, thirstier, and the rope tugs the back about.
    const load = this.towLoad(v);
    const accel = m.accel * load.accel;
    const brake = m.brake * load.brake;
    const top = load.towing ? Math.min(m.topSpeed, RULES.towTopSpeed) : m.topSpeed;

    // Steering wheel eases towards the input, and back to centre when you let go.
    const steerIn = input ? input.steer : 0;
    const cur = v.steer ?? 0;
    const rate = Math.abs(steerIn) > Math.abs(cur) || Math.sign(steerIn) !== Math.sign(cur) ? RULES.steerRate : RULES.steerReturn;
    v.steer = cur + clamp(steerIn - cur, -rate * dt, rate * dt);

    if (!input || !canRoll(v)) {
      // Parked: handbrake on, let bumps shove it a little.
      vF *= 0.85;
      vR *= 0.85;
    } else {
      let a = 0;
      let braking = false;
      if (handbrake) {
        a = -Math.sign(vF) * brake * 1.1;
        braking = true;
      } else if (throttleIn > 0.01) {
        if (vF < -0.3) {
          a = brake * throttleIn; // pressing forward while rolling back = brake
          braking = true;
        } else if (hasFuel) {
          a = accel * throttleIn * Math.max(0, 1 - vF / top);
        }
      } else if (throttleIn < -0.01) {
        if (vF > 0.3) {
          a = brake * throttleIn; // brake
          braking = true;
        } else if (hasFuel) {
          a = accel * 0.6 * throttleIn * Math.max(0, 1 + vF / m.reverseSpeed); // reverse
        }
      } else {
        a = -Math.sign(vF) * RULES.coastDecel;
        braking = true;
      }
      a += slopeAcc;
      const nextF = vF + a * dt;
      // Brakes stop you; they never push you backwards.
      vF = braking && Math.sign(nextF) !== Math.sign(vF) ? 0 : nextF;

      // Tyre grip: kill most of the sideways slide each step (less on the handbrake).
      vR *= 1 - (handbrake ? m.grip * 0.35 : m.grip);

      // Fuel: about one can per 15 minutes with your foot down.
      if (hasFuel && Math.abs(throttleIn) > 0.01 && !handbrake) {
        v.fuel = Math.max(0, (v.fuel ?? 0) - RULES.fuelPerSecond * m.thirst * load.fuel * Math.abs(throttleIn) * dt);
      }
    }

    // Bicycle-model turning. Less lock at speed so it stays steady on the A-road.
    // A loose wheel shakes the steering, more the faster you go: the test drive finds missed nuts.
    const shake = wheelLooseness(v) * 0.018 * Math.sin(this.time * (4 + Math.abs(vF) * 0.8)) * Math.min(1, Math.abs(vF) / 4);
    const lock = (v.steer + shake) * m.maxSteer / (1 + Math.abs(vF) / 9);
    const yawRate = (-vF * Math.tan(lock)) / m.wheelbase;
    const av = body.angvel().y;
    body.setAngvel({ x: 0, y: av + (yawRate - av) * load.steerHold, z: 0 }, true);
    body.setLinvel({ x: fx * vF + rx * vR, y: 0, z: fz * vF + rz * vR }, true);
    v.speed = vF;
  }

  /** Transfer a measured amount of fuel from a nearby wreck into a reusable can. */
  siphonFuelFromWreck(wreckId: string, requested = 0.25, playerId = LOCAL_PLAYER) {
    this.as(playerId);
    if (this.me.tool !== 'siphon' || !this.carrying('siphonHose')) {
      throw new Error('Select and carry the siphon hose to recover fuel');
    }
    const wreck = this.vehicle(wreckId);
    if (!wreck?.wreck) throw new Error('That vehicle is not a salvageable wreck');
    if (distanceToBox(this.me.x, this.me.z, vehicleBox(wreck)) > RULES.reachInspect) {
      throw new Error('Move closer to the wreck before siphoning fuel');
    }
    const fuelCan = this.me.hands?.def === 'fuelCan' && (this.me.hands.fuel ?? 1) < 1
      ? this.me.hands
      : this.me.bag.find((item) => item.def === 'fuelCan' && (item.fuel ?? 1) < 1);
    if (!fuelCan) throw new Error('You need an empty or partly filled fuel can');
    const transfer = siphonIntoCan(fuelCan.fuel ?? 1, 1, wreck.fuel, requested);
    if (transfer.transferred <= 0) throw new Error('There is no fuel left to recover here, or your can is full');
    fuelCan.fuel = transfer.canFuel;
    wreck.fuel = transfer.sourceFuel;
    wreck.rev++;
    return transfer;
  }

  /** Ground height at a point. */
  groundY(x: number, z: number): number {
    return heightAt(this.state.world.terrain, x, z);
  }

  /** Pull of gravity along a vehicle's length on a slope (m/s², + is forwards). */
  private slopeAccel(v: Vehicle, rot: number): number {
    const half = rigStats(v).length / 2;
    const fx = Math.sin(rot) * half;
    const fz = Math.cos(rot) * half;
    const rise = this.groundY(v.x + fx, v.z + fz) - this.groundY(v.x - fx, v.z - fz);
    return -RULES.gravity * (rise / Math.hypot(half * 2, rise));
  }

  // ── Interacting ───────────────────────────────────────────
  private interact() {
    const p = this.me;
    if (p.inVehicle) {
      const v = this.vehicle(p.inVehicle)!;
      if (Math.abs(v.speed ?? 0) > RULES.exitSpeed) return;
      const spot = this.exitSpot(v);
      if (!spot) return;
      p.inVehicle = undefined;
      p.x = spot.x;
      p.z = spot.z;
      this.c.velX = 0;
      this.c.velZ = 0;
      this.c.drive = { throttle: 0, steer: 0, handbrake: false };
      return;
    }
    const v = this.nearestDrivable();
    if (v) {
      const fuelCapacity = rigStats(v).fuelCapacity;
      const fuelIndex = p.bag.findIndex((item) => item.def === 'fuelCan' && (item.fuel ?? 1) > 0);
      const fuelCan = p.hands?.def === 'fuelCan' && (p.hands.fuel ?? 1) > 0
        ? p.hands
        : p.bag[fuelIndex]?.def === 'fuelCan' ? p.bag[fuelIndex] : undefined;
      if (fuelCan && v.fuel < fuelCapacity) {
        const transfer = refuelFromCan(v.fuel, fuelCapacity, fuelCan.fuel ?? 1);
        // Keep the can itself, even when empty: it can be refilled from a wreck later.
        fuelCan.fuel = transfer.remaining;
        v.fuel = transfer.fuel;
        v.rev++;
        p.said = { text: `Added ${transfer.added.toFixed(1)} can of fuel to ${called(v)}.${transfer.remaining > 1e-9 ? ` ${transfer.remaining.toFixed(1)} remains in the can.` : ''}`, at: this.state.clock };
        return;
      }
      p.inVehicle = v.id;
      this.c.drive = { throttle: 0, steer: 0, handbrake: false };
    }
  }

  /** Where you step out: the driver's door (right-hand drive), else the other side, else behind. */
  private exitSpot(v: Vehicle) {
    const m = rigStats(v);
    const fx = Math.sin(v.rot);
    const fz = Math.cos(v.rot);
    const rx = -fz;
    const rz = fx;
    const side = m.width / 2 + 0.6;
    const ends = m.length / 2 + 0.6;
    const tries = [
      { x: v.x + rx * side + fx * 0.6, z: v.z + rz * side + fz * 0.6 },
      { x: v.x - rx * side + fx * 0.6, z: v.z - rz * side + fz * 0.6 },
      { x: v.x - fx * ends, z: v.z - fz * ends },
      { x: v.x + fx * ends, z: v.z + fz * ends },
    ];
    const obstacles = this.obstacles();
    for (const t of tries) {
      const r = resolveCircle(t.x, t.z, RULES.playerRadius, obstacles);
      if (Math.hypot(r.x - t.x, r.z - t.z) < 0.05) return t;
    }
    return undefined;
  }

  private nearestDrivable(): Vehicle | undefined {
    const p = this.me;
    let best: Vehicle | undefined;
    let bestD = RULES.reachVehicle;
    for (const v of this.state.world.vehicles) {
      if (v.owner !== this.me.id || v.wreck) continue;
      const d = distanceToBox(p.x, p.z, vehicleBox(v));
      if (d < bestD) {
        best = v;
        bestD = d;
      }
    }
    return best;
  }

  vehicle(id: string): Vehicle | undefined {
    return this.state.world.vehicles.find((v) => v.id === id);
  }

  /** What each key would do right now (for the HUD prompts). */
  hints(): Hint[] {
    const out: Hint[] = [];
    const p = this.me;
    if (p.inVehicle) {
      const v = this.vehicle(p.inVehicle)!;
      if (Math.abs(v.speed ?? 0) > RULES.exitSpeed) out.push({ control: 'interact', text: 'Stop to get out' });
      else out.push({ control: 'interact', text: this.exitSpot(v) ? 'Get out' : 'No room to get out' });
      return out;
    }
    const job = findToolTarget(this);
    if (job) {
      out.push({ control: 'interact', hold: job.seconds > 0, text: job.blocked ? `${job.text}: ${job.blocked}` : job.text });
    }
    const v = this.nearestDrivable();
    if (v && !this.me.tool) {
      const hasFuelCan = (p.hands?.def === 'fuelCan' && (p.hands.fuel ?? 1) > 0)
        || p.bag.some((item) => item.def === 'fuelCan' && (item.fuel ?? 1) > 0);
      const needsFuel = v.fuel < rigStats(v).fuelCapacity;
      out.push({
        control: 'interact',
        text: hasFuelCan && needsFuel ? `Refuel ${called(v)}` : `Get in ${called(v)}`,
      });
    }
    const tow = this.towOption();
    if (tow) out.push({ control: 'tow', text: tow.text });
    const look = this.inspectTarget();
    if (look) out.push({ control: 'inspect', text: `Inspect ${called(look)}` });
    else {
      const construction = this.inspectAssemblyTarget();
      if (construction) out.push({ control: 'inspect', text: 'Inspect construction' });
    }
    return out;
  }

  // ── Inspecting ────────────────────────────────────────────
  /** The vehicle you'd inspect from where you stand: the nearest one in reach, wrecks included. */
  inspectTarget(): Vehicle | undefined {
    const p = this.me;
    if (p.inVehicle) return undefined;
    let best: Vehicle | undefined;
    let bestD = RULES.reachInspect;
    for (const v of this.state.world.vehicles) {
      const d = distanceToBox(p.x, p.z, vehicleBox(v));
      if (d < bestD) {
        best = v;
        bestD = d;
      }
    }
    // Prefer whichever inspectable object is physically closer; otherwise a nearby van
    // would permanently mask a construction sitting beside it in the same workshop.
    let assemblyDistance = Infinity;
    for (const assembly of this.state.world.assemblies) {
      for (const component of assembly.components) {
        const pose = componentWorldPosition(assembly, component);
        assemblyDistance = Math.min(assemblyDistance, Math.hypot(p.x - pose.x, p.z - pose.z));
      }
    }
    return assemblyDistance < bestD ? undefined : best;
  }

  /** The nearest player-built construction within reach, for close inspection. */
  inspectAssemblyTarget(): BuildAssembly | undefined {
    const p = this.me;
    if (p.inVehicle) return undefined;
    let best: BuildAssembly | undefined;
    let bestD = RULES.reachInspect;
    for (const assembly of this.state.world.assemblies) {
      let d = Infinity;
      for (const component of assembly.components) {
        const pose = componentWorldPosition(assembly, component);
        d = Math.min(d, Math.hypot(p.x - pose.x, p.z - pose.z));
      }
      if (d < bestD) {
        best = assembly;
        bestD = d;
      }
    }
    return best;
  }

  /** Is this item in your bag? */
  carrying(id: ItemId): boolean {
    return this.me.bag.some((it) => it.def === id);
  }

  /**
   * Do one check and write what you find in the notebook. Returns the finding, or why
   * you couldn't (too far away, missing a tool).
   */
  inspect(vehicleId: string, area: InspectArea, check: CheckId): { text: string; problem: boolean; done: boolean } {
    const v = this.vehicle(vehicleId);
    const p = this.me;
    if (!v || p.inVehicle || distanceToBox(p.x, p.z, vehicleBox(v)) > RULES.reachInspect + 0.3) {
      return { text: 'Too far away.', problem: false, done: false };
    }
    const tool = missingTool(check, (id) => this.carrying(id));
    if (tool) return { text: `You need a ${tool.toLowerCase()} for that.`, problem: false, done: false };
    const found = runCheck(v, area, check);
    const nb = this.me.notebook;
    const old = nb.findIndex((e) => e.vehicle === v.id && e.area === area && e.check === check);
    const entry = { vehicle: v.id, area, check, ...found, clock: this.state.clock };
    if (old >= 0) nb[old] = entry;
    else nb.push(entry);
    return { ...found, done: true };
  }

  /** A notebook line's heading, e.g. "Front-left wheel: look at the brake". */
  static noteLabel(area: InspectArea, check: CheckId) {
    return `${AREA_NAMES[area]}: ${CHECKS[check].label.toLowerCase()}`;
  }

  // ── Towing ────────────────────────────────────────────────
  /** World position of a vehicle's front or rear tow eye. */
  towEye(v: Vehicle, end: 'front' | 'rear') {
    const half = rigStats(v).length / 2 + 0.05;
    const s = end === 'front' ? half : -half;
    return { x: v.x + Math.sin(v.rot) * s, z: v.z + Math.cos(v.rot) * s };
  }

  /** How towing changes a vehicle's handling. */
  private towLoad(v: Vehicle) {
    const tow = this.state.tow;
    if (!tow || tow.towing !== v.id) return { towing: false, accel: 1, brake: 1, fuel: 1, steerHold: 0.6 };
    // The physics engine already makes the rope drag on the van (a heavy lorry cab
    // pulls back much harder than a Kestrel), so engine and brakes stay as they are.
    return {
      towing: true,
      accel: 1,
      brake: 1,
      fuel: RULES.towFuelFactor,
      // Hold on to more of whatever the rope does to the van's back end: that's the twitch.
      steerHold: 0.3,
    };
  }

  /**
   * The towed car has nobody driving it hard: its front wheels follow the rope (a step behind,
   * so it wanders), it sways a little at speed, and its driver brakes when the rope goes slack
   * so it doesn't roll into the van.
   */
  private controlTowed(v: Vehicle, dt: number) {
    const tow = this.state.tow!;
    const body = this.physics.bodies.get(v.id);
    if (!body) return;
    const m = rigStats(v);
    const rot = bodyYaw(body);
    const fx = Math.sin(rot);
    const fz = Math.cos(rot);
    const rx = -fz;
    const rz = fx;
    const lv = body.linvel();
    let vF = lv.x * fx + lv.z * fz;
    let vR = lv.x * rx + lv.z * rz;

    const front = this.towEye(v, 'front');
    const eye = this.towEye(this.vehicle(tow.towing)!, 'rear');
    const dx = eye.x - front.x;
    const dz = eye.z - front.z;
    const dist = Math.hypot(dx, dz);

    // Steer the front wheels towards the rope, with a wobble that grows with speed.
    const err = Math.atan2(Math.sin(Math.atan2(dx, dz) - rot), Math.cos(Math.atan2(dx, dz) - rot));
    const sway = RULES.towedSway * Math.sin(this.time * 2.3) * Math.min(1, Math.abs(vF) / 8);
    const want = clamp(-err / m.maxSteer + sway, -1, 1);
    const cur = v.steer ?? 0;
    v.steer = cur + clamp(want - cur, -RULES.towedSteerRate * dt, RULES.towedSteerRate * dt);

    // No engine: it rolls, and its driver brakes as soon as the gap starts closing
    // (the van is slowing), harder the closer it gets.
    const closing = this.lastRopeSpan !== undefined && dist < this.lastRopeSpan - 0.002;
    this.lastRopeSpan = dist;
    const room = clamp((dist - 1.2) / (tow.length - 1.2), 0, 1); // 1 = rope tight, 0 = nearly touching
    // Locked wheels (seized brakes, a missing wheel) skid instead of rolling.
    let decel = canRoll(v) ? 0.3 : 7;
    if (vF > 0.2 && (closing || room < 0.8)) decel = m.brake * (0.5 + 0.5 * (1 - room)) + 2;
    const nextF = vF - Math.sign(vF) * decel * dt;
    vF = Math.sign(nextF) !== Math.sign(vF) ? 0 : nextF;
    // Downhill it runs on; uphill the rope has to drag it.
    if (canRoll(v)) vF += this.slopeAccel(v, rot) * dt;
    vR *= 1 - m.grip * 0.75;

    const lock = v.steer * m.maxSteer / (1 + Math.abs(vF) / 9);
    const yawRate = (-vF * Math.tan(lock)) / m.wheelbase;
    const av = body.angvel().y;
    body.setAngvel({ x: 0, y: av + (yawRate - av) * 0.5, z: 0 }, true);
    body.setLinvel({ x: fx * vF + rx * vR, y: 0, z: fz * vF + rz * vR }, true);
    v.speed = vF;
  }

  /** What the tow key would do where you're standing, if anything. */
  private towOption():
    | { kind: 'hook'; text: string; towing: Vehicle; towed: Vehicle }
    | { kind: 'unhook'; text: string }
    | { kind: 'tooFar'; text: string }
    | undefined {
    const p = this.me;
    if (p.inVehicle) return undefined;
    const near = (pt: { x: number; z: number }) => Math.hypot(pt.x - p.x, pt.z - p.z) <= RULES.towReach;
    const tow = this.state.tow;
    if (tow) {
      const a = this.towEye(this.vehicle(tow.towing)!, 'rear');
      const b = this.towEye(this.vehicle(tow.towed)!, 'front');
      return near(a) || near(b) ? { kind: 'unhook', text: 'Unhook the tow rope' } : undefined;
    }
    // Any drivable vehicle's back end, and any other working vehicle's front end, near you.
    let best: { towing: Vehicle; towed: Vehicle; gap: number } | undefined;
    for (const t of this.state.world.vehicles) {
      if (t.owner !== this.me.id || t.wreck) continue;
      const rear = this.towEye(t, 'rear');
      for (const c of this.state.world.vehicles) {
        if (c === t || c.wreck) continue;
        const front = this.towEye(c, 'front');
        if (!near(rear) && !near(front)) continue;
        const gap = Math.hypot(rear.x - front.x, rear.z - front.z);
        if (gap > RULES.ropeLength * 2.5) continue;
        if (!best || gap < best.gap) best = { towing: t, towed: c, gap };
      }
    }
    if (!best) return undefined;
    if (best.gap > RULES.ropeLength) {
      return { kind: 'tooFar', text: `Back the van closer to tow (${best.gap.toFixed(1)} m, rope is ${RULES.ropeLength} m)` };
    }
    return { kind: 'hook', text: `Hook up the tow rope to ${called(best.towed)}`, towing: best.towing, towed: best.towed };
  }

  private toggleTow() {
    const opt = this.towOption();
    if (!opt) return;
    if (opt.kind === 'unhook') {
      this.physics.removeRope();
      this.state.tow = undefined;
      return;
    }
    if (opt.kind !== 'hook') return;
    this.hookUp(opt.towing, opt.towed);
  }

  private hookUp(towing: Vehicle, towed: Vehicle) {
    const lt = rigStats(towing).length / 2 + 0.05;
    const lc = rigStats(towed).length / 2 + 0.05;
    this.physics.addRope(towing.id, { x: 0, z: -lt }, towed.id, { x: 0, z: lc }, RULES.ropeLength);
    this.state.tow = { towing: towing.id, towed: towed.id, length: RULES.ropeLength, tension: 0 };
  }

  /** Will this rig start, and can it move? For the dashboard. */
  rigCheck(id: string) {
    const v = this.vehicle(id);
    return {
      starts: !!v && canStart(v),
      rolls: !!v && canRoll(v),
      problems: v ? rigProblems(v) : [],
      stats: v ? rigStats(v) : undefined,
    };
  }

  /**
   * Testing shortcut only (until the hands-on repair exists): make a rig roadworthy.
   * Fits matching wheels, a charged battery, fresh brakes and exhaust, half a tank.
   */
  debugRepair(id: string) {
    const v = this.vehicle(id);
    if (!v) return;
    const wheel = v.wheels.find((w) => w && wheelDef(w).boltPattern === frameDef(v.frame).boltPattern);
    v.wheels = v.wheels.map((w) =>
      w && wheelDef(w).boltPattern === frameDef(v.frame).boltPattern ? w : { ...(wheel ?? { def: 'brennanSteel15', condition: 0.8 }) },
    ) as Vehicle['wheels'];
    v.parts.battery = { def: 'carBattery', condition: 0.8, charge: 1 };
    v.parts.brakePads = { def: 'brakePadSet', condition: 0.8 };
    v.parts.caliper = { def: 'brakeCaliper', condition: 0.8 };
    v.parts.exhaust = { def: 'exhaustSection', condition: 0.8 };
    v.fuel = Math.max(v.fuel, rigStats(v).fuelCapacity / 2);
    v.rev++;
  }

  // ── Using tools ───────────────────────────────────────────
  /**
   * E works the tool you have out: hold it down for a job that takes time, press it for an
   * instant one. With no tool out (or nothing for the tool to do), E gets in and out of vehicles.
   */
  private useStep(dt: number) {
    const p = this.me;
    const pressed = this.c.useHeld && !this.c.usePrev;
    this.c.usePrev = this.c.useHeld;
    if (!this.c.useHeld) this.c.needRelease = false;
    const target: ToolTarget | undefined = findToolTarget(this);
    if (!target) {
      this.c.job = undefined;
      p.work = undefined;
      // With a tool out, E only ever works the tool (so it never drops you into the van by
      // surprise). Getting out of a vehicle always works.
      if (pressed && (!p.tool || p.inVehicle)) this.interact();
      return;
    }
    // The torque moment: hold while the marker climbs, let go in the green.
    if (target.torque) {
      const job = this.c.job?.key === target.key ? this.c.job : undefined;
      if (!this.c.useHeld || this.c.needRelease || target.blocked) {
        if (job && !this.c.useHeld) target.torque(job.seconds / TORQUE.seconds);
        this.c.job = undefined;
        p.work = undefined;
        return;
      }
      if (!job) this.c.job = { key: target.key, seconds: 0 };
      this.c.job!.seconds += dt;
      const amount = this.c.job!.seconds / TORQUE.seconds;
      const top = TORQUE.strip * 1.1; // the bar runs a little past the stripping point
      p.work = { text: target.text, progress: Math.min(1, amount / top), zone: [TORQUE.green[0] / top, TORQUE.green[1] / top] };
      if (amount >= TORQUE.strip) {
        target.torque(amount);
        this.c.job = undefined;
        p.work = undefined;
        this.c.needRelease = true;
      }
      return;
    }
    if (!this.c.useHeld || this.c.needRelease || target.blocked) {
      this.c.job = undefined;
      p.work = undefined;
      return;
    }
    if (target.seconds <= 0) {
      if (pressed) {
        target.run();
        this.c.needRelease = true;
      }
      return;
    }
    if (this.c.job?.key !== target.key) this.c.job = { key: target.key, seconds: 0 };
    this.c.job.seconds += dt;
    const progress = Math.min(1, this.c.job.seconds / target.seconds);
    // Hold to undo: the fixings come out one after another ("2 of 4 wheel nuts out").
    const fx = target.fixings;
    const text = fx ? `${target.text}: ${Math.min(fx.count, Math.floor(progress * fx.count + 0.001))} of ${fx.count} ${fx.names} ${target.fitting ? 'in' : 'out'}` : target.text;
    p.work = { text, progress };
    if (this.c.job.seconds >= target.seconds) {
      target.run();
      this.c.job = undefined;
      p.work = undefined;
      this.c.needRelease = true;
    }
  }

  /** A point on a rig (in its own space: +Z forward, +X left) in the world. */
  rigPoint(v: Vehicle, local: { x: number; z: number }) {
    const c = Math.cos(v.rot);
    const s = Math.sin(v.rot);
    return { x: v.x + local.x * c + local.z * s, z: v.z - local.x * s + local.z * c };
  }

  /** Leave something on the ground near a spot, a step towards you so it's not under the rig. */
  /**
   * Put something down near `at`: it pops off from waist height (`from` metres up), flies a
   * short way towards you, then falls, bounces and tumbles until it settles (see piecesStep).
   */
  dropNear(thing: CarriedItem, at: { x: number; z: number }, step = 0.9, from = 0.8) {
    const p = this.me;
    const dx = p.x - at.x;
    const dz = p.z - at.z;
    const d = Math.hypot(dx, dz) || 1;
    const k = this.dropCount++;
    const jitter = 0.35 * Math.sin(k * 2.4);
    const tx = at.x + (dx / d) * Math.min(step, d) - (dz / d) * jitter;
    const tz = at.z + (dz / d) * Math.min(step, d) + (dx / d) * jitter;
    // Aim to land about where it always used to, after a short hop.
    const t = 0.5;
    const wobble = (n: number) => Math.sin(k * n) * 4; // the same every time, so every player sees it the same
    this.state.world.pieces.push({
      id: `piece-${k}`,
      thing,
      x: at.x,
      z: at.z,
      rot: k * 1.7,
      y: this.groundY(at.x, at.z) + from,
      vel: [(tx - at.x) / t, 1.6, (tz - at.z) / t],
      spin: [wobble(1.3), wobble(2.9) * 0.5, wobble(3.7)],
      tilt: [0, 0],
    });
  }

  /**
   * Loose pieces: gravity, a bounce or two, then they settle lying flat, on the ground or on
   * top of another piece. Take the piece underneath away and the one on top drops. Walking
   * into light things shoves them along, and they knock into each other.
   */
  private piecesStep(dt: number) {
    const pieces = this.state.world.pieces;
    const size = (pc: Piece) => pieceSize(pc.thing.def);
    const base = (pc: Piece) => pc.y ?? this.groundY(pc.x, pc.z);
    /** What a piece would rest on here: the ground, or the top of a piece below it. */
    const floorUnder = (pc: Piece, below: number) => {
      let floor = this.groundY(pc.x, pc.z);
      for (const o of pieces) {
        if (o === pc) continue;
        const top = base(o) + size(o).h;
        if (top > below + 0.05) continue; // not underneath
        if (Math.hypot(o.x - pc.x, o.z - pc.z) < size(o).r * 0.85) floor = Math.max(floor, top);
      }
      return floor;
    };

    for (const pc of pieces) {
      if (!pc.vel) {
        // Resting on something that's gone? Fall.
        if (pc.y !== undefined && floorUnder(pc, pc.y) < pc.y - 0.02) pc.vel = [0, 0, 0];
        else continue;
      }
      const v = pc.vel;
      const s = pc.spin ?? [0, 0, 0];
      const tilt = pc.tilt ?? [0, 0];
      v[1] -= RULES.gravity * dt;
      pc.x += v[0] * dt;
      pc.y = (pc.y ?? this.groundY(pc.x, pc.z)) + v[1] * dt;
      pc.z += v[2] * dt;
      pc.rot += s[1] * dt;
      tilt[0] += s[0] * dt;
      tilt[1] += s[2] * dt;
      pc.tilt = tilt;
      const floor = floorUnder(pc, pc.y - v[1] * dt);
      if (pc.y > floor) continue;
      pc.y = floor;
      if (v[1] < -1.2) {
        // Bounce: lose most of the speed and spin each time it hits.
        v[1] = -v[1] * 0.3;
        v[0] *= 0.5;
        v[2] *= 0.5;
        pc.spin = [s[0] * 0.45, s[1] * 0.6, s[2] * 0.45];
        continue;
      }
      // Settle lying flat, right way up or upside down (a plank never ends up standing on its end).
      const flat = (a: number) => Math.round(a / Math.PI) * Math.PI;
      pc.tilt = [flat(tilt[0]), flat(tilt[1])];
      delete pc.vel;
      delete pc.spin;
      // On the ground it just follows the ground; on top of something it remembers its height.
      if (pc.y <= this.groundY(pc.x, pc.z) + 0.01) delete pc.y;
    }

    // Shove: walking into light things pushes them along; heavy ones stay put.
    for (const p of this.state.players) {
      if (p.inVehicle) continue;
      for (const pc of pieces) {
        if (pc.vel || pc.y !== undefined) continue;
        if (carryDef(pc.thing.def).weight > PUSHABLE) continue;
        const reach = size(pc).r + 0.3;
        const dx = pc.x - p.x;
        const dz = pc.z - p.z;
        const d = Math.hypot(dx, dz);
        if (d >= reach || d < 1e-4) continue;
        pc.x = p.x + (dx / d) * reach;
        pc.z = p.z + (dz / d) * reach;
      }
    }
    // Things on the ground don't sit inside each other: overlapping ones ease apart
    // (so a shoved piece knocks the next one along).
    for (let i = 0; i < pieces.length; i++) {
      const a = pieces[i];
      if (a.vel || a.y !== undefined) continue;
      for (let j = i + 1; j < pieces.length; j++) {
        const b = pieces[j];
        if (b.vel || b.y !== undefined) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz) || 1e-3;
        const overlap = (size(a).r + size(b).r) * 0.8 - d;
        if (overlap <= 0) continue;
        // The lighter one gives way more.
        const wa = carryDef(a.thing.def).weight;
        const wb = carryDef(b.thing.def).weight;
        const ka = Math.min(0.5, (wb / (wa + wb)) * dt * 6);
        const kb = Math.min(0.5, (wa / (wa + wb)) * dt * 6);
        a.x -= (dx / d) * overlap * ka;
        a.z -= (dz / d) * overlap * ka;
        b.x += (dx / d) * overlap * kb;
        b.z += (dz / d) * overlap * kb;
      }
    }
  }

  bagCapacity(): number {
    return RULES.bagCapacity;
  }

  /** Total weight in your bag, kg. */
  bagWeight(): number {
    return this.me.bag.reduce((sum, it) => sum + carryDef(it.def).weight, 0);
  }

  /** The most specific named place the player is standing in, if any. */
  placeAtPlayer(): Place | undefined {
    const { x, z } = this.me;
    return placeAt(this.state.world.places, x, z);
  }
}

/** What you arrive with: a bag, 1 fuel can, 1 food crate and basic hand tools. */
function startingKit(): CarriedItem[] {
  return [
    { def: 'fuelCan', condition: 1, fuel: 1 },
    { def: 'foodCrate', condition: 1 },
    { def: 'wheelBrace', condition: 0.8 },
    { def: 'socketSet', condition: 0.7 },
    { def: 'multimeter', condition: 0.9 },
    { def: 'siphonHose', condition: 1 },
  ];
}

/** How a prompt names a rig: "your box-van rig", "Tomasz's lorry cab", "the Halden Estate wreck". */
export function called(v: Vehicle): string {
  if (v.name.startsWith('Your ')) return 'your ' + v.name.slice(5);
  if (/^[A-Z][a-z]+'s /.test(v.name)) return v.name;
  return 'the ' + v.name;
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

export function placeAt(places: Place[], x: number, z: number): Place | undefined {
  let best: Place | undefined;
  for (const pl of places) {
    if (Math.abs(x - pl.x) <= pl.w / 2 && Math.abs(z - pl.z) <= pl.d / 2) {
      if (!best || pl.w * pl.d < best.w * best.d) best = pl;
    }
  }
  return best;
}

/** Day number (from 1) and clock text like "08:05" for a game clock value. */
export function clockParts(clock: number) {
  const day = Math.floor(clock / 24) + 1;
  const hourOfDay = clock - (day - 1) * 24;
  const hh = Math.floor(hourOfDay);
  const mm = Math.floor((hourOfDay - hh) * 60);
  return { day, hourOfDay, text: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}` };
}
