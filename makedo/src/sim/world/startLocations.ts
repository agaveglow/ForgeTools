import { createRng } from '../rng';
import type { WorldMapId, WorldStartLocation } from '../types';

export interface StartingSite extends WorldStartLocation { rot: number; description: string; }

export const START_PREFERENCE_PROFILES = ['resources', 'shelter', 'roads', 'infrastructure', 'people'] as const;
export type StartPreferenceProfile = typeof START_PREFERENCE_PROFILES[number];
export function isStartPreferenceId(value: string): value is `prefer-${StartPreferenceProfile}` {
  return value.startsWith('prefer-') && START_PREFERENCE_PROFILES.includes(value.slice(7) as StartPreferenceProfile);
}

const CANDIDATES: Record<WorldMapId, StartingSite[]> = {
  graft: [
    { id: 'graft-yard', name: 'Workshop yard', x: 52, z: -10, rot: Math.PI, description: 'A sheltered plot with tools, a vehicle and established infrastructure', factors: { resources: 5, shelter: 5, roads: 4, infrastructure: 5, people: 2 } },
    { id: 'graft-market-edge', name: 'Market outskirts', x: -8, z: -21, rot: 0, description: 'Close to Graft residents and trade, with fewer workshop facilities', factors: { resources: 3, shelter: 3, roads: 5, infrastructure: 2, people: 5 } },
    { id: 'graft-east-road', name: 'Eastern road', x: 150, z: 0, rot: -Math.PI / 2, description: 'An exposed roadside start with room to explore and limited nearby support', factors: { resources: 2, shelter: 1, roads: 5, infrastructure: 1, people: 1 } },
  ],
  'moorland-depot': [
    { id: 'moor-depot-yard', name: 'Depot yard', x: -13, z: 8, rot: Math.PI / 2, description: 'A sheltered service yard with workshop equipment and a repairable van', factors: { resources: 4, shelter: 5, roads: 3, infrastructure: 5, people: 3 } },
    { id: 'moor-relay-ridge', name: 'Relay compound', x: -43, z: -18, rot: Math.PI / 2, description: 'Near communications infrastructure and a small amount of local support', factors: { resources: 3, shelter: 3, roads: 2, infrastructure: 5, people: 2 } },
    { id: 'moor-wreck-yard', name: 'Wreck-yard edge', x: 55, z: -44, rot: Math.PI, description: 'Close to abandoned vehicles and salvage, but exposed and isolated', factors: { resources: 5, shelter: 1, roads: 2, infrastructure: 1, people: 1 } },
  ],
};

export function getStartingLocations(mapId: WorldMapId): StartingSite[] {
  return CANDIDATES[mapId].map((site) => ({ ...site, factors: { ...site.factors } }));
}

/** A fixed site is repeatable; generator mode chooses a balanced site deterministically from the seed. */
export function chooseStartingLocation(mapId: WorldMapId, seed: number, selectionId = 'generator'): StartingSite {
  const candidates = CANDIDATES[mapId];
  if (selectionId !== 'generator') {
    const selected = candidates.find((candidate) => candidate.id === selectionId);
    if (selected) return { ...selected, factors: { ...selected.factors } };
  }
  const rng = createRng((seed ^ (mapId === 'graft' ? 0x53544152 : 0x4d4f4f52)) >>> 0);
  const preference = isStartPreferenceId(selectionId) ? selectionId.slice(7) as StartPreferenceProfile : undefined;
  const ranked = candidates.map((candidate) => {
    const balancedScore = Object.values(candidate.factors).reduce((sum, value) => sum + value, 0);
    const preferenceScore = preference ? candidate.factors[preference] * 12 : 0;
    return { candidate, score: balancedScore + preferenceScore + rng.range(-1.5, 1.5) };
  }).sort((a, b) => b.score - a.score);
  const selected = ranked[0].candidate;
  return { ...selected, factors: { ...selected.factors } };
}
