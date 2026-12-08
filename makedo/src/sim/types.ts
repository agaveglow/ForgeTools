// Shared data shapes for the simulation. No rendering code here.

import type { CarryId } from './data/items';
import type { HeapKind, ToolId } from './data/tools';
import type { CheckId, InspectArea } from './inspect';
import type { ModId, ModSlot, ModuleId, PartId, PartSlot } from './data/modules';
// Units: metres. The ground is the X/Z plane; Y is up.
// Heading (yaw) is in radians: 0 faces +Z, positive turns towards +X.

/** The first player in a world: the one on this device in single-player, the host in co-op. */
export const FIRST_PLAYER = 'p1';

/** Who owns something: a player's id, 'npc' (an NPC or AI settlement) or 'nobody' (free to strip). */
export type Owner = string;

export interface Vec2 {
  x: number;
  z: number;
}

/** Colour keys from the Clear Line palette. The client decides the exact colour. */
export type PaletteKey =
  | 'sand'
  | 'terracotta'
  | 'sage'
  | 'teal'
  | 'sky'
  | 'ink'
  | 'gritstone'
  | 'slate'
  | 'tarmac'
  | 'grass'
  | 'moor'
  | 'rust'
  | 'cream'
  | 'heather'
  | 'bracken';

/** A solid block: walls, buildings, wrecks, furniture. Also used for collision. */
export interface Block {
  id: string;
  /** Centre on the ground (x, z), bottom at y. */
  x: number;
  z: number;
  y?: number;
  /** Size along X, Y (height), Z. */
  w: number;
  h: number;
  d: number;
  /** Rotation around Y, radians. Collision treats rotated blocks by their rotated box. */
  rot?: number;
  color: PaletteKey;
  /** If false the player can walk through it (e.g. a roof edge, a road marking). */
  solid?: boolean;
  /** Roof shape on top of the block. */
  roof?: 'gable' | 'flat' | 'none';
  roofColor?: PaletteKey;
  /** 'hill' draws as a low-poly mound (moors, tree tops). Default 'box'. */
  shape?: 'box' | 'hill';
  /** Tilt around the block's own X axis, radians (sloped roofs). */
  pitch?: number;
  /** Place id: hide this block while the player is inside that place (e.g. a roof). */
  hideWhenInside?: string;
}

/** A flat ground area: roads, pavements, yards, fields. Never solid. */
export interface Ground {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  rot?: number;
  color: PaletteKey;
  /** Small lift to stop flat areas flickering against each other. */
  layer: number;
}

/** A named place: shown as a sign in the world and on the HUD when you are inside it. */
export interface Place {
  id: string;
  name: string;
  /** Area that counts as "being at" the place. */
  x: number;
  z: number;
  w: number;
  d: number;
  /** Optional sign board in the world. */
  sign?: { x: number; y: number; z: number; rot: number; w: number };
}

/** A work station placed on a plot (workbench, trolley jack, generator; later the lift and the rest). */
export type StationKind = 'workbench' | 'trolleyJack' | 'generator' | 'lift' | 'toolWall' | 'partsShelf';
export interface Station {
  id: string;
  kind: StationKind;
  plotId: string;
  x: number;
  z: number;
  rot: number;
}

/** A plot of land. Owned outright: by the player or an AI settlement. */
export interface Plot {
  id: string;
  owner: Owner;
  x: number;
  z: number;
  w: number;
  d: number;
}

/** One module bolted to a rig: which kind, how worn, and its paint (panels rarely match). */
/**
 * How well something bolted on is held. Missing fields mean fully tight (as everything in
 * the world starts). A part you've just fitted is hand-tight until you torque each fixing.
 */
export interface Fixed {
  /** How many of its fixings have been torqued. */
  torqued?: number;
  /** How many of those were left too loose: the test drive shows it. */
  under?: number;
  /** You've driven on it and felt it's loose, so you know to go round it again. */
  felt?: boolean;
}

export interface ModuleRef extends Fixed {
  def: ModuleId;
  /** 0 (scrap) to 1 (like new). */
  condition: number;
  paint?: PaletteKey;
}

/** A small part (battery, exhaust, brakes). */
export interface PartRef extends Fixed {
  def: PartId;
  /** 0 (scrap) to 1 (like new). For brake pads this is how much pad is left. */
  condition: number;
  /** Batteries only: 0 (flat) to 1 (full). */
  charge?: number;
  /** Calipers only: stuck solid until cleaned at the workbench. */
  seized?: boolean;
  /** Exhausts only: blowing through a hole. */
  holed?: boolean;
}

