/**
 * Data-driven salvageable object archetypes.
 *
 * An archetype describes a family of objects; each spawned instance receives
 * its own component identities, condition and faults. This is the foundation
 * for generated gadgets, tools, machinery and other recoverable world objects.
 */

import type { Rng } from '../rng';
import type { PartId } from './modules';

export type ObjectFamily =
  | 'gadget'
  | 'tool'
  | 'computer'
  | 'security'
  | 'weapon'
  | 'machinery';

export type ObjectMaterial =
  | 'steel'
  | 'aluminium'
  | 'copper'
  | 'plastic'
  | 'rubber'
  | 'glass'
  | 'circuit-board'
  | 'ceramic'
  | 'composite';

export interface ComponentOption {
  /** Stable definition key, not an instance ID. */
  def: string;
  name: string;
  material: ObjectMaterial;
  /** Functional interfaces exposed by this component. */
  interfaces: string[];
  /** Condition interval used when this object instance is generated. */
  condition: readonly [number, number];
  /** Faults that can occur on this component. */
  possibleFaults?: string[];
}

export interface ObjectComponentSlot {
  slot: string;
  required: boolean;
  options: ComponentOption[];
}

export interface WorldObjectArchetype {
  id: string;
  name: string;
  family: ObjectFamily;
  description: string;
  dimensions: { width: number; height: number; depth: number };
  materials: ObjectMaterial[];
  components: ObjectComponentSlot[];
  /** Object-level damage states, separate from component faults. */
  possibleDamage: string[];
}

export interface ObjectComponentInstance {
  id: string;
  slot: string;
  def: string;
  name: string;
  material: ObjectMaterial;
  interfaces: string[];
  condition: number;
  faults: string[];
  recovered: boolean;
}

export interface WorldObjectInstance {
  id: string;
  x: number;
  z: number;
  y: number;
  archetypeId: string;
  name: string;
  family: ObjectFamily;
  dimensions: WorldObjectArchetype['dimensions'];
  condition: number;
  damage: string[];
  components: ObjectComponentInstance[];
  opened: boolean;
  dismantled: boolean;
  /** Operational state exists only after a recovered radio is physically deployed. */
  deployedRadio?: {
    frequencyMHz: number;
    volume: number;
    powered: boolean;
    battery: { def: PartId; condition: number; charge: number };
    connections: Array<{
      id: string;
      a: { componentId: string; interfaceId: string };
      b: { componentId: string; interfaceId: string };
    }>;
    state: 'unpowered' | 'incomplete' | 'searching' | 'weak-signal' | 'receiving';
    stationName: string | null;
    signalQuality: number;
    audioLevel: number;
  };
  deployedCamera?: { yaw:number; pitch?:number; powered:boolean; battery:{def:PartId;condition:number;charge:number}; connections:Array<{id:string;a:{componentId:string;interfaceId:string};b:{componentId:string;interfaceId:string}}> ; state:'offline'|'fault'|'online'; detectedTargets:string[]; detectionCount:number; rangeMetres:number; fieldOfViewDegrees:number; recordings?:Array<{timeHours:number;targets:string[]}> };
  deployedRecorder?: { powered:boolean; battery:{def:PartId;condition:number;charge:number}; connections:Array<{id:string;a:{componentId:string;interfaceId:string};b:{componentId:string;interfaceId:string}}> ; state:'offline'|'fault'|'online'; networkRangeMetres:number; recordings?:Array<{cameraId:string;timeHours:number;targets:string[]}> };
  /** Powered yard switch with an experimental wireless bridge for improvised mesh links. */
  deployedSwitch?: { powered:boolean; state:'offline'|'fault'|'online'; relayRangeMetres:number; portCount:number };
}

const component = (
  def: string,
  name: string,
  material: ObjectMaterial,
  interfaces: string[],
  condition: readonly [number, number] = [0.35, 1],
  possibleFaults: string[] = [],
): ComponentOption => ({ def, name, material, interfaces, condition, possibleFaults });

