import { createRng } from '../rng';
import type { Block, Ground, Npc, Place, PlayerState, World, WorldMapId } from '../types';

interface SurvivorCamp { id: string; name: string; x: number; z: number; }
export interface GeneratedPopulation { npcs: Npc[]; places: Place[]; ground: Ground[]; blocks: Block[]; }

const CAMPS: Record<WorldMapId, SurvivorCamp[]> = {
  graft: [
    { id: 'quarry', name: 'Old Quarry Camp', x: -49, z: 22 },
    { id: 'hedgerow', name: 'Hedgerow Shelter', x: -4, z: 25 },
    { id: 'east-layby', name: 'Eastern Road Lay-by', x: 110, z: 22 },
    { id: 'relay-depot', name: 'Abandoned Road Depot', x: 235, z: -18 },
  ],
  'moorland-depot': [
    { id: 'north-ridge', name: 'North Ridge Camp', x: -65, z: -58 },
    { id: 'west-farm', name: 'West Farmstead', x: -65, z: 28 },
    { id: 'south-quarry', name: 'South Quarry', x: 48, z: 64 },
    { id: 'east-track', name: 'Eastern Track Shelter', x: 66, z: 36 },
  ],
};
const NAMES = ['Mina', 'Gareth', 'Iona', 'Cal', 'Saira', 'Jonah', 'Beck', 'Leonie', 'Rafi', 'Tess', 'Owen', 'Nia', 'Hugh', 'Esme', 'Kellan', 'Priya'];
const ROLES = ['Salvage runner', 'Field mechanic', 'Medic', 'Builder', 'Radio operator', 'Forager', 'Lookout', 'Former driver'];
const COLOURS = ['sage', 'teal', 'terracotta', 'slate'] as const;

export function generateSurvivorGroups(mapId: WorldMapId, seed: number): GeneratedPopulation {
  const rng = createRng((seed ^ (mapId === 'graft' ? 0x47525031 : 0x47525032)) >>> 0);
  const names = [...NAMES];
  const npcs: Npc[] = [], places: Place[] = [], ground: Ground[] = [], blocks: Block[] = [];
  for (const camp of CAMPS[mapId]) {
    const groupId = `${mapId}-group-${camp.id}`;
    const count = rng.int(1, 3);
    places.push({ id: `survivor-camp-${camp.id}`, name: camp.name, x: camp.x, z: camp.z, w: 10, d: 8 });
    ground.push({ id: `survivor-camp-ground-${camp.id}`, x: camp.x, z: camp.z, w: 8, d: 6, color: 'sage', layer: 1 });
    blocks.push(
      { id: `survivor-camp-crate-${camp.id}`, x: camp.x + 2.2, z: camp.z + 1.2, w: 0.9, h: 0.65, d: 0.8, color: 'rust' },
      { id: `survivor-camp-fire-${camp.id}`, x: camp.x - 1.2, z: camp.z + 1.4, w: 0.65, h: 0.22, d: 0.65, color: 'terracotta' },
    );
    for (let member = 0; member < count; member++) {
      const nameIndex = rng.int(0, names.length - 1);
      const name = names.splice(nameIndex, 1)[0];
      const role = rng.pick(ROLES);
      npcs.push({
        id: `survivor-${mapId}-${camp.id}-${member + 1}`,
        name,
        role,
        x: camp.x + rng.range(-1.8, 1.8),
        z: camp.z + rng.range(-1.4, 1.4),
        rot: rng.range(-Math.PI, Math.PI),
        color: rng.pick(COLOURS),
        dialogue: [
          'We have been keeping this place going since the roads stopped being safe.',
          'If you are looking for people, there are others scattered across the district. We do not all stay in one place.',
          'A proper settlement would need somewhere safe to sleep, clean water, supplies and people who can keep things working.',
        ],
        populationOrigin: 'generated',
        groupId,
        groupName: camp.name,
        groupRole: member === 0 ? 'leader' : 'member',
        recruitmentStatus: 'unrecruited',
      });
    }
  }
  return { npcs, places, ground, blocks };
}


export const MAX_RECRUITED_SURVIVORS = 4;

/** Recruit a nearby generated survivor into the player's travelling group. */
export function recruitSurvivor(world: World, player: PlayerState, npcId: string) {
  const npc = world.npcs.find((person) => person.id === npcId);
  if (!npc || npc.populationOrigin !== 'generated') return { ok: false as const, message: 'This person cannot currently be recruited.' };
  if (npc.recruitmentStatus !== 'unrecruited') return { ok: false as const, message: npc.name + ' is not available for recruitment.' };
  if (Math.hypot(player.x - npc.x, player.z - npc.z) > 3.5) return { ok: false as const, message: 'Move closer before asking ' + npc.name + ' to join you.' };
  const recruited = world.npcs.filter((person) => person.populationOrigin === 'generated' && person.recruitmentStatus === 'recruited');
  if (recruited.length >= MAX_RECRUITED_SURVIVORS) return { ok: false as const, message: 'Your travelling group is full (' + MAX_RECRUITED_SURVIVORS + ' people). Establish a settlement before recruiting more survivors.' };
  npc.recruitmentStatus = 'recruited';
  npc.recruitmentOrder = recruited.reduce((highest, person) => Math.max(highest, person.recruitmentOrder ?? 0), 0) + 1;
  return { ok: true as const, message: npc.name + ' has joined your group. ' + (recruited.length + 1) + '/' + MAX_RECRUITED_SURVIVORS + ' travelling companions.' };
}

/** Keep recruited survivors following the player in a loose, ordered trail. */
export function updateRecruitedSurvivors(world: World, player: PlayerState, dt: number) {
  const followers = world.npcs
    .filter((npc) => npc.populationOrigin === 'generated' && npc.recruitmentStatus === 'recruited')
    .sort((a, b) => (a.recruitmentOrder ?? 0) - (b.recruitmentOrder ?? 0));
  const blend = Math.min(1, Math.max(0, dt) * 3.2);
  followers.forEach((npc, index) => {
    const distance = 1.9 + index * 1.15;
    const side = index % 2 === 0 ? 0.45 : -0.45;
    const targetX = player.x - Math.sin(player.rot) * distance + Math.cos(player.rot) * side;
    const targetZ = player.z - Math.cos(player.rot) * distance - Math.sin(player.rot) * side;
    npc.x += (targetX - npc.x) * blend;
    npc.z += (targetZ - npc.z) * blend;
    const dx = player.x - npc.x, dz = player.z - npc.z;
    if (Math.hypot(dx, dz) > 0.15) npc.rot = Math.atan2(dx, dz);
  });
}
