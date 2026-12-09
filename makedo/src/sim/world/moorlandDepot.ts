// A second authored starter region: an isolated moorland service depot and relay site.
// It shares the same salvage, vehicle, workshop and construction systems as Graft.

import { createRng } from '../rng';
import { generateSurvivorGroups } from './population';
import { instantiateWorldObject, WORLD_OBJECTS, type WorldObjectArchetype } from '../data/worldObjects';
import type { Block, Ground, Npc, PaletteKey, Place, Plot, Station, World } from '../types';
import { deadBoxVan, wrecks } from './rigs';

export function buildMoorlandDepot(seed: number, modArchetypes: WorldObjectArchetype[] = []): World {
  const rng = createRng(seed ^ 0x6d6f6f72);
  const modRegistry: Record<string, WorldObjectArchetype> = { ...WORLD_OBJECTS };
  for (const archetype of modArchetypes) modRegistry[archetype.id] = archetype;

  const ground: Ground[] = [
    { id: 'moorland-grass', x: 0, z: 0, w: 190, d: 190, color: 'moor', layer: 0 },
    { id: 'depot-apron', x: 0, z: 4, w: 44, d: 34, color: 'gritstone', layer: 1 },
    { id: 'depot-access-road', x: 0, z: 38, w: 9, d: 90, color: 'tarmac', layer: 1 },
    { id: 'wreck-yard-ground', x: 28, z: -25, w: 46, d: 34, color: 'grass', layer: 1 },
    { id: 'relay-pad', x: -34, z: -18, w: 22, d: 22, color: 'slate', layer: 1 },
  ];
  const blocks: Block[] = [];
  const add = (block: Omit<Block, 'id'> & { id?: string }) => {
    const result: Block = { solid: true, roof: 'none', ...block, id: block.id ?? `moor-block-${blocks.length}` };
    blocks.push(result);
    return result;
  };

  // Wind-battered depot shell, external workshop shelter and relay compound.
  add({ id: 'depot-workshop-shell', x: 0, z: -4, w: 15, h: 4.8, d: 10, color: 'gritstone', roof: 'flat', roofColor: 'slate' });
  add({ id: 'depot-shelter-post-a', x: -11, z: -14, w: 0.2, h: 2.6, d: 0.2, color: 'moor' });
  add({ id: 'depot-shelter-post-b', x: -3, z: -14, w: 0.2, h: 2.6, d: 0.2, color: 'moor' });
  add({ id: 'depot-shelter-roof', x: -7, z: -14, y: 2.7, w: 8.5, h: 0.12, d: 5.5, color: 'rust', solid: false });
  add({ id: 'relay-mast-base', x: -34, z: -18, w: 2.4, h: 1.1, d: 2.4, color: 'slate' });
  add({ id: 'relay-mast', x: -34, z: -18, y: 1.1, w: 0.35, h: 12, d: 0.35, color: 'ink' });
  add({ id: 'relay-equipment-cabinet', x: -29, z: -15, w: 2.2, h: 2.1, d: 1.1, color: 'teal' });

  // Low, damaged perimeter fencing leaves vehicle and foot access open.
  for (let x = -20; x <= 20; x += 4) {
    if (Math.abs(x) < 5) continue;
    add({ x, z: 22, w: 3.6, h: 1.6, d: 0.12, color: rng.pick(['rust', 'slate', 'sage'] as PaletteKey[]) });
  }
  for (let z = -20; z <= 18; z += 4) {
    add({ x: -22, z, w: 0.12, h: 1.6, d: 3.6, color: 'slate' });
    add({ x: 22, z, w: 0.12, h: 1.6, d: 3.6, color: 'rust' });
  }

  const stations: Station[] = [
    { id: 'moor-workbench', kind: 'workbench', plotId: 'moor-player-plot', x: 7.5, z: -13, rot: 0 },
    { id: 'moor-device-bench', kind: 'deviceWorkbench', plotId: 'moor-player-plot', x: -7, z: -11, rot: 0 },
    { id: 'moor-tool-wall', kind: 'toolWall', plotId: 'moor-player-plot', x: -15, z: -12, rot: 0 },
    { id: 'moor-parts-shelf', kind: 'partsShelf', plotId: 'moor-player-plot', x: 14, z: -12, rot: 0 },
    { id: 'moor-generator', kind: 'generator', plotId: 'moor-player-plot', x: 17, z: -4, rot: 0 },
    { id: 'moor-trolley-jack', kind: 'trolleyJack', plotId: 'moor-player-plot', x: -15, z: 8, rot: 0 },
    { id: 'moor-lift', kind: 'lift', plotId: 'moor-player-plot', x: 0, z: 9, rot: 0 },
    { id: 'moor-electronics-bench', kind: 'electronicsBench', plotId: 'moor-player-plot', x: 8, z: -8, rot: 0 },
  ];

  const vehicles = [
    deadBoxVan({ id: 'van', x: -5, z: 7, rot: 0 }),
    ...wrecks([
      { id: 'moor-wreck-pickup', x: 28, z: -15, rot: 0.4 },
      { id: 'moor-wreck-estate', x: 39, z: -20, rot: -0.8 },
      { id: 'moor-wreck-runner', x: 27, z: -34, rot: 2.1 },
      { id: 'moor-wreck-van', x: 42, z: -35, rot: 0.9 },
    ]),
  ];

  const npcs: Npc[] = [
    { id: 'moor-mara', name: 'Mara Venn', role: 'Maintains the relay compound', x: -32, z: -13, rot: Math.PI, color: 'teal', dialogue: ['The mast still has power, but the old control gear is temperamental.', 'I have been using the switch bridge to keep the yard camera linked. A proper cable run would be more reliable.', 'There are parts in the wreck yard. Check the condition before you trust anything pulled from there.'] },
    { id: 'moor-eli', name: 'Eli Ward', role: 'Depot mechanic', x: 4, z: -10, rot: 0, color: 'sage', dialogue: ['This depot used to service the moor road fleet. The tools are still here, but the supply chain is gone.', 'The van outside is repairable if you can find a sound drivetrain and a set of wheels.', 'If you get the generator running, you can test the electronics bench and charge devices beside it.'] },
  ];

  const salvage = [
    { id: 'moor-salvage-scrap', kind: 'scrap' as const, x: 18, z: -18, amount: 7 },
    { id: 'moor-salvage-components', kind: 'components' as const, x: 45, z: -12, amount: 3 },
    { id: 'moor-salvage-timber', kind: 'timber' as const, x: -18, z: -25, amount: 4 },
    { id: 'moor-salvage-fuel', kind: 'fuel' as const, x: 12, z: 18, amount: 2 },
    { id: 'moor-salvage-patch-leads', kind: 'cables' as const, x: 39, z: -15, amount: 3 },
    { id: 'moor-salvage-copper', kind: 'components' as const, x: -40, z: -28, amount: 4 },
  ];

  const objects = [
    instantiateWorldObject('portableRadio', 'moor-radio-001', createRng(seed ^ 0x52414449), { x: -10, z: -12, y: 0.7 }),
    instantiateWorldObject('cordlessDrill', 'moor-drill-001', createRng(seed ^ 0x4452494c), { x: 10, z: -13, y: 0.7 }),
    instantiateWorldObject('desktopComputer', 'moor-computer-001', createRng(seed ^ 0x434f4d50), { x: -30, z: -16, y: 0.8 }),
    instantiateWorldObject('securityCamera', 'moor-camera-001', createRng(seed ^ 0x43414d45), { x: -21, z: -18, y: 2.1 }),
    instantiateWorldObject('networkRecorder', 'moor-recorder-001', createRng(seed ^ 0x4e565231), { x: -58, z: -18, y: 0.9 }),
  ];
  const relaySwitch = instantiateWorldObject('networkSwitch', 'moor-network-switch-001', createRng(seed ^ 0x53574954), { x: -34, z: -18, y: 0.45 });
  relaySwitch.deployedSwitch = {
    powered: true,
    state: relaySwitch.components.every(part => part.condition >= 0.2 && part.faults.length === 0) ? 'online' : 'fault',
    relayRangeMetres: 18,
    portCount: 8,
  };
  objects.push(relaySwitch);
  const modObjects = modArchetypes.slice(0, 12).map((archetype, index) =>
    instantiateWorldObject(
      archetype.id,
      `mod-object:${archetype.id}:${index}`,
      createRng(seed ^ (0x4d4f4400 + index)),
      { x: 25 + (index % 6) * 3.4, z: -43 - Math.floor(index / 6) * 5, y: 0.12 },
      modRegistry,
    ),
  );
  objects.push(...modObjects);

  const places: Place[] = [
    { id: 'moor-depot', name: 'Moorland Service Depot', x: 0, z: 2, w: 48, d: 48 },
    { id: 'moor-relay', name: 'Old Relay Compound', x: -34, z: -18, w: 24, d: 24 },
    { id: 'moor-wreck-yard', name: 'Abandoned Vehicle Yard', x: 34, z: -25, w: 48, d: 38 },
    { id: 'moor-access-road', name: 'Old Moor Road', x: 0, z: 42, w: 12, d: 90 },
  ];
  const plots: Plot[] = [{ id: 'moor-player-plot', owner: 'player', x: 0, z: 2, w: 46, d: 42 }];
  const population = generateSurvivorGroups('moorland-depot', seed);
  npcs.push(...population.npcs);
  places.push(...population.places);
  ground.push(...population.ground);
  blocks.push(...population.blocks);

  return {
    seed,
    mapId: 'moorland-depot',
    name: 'Moorland Service Depot',
    bounds: { minX: -90, maxX: 90, minZ: -90, maxZ: 90 },
    ground,
    blocks,
    places,
    plots,
    stations,
    vehicles,
    npcs,
    salvage,
    objects,
    spawn: { x: -13, z: 8, rot: Math.PI / 2 },
  };
}
