// Shared data shapes for the simulation. No rendering code here.

import type { ModId, ModSlot, ModuleId, PartId, PartSlot } from './data/modules';
import type { ObjectComponentInstance, WorldObjectInstance } from './data/worldObjects';
import type { SurveyRecord } from './survey';
import type { DeviceAssembly } from './deviceAssembly';
// Units: metres. The ground is the X/Z plane; Y is up.
// Heading (yaw) is in radians: 0 faces +Z, positive turns towards +X.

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
  | 'cream';

/** A repairable sub-part within a player-built construction piece. */
export interface ConstructionSubcomponent {
  id: string;
  label: string;
  material: 'timber' | 'scrap';
  condition: number;
  /** False while the physical part is removed from the assembly. */
  installed?: boolean;
}

/** A derived joint between two built assemblies. Strength is a gameplay rating, not an engineering unit. */
export interface ConstructionJoint {
  id: string;
  otherId: string;
  type: 'nailed' | 'bolted' | 'bracketed' | 'resting';
  condition: number;
  strength: number;
  loadBearing: boolean;
  /** Gameplay load points carried through this connection; not a physical unit. */
  loadDemand: number;
  overloaded: boolean;
  contact: 'side' | 'stacked';
  members: Array<{ local: string; remote: string }>;
}

/** Persistent construction metadata. Older saves may omit subcomponents. */
export interface ConstructionState {
  kind: string;
  condition: number;
  connections: string[];
  supported: boolean;
  components?: ConstructionSubcomponent[];
  /** Derived member-to-member joints, keyed by local component ID; rebuilt from geometry. */
  memberConnections?: Record<string, string[]>;
  /** Derived joint descriptions; rebuilt when the structural graph refreshes. */
  joints?: ConstructionJoint[];
  /** Time spent without structural support; persisted so collapse progresses across saves. */
  unsupportedSeconds?: number;
  /** A collapsed piece is non-solid rubble and cannot transmit support. */
  collapsed?: boolean;
}

/** A solid block: walls, buildings, wrecks, furniture. Also used for collision. */
export type RegionalProvenance = 'generated' | 'authored' | 'protected';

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
  /** Explicit regional edit policy. Missing values are treated as authored and preserved. */
  regionalProvenance?: RegionalProvenance;
  /** Player-built component state; optional so older saves remain compatible. */
  construction?: ConstructionState;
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
  /** Explicit regional edit policy. Missing values are treated as authored and preserved. */
  regionalProvenance?: RegionalProvenance;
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

/** A physical workshop station. Each discipline has its own equipment and interaction rules. */
export type StationKind = 'workbench' | 'deviceWorkbench' | 'trolleyJack' | 'generator' | 'lift' | 'toolWall' | 'partsShelf' | 'electronicsBench';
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
  owner: 'player' | 'npc';
  x: number;
  z: number;
  w: number;
  d: number;
}

/** One module bolted to a rig: which kind, how worn, and its paint (panels rarely match). */
export interface ModuleRef {
  def: ModuleId;
  /** 0 (scrap) to 1 (like new). */
  condition: number;
  paint?: PaletteKey;
}

/** A recovered major module. Wheel index preserves which corner it came from. */
export interface RecoveredModule {
  ref: ModuleRef;
  wheelIndex?: 0 | 1 | 2 | 3;
}

/** A small service part (battery, exhaust, brakes). */
export interface PartRef {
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
  owner: 'player' | 'npc' | 'nobody';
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
  /** Short authored conversation beats; optional so older saves remain valid. */
  dialogue?: string[];
  /** Generated survivor-group metadata, retained for future recruitment and settlement systems. */
  populationOrigin?: 'authored' | 'generated';
  groupId?: string;
  groupName?: string;
  groupRole?: 'leader' | 'member';
  recruitmentStatus?: 'unrecruited' | 'recruited' | 'settled';
  /** Settlement the survivor currently lives at, when assigned. */
  settlementId?: string;
  /** Optional specialist duty assigned while living at a player camp. */
  settlementDuty?: 'idle' | 'mechanic' | 'builder';
  /** Stable order in the player's travelling group. */
  recruitmentOrder?: number;
}

export type ResourceKind = 'scrap' | 'timber' | 'components' | 'fuel' | 'cables';

/** A recoverable pile of materials in the world. */
export interface SalvagePile {
  id: string;
  kind: ResourceKind;
  x: number;
  z: number;
  amount: number;
  /** Whether the pile has been completely collected. */
  depleted?: boolean;
}

export interface Inventory {
  scrap: number;
  timber: number;
  components: number;
  /** Salvaged fuel cans for generators. */
  fuel: number;
  /** Recovered 25 m Ethernet patch leads ready to connect network devices. */
  cables: number;
  /** Recovered small service parts, ready to fit at a workbench. */
  parts: PartRef[];
  /** Recovered engines, gearboxes, body shells and wheels. */
  modules: RecoveredModule[];
  /** Individual components recovered from non-vehicle world objects. */
  recoveredComponents: ObjectComponentInstance[];
}

export type WorldMapId = 'graft' | 'moorland-depot';

export interface WorldStartFactors { resources: number; shelter: number; roads: number; infrastructure: number; people: number; }

export interface WorldStartLocation { id: string; name: string; x: number; z: number; factors: WorldStartFactors; }

