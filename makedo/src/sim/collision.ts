// Simple ground collision for walking: the player is a circle, obstacles are
// (possibly rotated) boxes. Vehicles use the physics engine instead (physics.ts).

import { STATIONS } from './data/stations';
import { rigStats } from './rig';
import type { Vehicle, World } from './types';
import { constructionCollisionParts, constructionKindFromId } from './construction';

export interface Box {
  x: number;
  z: number;
  /** Half sizes. */
  hw: number;
  hd: number;
  rot: number;
}

const HEAD_HEIGHT = 1.8;

/** Every box that never moves: walls, buildings, stations. */
export function buildStaticColliders(world: World): Box[] {
  const boxes: Box[] = [];
  for (const b of world.blocks) {
    if (b.solid === false || b.shape === 'hill') continue;
    if ((b.y ?? 0) > HEAD_HEIGHT) continue;
    if (constructionKindFromId(b.id)) {
      const cos = Math.cos(b.rot ?? 0), sin = Math.sin(b.rot ?? 0);
      for (const part of constructionCollisionParts(b)) {
        if ((b.y ?? 0) + part.y - part.h / 2 > HEAD_HEIGHT) continue;
        boxes.push({
          x: b.x + part.x * cos + part.z * sin,
          z: b.z - part.x * sin + part.z * cos,
          hw: part.w / 2, hd: part.d / 2, rot: b.rot ?? 0,
        });
      }
      continue;
    }
    boxes.push({ x: b.x, z: b.z, hw: b.w / 2, hd: b.d / 2, rot: b.rot ?? 0 });
  }
  for (const s of world.stations) {
    const cos = Math.cos(s.rot);
    const sin = Math.sin(s.rot);
    for (const c of STATIONS[s.kind].colliders) {
      // Rotate the collider's local offset into world space.
      boxes.push({
        x: s.x + c.x * cos + c.z * sin,
        z: s.z - c.x * sin + c.z * cos,
        hw: c.w / 2,
        hd: c.d / 2,
        rot: s.rot,
      });
    }
  }
  return boxes;
}

export function vehicleBox(v: Vehicle): Box {
  const m = rigStats(v);
  return { x: v.x, z: v.z, hw: m.width / 2, hd: m.length / 2, rot: v.rot };
}

/** A point in a box's local space (local +Z is the box's forward). */
function toLocal(x: number, z: number, b: Box) {
  const dx = x - b.x;
  const dz = z - b.z;
  const cos = Math.cos(b.rot);
  const sin = Math.sin(b.rot);
  return { lx: dx * cos - dz * sin, lz: dx * sin + dz * cos, cos, sin };
}

/** Distance from a point to the edge of a box (0 if inside). */
export function distanceToBox(x: number, z: number, b: Box): number {
  const { lx, lz } = toLocal(x, z, b);
  const px = Math.max(0, Math.abs(lx) - b.hw);
  const pz = Math.max(0, Math.abs(lz) - b.hd);
  return Math.hypot(px, pz);
}

/** Push a circle out of any boxes it overlaps. Returns the corrected position. */
export function resolveCircle(x: number, z: number, r: number, boxes: Box[]): { x: number; z: number } {
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const b of boxes) {
      // Quick reject using a bounding radius.
      const reach = Math.max(b.hw, b.hd) * 1.42 + r;
      const dx = x - b.x;
      const dz = z - b.z;
      if (dx * dx + dz * dz > reach * reach) continue;

      const { lx, lz, cos, sin } = toLocal(x, z, b);
      const cx = Math.max(-b.hw, Math.min(b.hw, lx));
      const cz = Math.max(-b.hd, Math.min(b.hd, lz));
      const px = lx - cx;
      const pz = lz - cz;
      const dist2 = px * px + pz * pz;
      if (dist2 >= r * r) continue;

      let nlx: number;
      let nlz: number;
      if (dist2 > 1e-8) {
        const dist = Math.sqrt(dist2);
        nlx = cx + (px / dist) * r;
        nlz = cz + (pz / dist) * r;
      } else {
        // Centre is inside the box: push out along the shallowest side.
        const ox = b.hw - Math.abs(lx);
        const oz = b.hd - Math.abs(lz);
        if (ox < oz) {
          nlx = Math.sign(lx || 1) * (b.hw + r);
          nlz = lz;
        } else {
          nlx = lx;
          nlz = Math.sign(lz || 1) * (b.hd + r);
        }
      }
      // Back to world space.
      x = b.x + nlx * cos + nlz * sin;
      z = b.z - nlx * sin + nlz * cos;
      moved = true;
    }
    if (!moved) break;
  }
  return { x, z };
}
