// The world generator. Everything loads through here.
// In 0.1 it ignores the seed and returns the hand-made hollow.
// In 0.7 this is where the whole region gets generated from the seed.

import type { World } from '../types';
import { buildHollow } from './hollow';

export function generateWorld(seed: number): World {
  return buildHollow(seed);
}
