import type { World, WorldMapId } from '../types';
import type { WorldObjectArchetype } from '../data/worldObjects';
import { buildGarageStreet } from './garageStreet';
import { buildMoorlandDepot } from './moorlandDepot';
import { chooseStartingLocation } from './startLocations';

export function generateWorld(seed: number, modArchetypes: WorldObjectArchetype[] = [], mapId: WorldMapId = 'graft', startSelectionId = 'generator'): World {
  const world: World = mapId === 'moorland-depot' ? buildMoorlandDepot(seed, modArchetypes) : buildGarageStreet(seed, modArchetypes);
  const start = chooseStartingLocation(mapId, seed, startSelectionId);
  world.spawn = { x: start.x, z: start.z, rot: start.rot };
  world.generationVersion = 1;
  world.startLocation = { id: start.id, name: start.name, x: start.x, z: start.z, factors: start.factors };
  return world;
}