/**
 * Every vehicle is a DIY rig assembled from modules, so parts can be stripped,
 * swapped and mixed. Wheel order: front-left, front-right, rear-left, rear-right.
 */
export interface Vehicle {
  id: string;
  /** What people call it ("your box-van rig", "Tomasz's lorry cab"). */
  name: string;
  owner: Owner;
  x: number;
  z: number;
  rot: number;
  /** Wrecks never move: they're there to be stripped. */
  wreck?: boolean;
  frame: ModuleRef;
  engine: ModuleRef | null;
  drivetrain: ModuleRef | null;
  body: ModuleRef | null;
  wheels: [ModuleRef | null, ModuleRef | null, ModuleRef | null, ModuleRef | null];
  parts: Partial<Record<PartSlot, PartRef | null>>;
  mods: Partial<Record<ModSlot, ModId>>;
  /** Fuel in the tank, in cans. */
  fuel: number;
  /**
   * Holes cut in the body with the salvage tool: spheres in the rig's own space
   * (+X left, +Z forward, y up from the ground under it). The client leaves those cubes out.
   */
  cuts?: { x: number; y: number; z: number; r: number }[];
  /** Goes up whenever a module or part changes, so the client knows to redraw it. */
  rev: number;
  /** Live values the sim updates while it moves (for drawing). */
  speed?: number;
  steer?: number;
}

export interface Npc {
  id: string;
  name: string;
  role: string;
  x: number;
  z: number;
  rot: number;
  color: PaletteKey;
}

/**
 * The ground as a heightmap: (res + 1) x (res + 1) heights on a square grid starting at
 * (x0, z0), cell metres apart, and one colour per cell. Read heights with heightAt().
 */
export interface Terrain {
  x0: number;
  z0: number;
  cell: number;
  res: number;
  heights: number[];
  colors: PaletteKey[];
}

/** A low bank of mist (looks only): a flattened dome of radius r, h tall, its middle at height y. */
export interface MistBank {
  x: number;
  z: number;
  r: number;
  h: number;
  y: number;
}

/**
 * One salvaged item incorporated into a player-built assembly. Its transform is relative
 * to the assembly origin, so the whole construction can move as one saved object.
 */
export interface BuildComponent {
  id: string;
  /** Parent section id; omitted/null means directly under the assembly root. */
  parentId?: string | null;
  thing: CarriedItem;
  x: number;
  y: number;
  z: number;
  rot: number;
  /** Pitch/roll inherited from how the loose piece was stacked or tipped. */
  tilt?: [number, number];
}

/** A deliberate physical connection between two components. */
export interface BuildConnection {
  id: string;
  a: string;
  b: string;
  method: 'bolt' | 'weld' | 'hinge' | 'axle' | 'rope' | 'wire';
}

/** An independently inspectable group inside a construction. Transforms are parent-local. */
export interface BuildSection {
  id: string;
  /** Parent section; null means directly under the assembly root. */
  parentId: string | null;
  name: string;
  x: number;
  y: number;
  z: number;
  rot: number;
  /** 0 (failed) to 1 (healthy). */
  condition: number;
}

/** A player-owned construction made from real components and explicit connections. */
export interface BuildAssembly {
  id: string;
  owner: Owner;
  x: number;
  y: number;
  z: number;
  rot: number;
  components: BuildComponent[];
  /** Nested inspectable sections. Empty/absent is valid for older saves. */
  sections?: BuildSection[];
  connections: BuildConnection[];
  function: 'unclassified' | 'workbench' | 'trolleyJack' | 'generator';
  /** Incremented whenever a component or connection changes. */
  rev: number;
}

export interface World {
  seed: number;
  name: string;
  /** Walkable bounds. */
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  terrain: Terrain;
  /** Small flat patches laid on the terrain. */
  ground: Ground[];
  blocks: Block[];
  places: Place[];
  plots: Plot[];
  stations: Station[];
  vehicles: Vehicle[];
  npcs: Npc[];
  mist: MistBank[];
  heaps: Heap[];
  /** Loose things on the ground. */
  pieces: Piece[];
  /** Player-made constructions, stored as real components and their connections. */
  assemblies: BuildAssembly[];
  /** Monotonic id counter; never reuse an assembly id after dismantling one. */
  nextAssemblyId: number;
  /** Where the player starts. */
  spawn: { x: number; z: number; rot: number };
}

/**
 * One thing: in your bag, in your hands, or lying on the ground. Each fuel can etc. is its
 * own entry. Parts keep their faults (a holed exhaust stays holed when you take it off).
 */
