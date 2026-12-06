// The world generator. Everything loads through here.
// In 0.1 it ignores the seed and returns the hand-built Garage Street.
// In 0.6 this is where the whole region gets generated from the seed.

import type { World } from '../types';
import { buildGarageStreet } from './garageStreet';

export function generateWorld(seed: number): World {
  return buildGarageStreet(seed);
}