export const WORLD_OBJECTS: Record<string, WorldObjectArchetype> = {
  portableRadio: {
    id: 'portableRadio',
    name: 'Portable radio',
    family: 'gadget',
    description: 'A battery-powered receiver with controls, speaker and antenna.',
    dimensions: { width: 0.24, height: 0.16, depth: 0.09 },
    materials: ['plastic', 'copper', 'circuit-board', 'steel'],
    possibleDamage: ['cracked casing', 'missing battery cover', 'water ingress', 'broken aerial'],
    components: [
      { slot: 'casing', required: true, options: [component('radio-case-polymer', 'Polymer radio casing', 'plastic', ['mounting.surface'], [0.2, 1], ['cracked', 'broken clips'])] },
      { slot: 'receiver-board', required: true, options: [component('radio-rx-board-a', 'Analogue receiver board', 'circuit-board', ['power.dc', 'signal.receive', 'audio.output', 'input.analog', 'mounting.surface'], [0.15, 1], ['corroded contacts', 'burnt trace', 'failed capacitor']), component('radio-rx-board-b', 'Compact receiver board', 'circuit-board', ['power.dc', 'signal.receive', 'audio.output', 'input.analog', 'mounting.surface'], [0.25, 1], ['cracked solder joint', 'failed tuner'])] },
      { slot: 'speaker', required: true, options: [component('small-speaker-8ohm', '8 Ω speaker', 'composite', ['audio.input'], [0.2, 1], ['torn cone', 'open coil'])] },
      { slot: 'controls', required: true, options: [component('radio-control-set', 'Tuning and volume controls', 'plastic', ['input.analog'], [0.2, 1], ['worn potentiometer', 'broken knob'])] },
      { slot: 'aerial', required: true, options: [component('telescopic-aerial', 'Telescopic aerial', 'steel', ['rf.receive'], [0.1, 1], ['bent', 'broken connection'])] },
      { slot: 'battery-contacts', required: true, options: [component('battery-contact-pair', 'Battery contact pair', 'copper', ['power.input'], [0.15, 1], ['corroded', 'loose contact'])] },
    ],
  },
  cordlessDrill: {
    id: 'cordlessDrill',
    name: 'Cordless drill',
    family: 'tool',
    description: 'A portable powered tool with a removable battery and geared drive.',
    dimensions: { width: 0.22, height: 0.25, depth: 0.07 },
    materials: ['plastic', 'steel', 'copper', 'rubber'],
    possibleDamage: ['split grip', 'missing chuck key', 'impact damage', 'oil contamination'],
    components: [
      { slot: 'housing', required: true, options: [component('drill-housing-polymer', 'Drill housing', 'plastic', ['mounting.surface'], [0.2, 1], ['cracked housing', 'broken screw boss'])] },
      { slot: 'motor', required: true, options: [component('dc-motor-compact-a', 'Brushed DC motor', 'copper', ['power.dc', 'motion.rotation'], [0.1, 1], ['worn brushes', 'burnt winding', 'dry bearing']), component('dc-motor-compact-b', 'Compact DC motor', 'copper', ['power.dc', 'motion.rotation'], [0.2, 1], ['damaged commutator', 'worn bearing'])] },
      { slot: 'gearbox', required: true, options: [component('drill-gearbox-2stage', 'Two-stage gearbox', 'steel', ['motion.rotation'], [0.15, 1], ['stripped tooth', 'dry grease', 'bent shaft'])] },
      { slot: 'trigger', required: true, options: [component('variable-trigger', 'Variable-speed trigger', 'plastic', ['input.analog', 'power.control'], [0.2, 1], ['intermittent contact', 'broken spring'])] },
      { slot: 'chuck', required: true, options: [component('keyless-chuck', 'Keyless chuck', 'steel', ['tool.mount'], [0.2, 1], ['seized jaws', 'worn thread'])] },
      { slot: 'battery-pack', required: true, options: [component('drill-battery-pack', 'Rechargeable battery pack', 'composite', ['power.storage', 'power.dc'], [0.05, 1], ['degraded cells', 'damaged terminals'])] },
    ],
  },
  desktopComputer: {
    id: 'desktopComputer',
    name: 'Desktop computer',
    family: 'computer',
    description: 'A modular computer tower with replaceable compute and storage components.',
    dimensions: { width: 0.21, height: 0.46, depth: 0.43 },
    materials: ['steel', 'aluminium', 'copper', 'plastic', 'circuit-board'],
    possibleDamage: ['missing side panel', 'dust-clogged vents', 'liquid spill', 'impact damage'],
    components: [
      { slot: 'chassis', required: true, options: [component('pc-steel-chassis', 'Steel computer chassis', 'steel', ['mounting.frame'], [0.3, 1], ['bent panel', 'stripped mounting point'])] },
      { slot: 'motherboard', required: true, options: [component('atx-board-gen-a', 'ATX motherboard', 'circuit-board', ['power.dc', 'data.bus', 'compute.socket'], [0.1, 1], ['damaged socket', 'burnt VRM', 'corrosion']), component('matx-board-gen-b', 'Micro-ATX motherboard', 'circuit-board', ['power.dc', 'data.bus', 'compute.socket'], [0.2, 1], ['failed capacitor', 'damaged port'])] },
      { slot: 'processor', required: true, options: [component('desktop-cpu-a', 'Desktop processor', 'ceramic', ['compute.socket'], [0.2, 1], ['bent pins', 'thermal damage'])] },
      { slot: 'memory', required: false, options: [component('ddr-memory-module', 'Memory module', 'circuit-board', ['data.memory'], [0.25, 1], ['contact corrosion', 'damaged edge connector'])] },
      { slot: 'storage', required: false, options: [component('sata-ssd', 'SATA solid-state drive', 'aluminium', ['data.storage', 'power.dc'], [0.15, 1], ['controller failure', 'connector damage']), component('sata-hdd', 'SATA hard disk drive', 'steel', ['data.storage', 'power.dc'], [0.1, 1], ['head fault', 'motor seizure'])] },
      { slot: 'power-supply', required: true, options: [component('atx-psu', 'ATX power supply', 'steel', ['power.ac', 'power.dc'], [0.1, 1], ['failed fan', 'blown capacitor', 'damaged cable'])] },
      { slot: 'cooling', required: true, options: [component('pc-cooling-fan', 'Case cooling fan', 'plastic', ['power.dc', 'motion.rotation', 'thermal.airflow'], [0.1, 1], ['seized bearing', 'cracked blade'])] },
    ],
  },
  securityCamera: {
    id: 'securityCamera',
    name: 'Security camera',
    family: 'security',
    description: 'A networked camera with optics, image sensor, processing and communications.',
    dimensions: { width: 0.12, height: 0.11, depth: 0.2 },
    materials: ['plastic', 'glass', 'aluminium', 'circuit-board'],
    possibleDamage: ['cracked lens cover', 'water ingress', 'broken mount', 'cut cable'],
    components: [
      { slot: 'housing', required: true, options: [component('camera-weather-housing', 'Weatherproof camera housing', 'plastic', ['mounting.surface'], [0.2, 1], ['cracked seal', 'broken mount'])] },
      { slot: 'lens', required: true, options: [component('camera-lens-wide', 'Wide-angle lens', 'glass', ['optical.input'], [0.1, 1], ['scratched', 'cracked'])] },
      { slot: 'sensor-board', required: true, options: [component('camera-cmos-board', 'CMOS sensor board', 'circuit-board', ['optical.input', 'data.image'], [0.1, 1], ['sensor fault', 'corroded connector'])] },
      { slot: 'processor', required: true, options: [component('camera-processor', 'Image processor', 'circuit-board', ['power.dc', 'data.image', 'data.network'], [0.15, 1], ['overheating', 'failed memory'])] },
      { slot: 'network-interface', required: true, options: [component('camera-ethernet-interface', 'Ethernet interface', 'copper', ['data.ethernet', 'power.poe'], [0.2, 1], ['damaged port', 'failed magnetics'])] },
      { slot: 'mount', required: true, options: [component('camera-adjustable-mount', 'Adjustable camera mount', 'aluminium', ['mounting.bracket'], [0.2, 1], ['bent bracket', 'stripped thread'])] },
    ],
  },
  networkRecorder: {
    id: 'networkRecorder',
    name: 'Network video recorder',
    family: 'security',
    description: 'A recoverable CCTV recorder with network, storage and monitor interfaces.',
    dimensions: { width: 0.38, height: 0.16, depth: 0.32 },
    materials: ['steel', 'aluminium', 'plastic', 'circuit-board'],
    possibleDamage: ['damaged drive bay', 'failed network port', 'cracked display', 'power fault'],
    components: [
      { slot: 'chassis', required: true, options: [component('nvr-steel-chassis', 'Recorder chassis', 'steel', ['mounting.frame'], [0.3, 1], ['bent case', 'damaged drive bay'])] },
      { slot: 'processor', required: true, options: [component('nvr-processor-board', 'Recorder processor board', 'circuit-board', ['power.dc', 'data.storage', 'data.network', 'video.output', 'input.control'], [0.2, 1], ['failed processor', 'corroded connector'])] },
      { slot: 'storage', required: true, options: [component('nvr-storage-drive', 'Recorder storage drive', 'steel', ['data.storage', 'power.dc'], [0.2, 1], ['drive fault', 'damaged connector'])] },
      { slot: 'network-interface', required: true, options: [component('nvr-ethernet-interface', 'Recorder Ethernet interface', 'copper', ['data.ethernet', 'power.poe'], [0.2, 1], ['damaged port', 'failed magnetics'])] },
      { slot: 'display', required: true, options: [component('nvr-display-panel', 'Recorder display panel', 'glass', ['video.input'], [0.2, 1], ['cracked panel', 'backlight fault'])] },
      { slot: 'controls', required: true, options: [component('nvr-control-panel', 'Recorder control panel', 'plastic', ['input.control'], [0.2, 1], ['stuck button', 'damaged control board'])] },
    ],
  },
  networkSwitch: {
    id: 'networkSwitch',
    name: 'Eight-port network switch',
    family: 'security',
    description: 'A rugged eight-port Ethernet switch with an experimental wireless bridge module.',
    dimensions: { width: 0.32, height: 0.075, depth: 0.19 },
    materials: ['steel', 'aluminium', 'plastic', 'copper', 'circuit-board'],
    possibleDamage: ['crushed RJ45 port', 'failed bridge radio', 'burnt power stage', 'corroded board'],
    components: [
      { slot: 'chassis', required: true, options: [component('switch-steel-chassis', 'Network switch chassis', 'steel', ['mounting.frame'], [0.3, 1], ['bent case', 'broken mounting ear'])] },
      { slot: 'controller', required: true, options: [component('switch-controller-board', 'Switch controller board', 'circuit-board', ['power.dc', 'data.bus'], [0.2, 1], ['failed controller', 'corroded trace'])] },
      { slot: 'port-bank', required: true, options: [component('switch-eight-port-bank', 'Eight-port Ethernet bank', 'copper', ['data.ethernet', 'data.bus'], [0.2, 1], ['damaged port', 'failed magnetics'])] },
      { slot: 'bridge-radio', required: true, options: [component('switch-mesh-bridge', 'Experimental mesh bridge module', 'circuit-board', ['data.bus', 'signal.transmit', 'signal.receive'], [0.15, 1], ['unstable oscillator', 'RF amplifier fault'])] },
      { slot: 'power-stage', required: true, options: [component('switch-power-stage', 'DC power regulation stage', 'circuit-board', ['power.dc', 'power.input'], [0.2, 1], ['failed regulator', 'burnt capacitor'])] },
    ],
  },
  fieldSidearm: {
    id: 'fieldSidearm',
    name: 'Field sidearm',
    family: 'weapon',
    description: 'A fictional, worn sidearm recovered as a complete object for inspection and repair gameplay.',
    dimensions: { width: 0.19, height: 0.14, depth: 0.035 },
    materials: ['steel', 'aluminium', 'plastic', 'rubber'],
    possibleDamage: ['corroded finish', 'cracked grip panel', 'missing sight', 'damaged retention catch'],
    components: [
      { slot: 'frame', required: true, options: [component('sidearm-frame-a', 'Sidearm frame', 'steel', ['mounting.frame'], [0.2, 1], ['corrosion', 'bent frame'])] },
      { slot: 'grip', required: true, options: [component('sidearm-grip-polymer', 'Polymer grip', 'plastic', ['ergonomic.surface'], [0.15, 1], ['cracked', 'worn texture'])] },
      { slot: 'sight', required: false, options: [component('sidearm-sight-set', 'Sight assembly', 'steel', ['alignment.reference'], [0.1, 1], ['bent', 'loose'])] },
      { slot: 'control-assembly', required: true, options: [component('sidearm-control-unit', 'Control assembly', 'steel', ['mechanical.control'], [0.1, 1], ['seized control', 'worn spring'])] },
      { slot: 'retention', required: false, options: [component('sidearm-retention-catch', 'Retention catch', 'aluminium', ['mechanical.retention'], [0.1, 1], ['broken catch', 'stripped thread'])] },
    ],
  },
};

