// Physics for vehicles, using the Rapier engine.
// The ground is flat in 0.1, so bodies only slide and turn on the ground plane:
// no gravity, no tipping. Every static obstacle is a tall box; every vehicle is a box.
// Towing (a rope joint between two bodies) slots in here later.

import RAPIER from '@dimforge/rapier3d-compat';
import type { Box } from './collision';
import { rigStats } from './rig';
import type { Block, Vehicle, World } from './types';
import { constructionCollisionParts } from './construction';

let ready: Promise<void> | undefined;

/** Load the physics engine (it's WebAssembly). Call once before making a Physics. */
export function initPhysics(): Promise<void> {
  ready ??= RAPIER.init();
  return ready;
}

const yawQuat = (rot: number) => ({ x: 0, y: Math.sin(rot / 2), z: 0, w: Math.cos(rot / 2) });

export class Physics {
  readonly world: RAPIER.World;
  readonly bodies = new Map<string, RAPIER.RigidBody>();
  private readonly constructionBodies = new Map<string, RAPIER.RigidBody>();

  constructor(world: World, statics: Box[], dt: number) {
    this.world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    this.world.timestep = dt;

    for (const b of statics) this.addStatic(b);

    // Invisible walls around the edge of the map.
    const { minX, maxX, minZ, maxZ } = world.bounds;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const w = maxX - minX;
    const d = maxZ - minZ;
    this.addStatic({ x: minX - 1, z: cz, hw: 1, hd: d / 2 + 2, rot: 0 });
    this.addStatic({ x: maxX + 1, z: cz, hw: 1, hd: d / 2 + 2, rot: 0 });
    this.addStatic({ x: cx, z: minZ - 1, hw: w / 2 + 2, hd: 1, rot: 0 });
    this.addStatic({ x: cx, z: maxZ + 1, hw: w / 2 + 2, hd: 1, rot: 0 });

    for (const v of world.vehicles) this.addVehicle(v);
  }

  private addStatic(b: Box) {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(b.x, 1, b.z).setRotation(yawQuat(b.rot)),
    );
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(b.hw, 1, b.hd).setFriction(0.3), body);
  }

  addConstructionBlock(block: Block) {
    this.removeConstructionBlock(block.id);
    const parts = constructionCollisionParts(block);
    if (!parts.length) return;
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(block.x, (block.y ?? 0) + block.h / 2, block.z).setRotation(yawQuat(block.rot ?? 0)),
    );
    for (const part of parts) {
      this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(part.w / 2, part.h / 2, part.d / 2)
          .setTranslation(part.x, part.y - block.h / 2, part.z)
          .setFriction(0.3),
        body,
      );
    }
    this.constructionBodies.set(block.id, body);
  }

  removeConstructionBlock(id: string) {
    const body = this.constructionBodies.get(id);
    if (!body) return;
    this.world.removeRigidBody(body);
    this.constructionBodies.delete(id);
  }

  private addVehicle(v: Vehicle) {
    const m = rigStats(v);
    const desc = v.wreck ? RAPIER.RigidBodyDesc.fixed() : RAPIER.RigidBodyDesc.dynamic();
    desc
      .setTranslation(v.x, 1, v.z)
      .setRotation(yawQuat(v.rot))
      .enabledTranslations(true, false, true)
      .enabledRotations(false, true, false)
      .setCanSleep(true)
      .setCcdEnabled(true);
    const body = this.world.createRigidBody(desc);
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(m.width / 2, 1, m.length / 2).setMass(m.mass).setFriction(0.25).setRestitution(0.15),
      body,
    );
    this.bodies.set(v.id, body);
  }

  private rope?: RAPIER.ImpulseJoint;

  /**
   * Tie a rope between two vehicles: from a point on the first to a point on the second
   * (each in that vehicle's own space). A rope only stops them getting further apart.
   */
  addRope(a: string, anchorA: { x: number; z: number }, b: string, anchorB: { x: number; z: number }, length: number) {
    this.removeRope();
    const ba = this.bodies.get(a)!;
    const bb = this.bodies.get(b)!;
    const data = RAPIER.JointData.rope(length, { x: anchorA.x, y: 0, z: anchorA.z }, { x: anchorB.x, y: 0, z: anchorB.z });
    this.rope = this.world.createImpulseJoint(data, ba, bb, true);
    // The two vehicles can still bump each other.
    this.rope.setContactsEnabled(true);
  }

  removeRope() {
    if (this.rope) this.world.removeImpulseJoint(this.rope, true);
    this.rope = undefined;
  }

  step() {
    this.world.step();
  }
}

/** Heading (yaw) of a body, radians. */
export function bodyYaw(body: RAPIER.RigidBody): number {
  const q = body.rotation();
  return 2 * Math.atan2(q.y, q.w);
}