export interface CarriedItem {
  def: CarryId;
  /** 0 (scrap) to 1 (like new). */
  condition: number;
  /** Batteries only: 0 (flat) to 1 (full). */
  charge?: number;
  /** Fuel cans only: remaining fuel, measured in can units (defaults to one full can). */
  fuel?: number;
  seized?: boolean;
  holed?: boolean;
  /** Modules only (wheels, panels): their paint. */
  paint?: PaletteKey;
}

/** Something lying on the ground, waiting to be grabbed. */
export interface Piece {
  id: string;
  thing: CarriedItem;
  x: number;
  z: number;
  rot: number;
  /** While it's falling or tumbling: height of its base, speed (m/s) and spin (rad/s). Gone once it settles. */
  y?: number;
  vel?: [number, number, number];
  spin?: [number, number, number];
  /** How it's lying: tipped forward/back (x) and onto its side (z), radians. */
  tilt?: [number, number];
}

/** A junk heap you can pull materials out of with the salvage tool. */
export interface Heap {
  id: string;
  kind: HeapKind;
  x: number;
  z: number;
  rot: number;
  /** How many pulls are left. */
  left: number;
}

export interface PlayerState {
  /** Stable id: every action, save and owned thing is keyed by it (see LOCAL_PLAYER in sim.ts). */
  id: string;
  /** What others see you called (from your profile). */
  name?: string;
  x: number;
  z: number;
  /** Heading the character body faces. */
  rot: number;
  /** Current speed in m/s, for animation. */
  speed: number;
  /** Id of the vehicle you're driving, if any. */
  inVehicle?: string;
  /** What you're carrying. Weight is limited (RULES.bagCapacity). */
  bag: CarriedItem[];
  /** Something big held in both hands (a wheel, a battery). */
  hands?: CarriedItem;
  /** A player-owned construction being carried as one object. */
  holdingAssembly?: string;
  /** The DIY tool you have out, if any. */
  tool?: ToolId;
  /**
   * A held job in progress, for the HUD's progress bar. For the torque moment, `zone` is the
   * green part of the bar (both 0 to 1 along it) and `progress` is the marker.
   */
  work?: { text: string; progress: number; zone?: [number, number] };
  /** A short message about what just happened ("Tight." / "Stripped it!"), with the sim time it was said. */
  said?: { text: string; at: number };
  /** This player's job notebook: everything they've found by inspecting. */
  notebook: NoteEntry[];
}

export interface GameState {
  world: World;
  /** Content packs this world was made with, in order (base first). */
  packs: string[];
  /** Everyone in this world. Single-player has one; co-op adds more. */
  players: PlayerState[];
  /** Game clock in in-game hours since the start of day 1 (8.0 = 08:00 on day 1). */
  clock: number;
  /** The tow rope, when one vehicle is towing another. */
  tow?: TowLink;
}

/** One line in the job notebook. Checking the same thing again updates it. */
export interface NoteEntry {
  vehicle: string;
  area: InspectArea;
  check: CheckId;
  text: string;
  problem: boolean;
  /** Which fault it's a clue to (see inspect.ts), so clues about one fault count once. */
  fault?: string;
  /** Game clock when it was written. */
  clock: number;
}

export interface TowLink {
  /** The vehicle doing the pulling (rear tow eye). */
  towing: string;
  /** The vehicle being pulled (front tow eye). */
  towed: string;
  /** Rope length, metres. */
  length: number;
  /** How taut the rope is right now, 0 (slack) to 1 (tight). For drawing. */
  tension: number;
}

/** Things the client can ask the sim to do. */
export type Action =
  | {
      type: 'move';
      /** Desired direction on the ground in world space, length 0..1. */
      dirX: number;
      dirZ: number;
      run: boolean;
    }
  | {
      type: 'drive';
      /** -1 (brake / reverse) to 1 (full throttle). */
      throttle: number;
      /** -1 (left) to 1 (right). */
      steer: number;
      handbrake: boolean;
    }
  /** Use whatever is in reach: get in or out of a vehicle (more later). */
  | { type: 'interact' }
  /** The use key (E), sent every frame: held down or not. Works the tool you have out. */
  | { type: 'use'; held: boolean }
  /** Take out a DIY tool, or put it away (undefined). */
  | { type: 'tool'; tool?: ToolId }
  /** Hook up or unhook the tow rope. */
  | { type: 'tow' }
  /** Do one inspect check on a vehicle you're standing next to. */
  | { type: 'inspect'; vehicle: string; area: InspectArea; check: CheckId };

/** What a key would do right now, for the HUD prompts. */
export interface Hint {
  control: 'interact' | 'tow' | 'inspect';
  /** True for a job you hold the key for; false for a single press. */
  hold?: boolean;
  text: string;
}