function rollCondition(rng: Rng, interval: readonly [number, number]): number {
  return Math.round(rng.range(interval[0], interval[1]) * 1000) / 1000;
}

/** Instantiate one unique object using only the supplied seeded random stream. */
export function instantiateWorldObject(
  archetypeId: string,
  instanceId: string,
  rng: Rng,
  position: { x: number; z: number; y?: number } = { x: 0, z: 0, y: 0 },
  archetypes: Readonly<Record<string, WorldObjectArchetype>> = WORLD_OBJECTS,
): WorldObjectInstance {
  const archetype = archetypes[archetypeId];
  if (!archetype) throw new Error(`Unknown world object archetype: ${archetypeId}`);

  const components = archetype.components
    .filter((slot) => slot.required || rng.next() > 0.25)
    .map((slot, index): ObjectComponentInstance => {
      const option = rng.pick(slot.options);
      const condition = rollCondition(rng, option.condition);
      const faults = option.possibleFaults?.filter(() => rng.next() < (1 - condition) * 0.7) ?? [];
      return {
        id: `${instanceId}:component:${index}:${option.def}`,
        slot: slot.slot,
        def: option.def,
        name: option.name,
        material: option.material,
        interfaces: [...option.interfaces],
        condition,
        faults,
        recovered: false,
      };
    });

  const condition = Math.round((components.reduce((sum, item) => sum + item.condition, 0) / Math.max(1, components.length)) * 1000) / 1000;
  const damage = archetype.possibleDamage.filter(() => rng.next() < (1 - condition) * 0.55);

  return {
    id: instanceId,
    x: position.x,
    z: position.z,
    y: position.y ?? 0,
    archetypeId,
    name: archetype.name,
    family: archetype.family,
    dimensions: { ...archetype.dimensions },
    condition,
    damage,
    components,
    opened: false,
    dismantled: false,
  };
}