export type SettlementResourceKind = 'scrap' | 'timber' | 'components' | 'fuel' | 'cables';
export interface SettlementStores { scrap: number; timber: number; components: number; fuel: number; cables: number; }
export interface Settlement {
  id: string; name: string; x: number; z: number; radius: number;
  tier: 'camp'; foundedAtHours: number; shelterBuilt: boolean; shelterCapacity: number; residentIds: string[];
  stores: SettlementStores; storageCapacity: number;
  workOrder?: { kind: 'fabricate_components' | 'expand_storage'; progressHours: number };
}

export interface World {
  /** Generator schema version used to create the baseline world. */
  generationVersion?: number;
  /** Selected start-site descriptor; independent of the world seed. */
  startLocation?: WorldStartLocation;
  seed: number;
  /** Stable generator preset ID; absent on legacy saves until migration. */
  mapId?: WorldMapId;
  name: string;
  /** Walkable bounds. */
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  ground: Ground[];
  blocks: Block[];
  places: Place[];
  plots: Plot[];
  stations: Station[];
  vehicles: Vehicle[];
  npcs: Npc[];
  /** Player-founded settlements; absent on legacy saves until migrated. */
  settlements?: Settlement[];
  salvage: SalvagePile[];
  /** Individually simulated gadgets, tools and machinery placed in the world. */
  objects: WorldObjectInstance[];
  /** Physical Ethernet patch leads joining device ports; absent on legacy saves. */
  networkLinks?: NetworkCableLink[];
  /** Mod pack IDs this world was created with; optional for older saves. */
  modIds?: string[];
  /** Where the player starts. */
  spawn: { x: number; z: number; rot: number };
}

export interface NetworkCableLink {
  id: string;
  a: { deviceId: string; port: number };
  b: { deviceId: string; port: number };
  /** Installed cable length, in metres. */
  lengthMetres: number;
  /** Cable condition; links below 20% no longer carry network traffic. */
  condition: number;
}

export interface PlayerState {
  x: number;
  z: number;
  /** Heading the character body faces. */
  rot: number;
  /** Current speed in m/s, for animation. */
  speed: number;
  inventory: Inventory;
  /** Id of the vehicle you're driving, if any. */
  inVehicle?: string;
}

export type CircuitComponentKind = 'battery' | 'switch' | 'fuse' | 'resistor' | 'led';
export interface CircuitComponent {
  id: string;
  kind: CircuitComponentKind;
  condition: number;
  /** Battery state of charge, 0 to 1. */
  charge?: number;
  /** Resistor value in ohms; the player can change it on the bench. */
  resistanceOhms?: number;
  /** A switch starts open; toggling it controls continuity. */
  closed?: boolean;
}
export interface CircuitConnection {
  a: { componentId: string; terminal: 0 | 1 };
  b: { componentId: string; terminal: 0 | 1 };
}
export interface CircuitTestResult {
  status: 'incomplete' | 'open' | 'short' | 'reversed' | 'powered';
  message: string;
  voltage: number;
  testedAt: number;
}
export interface CircuitBoard {
  components: CircuitComponent[];
  connections: CircuitConnection[];
  sourceIndex: number;
  targetIndex: number;
  lastTest?: CircuitTestResult;
}

export interface GeneratorState {
  running: boolean;
  /** Remaining runtime in in-game hours. One salvaged can provides two hours. */
  fuelHours: number;
}

export interface JobState {
  id: string;
  status: 'available' | 'active' | 'completed';
  acceptedAtHours?: number;
  completedAtHours?: number;
}

export interface GameState {
  world: World;
  player: PlayerState;
  /** Persistent electronics-bench circuit under construction. */
  circuit: CircuitBoard;
  /** Yard generator state and remaining fuel. */
  generator: GeneratorState;
  /** Game clock in in-game hours since the start of day 1 (8.0 = 08:00 on day 1). */
  clock: number;
  /** Recent local survey records, newest last. */
  surveys: SurveyRecord[];
  /** Player-built device drafts and their recovered component identities. */
  deviceAssemblies: DeviceAssembly[];
  /** Accepted/completed customer and recovery jobs; absent on legacy saves. */
  jobs?: JobState[];
  /** The tow rope, when one vehicle is towing another. */
  tow?: TowLink;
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
  /** Recover one component from an opened nearby world object, or a vehicle wreck. */
  | { type: 'inspect' }
  /** Run a local scan with the carried survey instrument. */
  | { type: 'survey' }
  /** Hook up or unhook the tow rope. */
  | { type: 'tow' }
  /** Select the source component at the electronics bench. */
  | { type: 'circuitSource' }
  /** Select the target component at the electronics bench. */
  | { type: 'circuitTarget' }
  /** Connect free terminals on the selected components. */
  | { type: 'circuitConnect' }
  /** Adjust the nearest deployed radio by one 0.1 MHz tuning step. */
  | { type: 'radioTune'; direction: -1 | 1 }
  /** Adjust the nearest deployed radio volume by five percentage points. */
  | { type: 'radioVolume'; direction: -1 | 1 };

/** What a key would do right now, for the HUD prompts. */
export interface Hint {
  control: 'interact' | 'inspect' | 'tow' | 'circuitSource' | 'circuitTarget' | 'circuitConnect'
    | 'radioTuneDown' | 'radioTuneUp' | 'radioVolumeDown' | 'radioVolumeUp' | 'cameraView';
  text: string;
}
