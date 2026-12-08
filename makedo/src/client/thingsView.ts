// Draws loose things on the ground (salvaged parts, scrap, timber), the junk heaps,
// and whatever you're holding. Placeholder shapes; draws only, no rules.

import * as THREE from 'three';
import { isModuleId, isPartId } from '../sim/data/items';
import { MODULES, PARTS, type WheelDef } from '../sim/data/modules';
import { componentAssemblyPosition } from '../sim/building';
import type { Sim } from '../sim/sim';
import type { CarriedItem, Heap } from '../sim/types';
import { box, outlined } from './clearLine';
import { VOXEL_LOOK, voxelize } from './voxel';

/** In the voxel look test, things are drawn in cubes too. */
const look = (o: THREE.Object3D) => (VOXEL_LOOK ? voxelize(o) : o);

/** A placeholder model for one thing, lying on the ground (its bottom at y = 0). */
export function thingObject(t: CarriedItem): THREE.Object3D {
  const g = new THREE.Group();
  const add = (o: THREE.Object3D, x = 0, y = 0, z = 0) => {
    o.position.set(x, y, z);
    g.add(o);
    return o;
  };
  if (isModuleId(t.def)) {
    const m = MODULES[t.def];
    if (m.slot === 'wheel') {
      const w = m as WheelDef;
      // A wheel lying flat.
      const tyre = new THREE.CylinderGeometry(w.radius, w.radius, w.width, 10);
      tyre.translate(0, w.width / 2, 0);
      add(outlined(tyre, 'ink'));
      const hub = new THREE.CylinderGeometry(w.radius * 0.55, w.radius * 0.55, w.width + 0.02, 8);
      hub.translate(0, w.width / 2, 0);
      add(outlined(hub, w.hub));
    } else {
      add(box(1.2, 0.5, 1.0, t.paint ?? 'slate'));
    }
    return g;
  }
  if (isPartId(t.def)) {
    switch (PARTS[t.def].slot) {
      case 'battery': {
        const big = t.def === 'truckBattery';
        add(box(big ? 0.5 : 0.32, 0.22, big ? 0.24 : 0.18, 'ink'));
        add(box(0.05, 0.05, 0.05, 'terracotta'), big ? 0.18 : 0.1, 0.22, 0);
        add(box(0.05, 0.05, 0.05, 'slate'), big ? -0.18 : -0.1, 0.22, 0);
        break;
      }
      case 'exhaust': {
        const pipe = new THREE.CylinderGeometry(0.06, 0.06, 1.4, 6);
        pipe.rotateX(Math.PI / 2);
        pipe.translate(0, 0.06, 0);
        add(outlined(pipe, t.holed ? 'rust' : 'slate'));
        add(box(0.22, 0.18, 0.5, t.holed ? 'rust' : 'slate'), 0, 0, 0.2); // silencer box
        break;
      }
      case 'caliper':
        add(box(0.18, 0.14, 0.12, t.seized ? 'rust' : 'terracotta'));
        break;
      case 'alternator':
        add(box(0.34, 0.22, 0.22, 'slate'));
        add(outlined(new THREE.CylinderGeometry(0.1, 0.1, 0.28, 8), 'slate'), 0, 0.18, 0);
        break;
      case 'brakePads':
        add(box(0.16, 0.03, 0.08, 'slate'));
        add(box(0.16, 0.03, 0.08, 'slate'), 0, 0.04, 0);
        break;
    }
    return g;
  }
  switch (t.def) {
    case 'scrapBundle':
      add(box(0.6, 0.22, 0.4, 'rust'));
      add(box(0.62, 0.06, 0.06, 'slate'), 0, 0.12, 0); // wire tie
      break;
    case 'timber':
      for (let i = 0; i < 3; i++) add(box(1.2, 0.05, 0.14, 'sand'), 0, i * 0.055, (i - 1) * 0.04);
      break;
    case 'strap':
      add(box(0.5, 0.02, 0.06, 'ink'));
      break;
    case 'fuelCan':
      add(box(0.32, 0.42, 0.18, 'terracotta'));
      break;
    case 'foodCrate':
      add(box(0.45, 0.3, 0.35, 'sage'));
      break;
    case 'buzzWelder':
      add(box(0.45, 0.35, 0.3, 'terracotta'));
      add(box(0.3, 0.06, 0.06, 'ink'), 0, 0.38, 0); // carry handle
      add(box(0.06, 0.04, 0.5, 'ink'), 0.18, 0.02, 0.35); // lead and clamp
      break;
    default:
      add(box(0.3, 0.1, 0.15, 'slate'));
  }
  return g;
}

/** A junk heap, smaller the more you've pulled out of it. */
function heapObject(h: Heap): THREE.Object3D {
  const g = new THREE.Group();
  g.rotation.y = h.rot;
  const n = Math.max(0, h.left);
  const add = (o: THREE.Object3D, x: number, y: number, z: number, r = 0) => {
    o.position.set(x, y, z);
    o.rotation.y = r;
    g.add(o);
  };
  if (h.kind === 'scrap') {
    const colors = ['rust', 'slate', 'rust', 'ink', 'rust', 'slate'] as const;
    for (let i = 0; i < n; i++) add(box(0.9 + (i % 3) * 0.3, 0.35, 0.6, colors[i]), Math.sin(i * 2.1) * 0.6, i * 0.18, Math.cos(i * 1.7) * 0.5, i * 0.7);
  } else if (h.kind === 'pallets') {
    for (let i = 0; i < n; i++) add(box(1.2, 0.14, 1.0, 'sand'), 0, i * 0.15, 0, i * 0.08);
  } else {
    for (let i = 0; i < n; i++) {
      const seat = new THREE.Group();
      seat.add(box(0.5, 0.15, 0.5, i % 2 ? 'teal' : 'ink'));
      const back = box(0.5, 0.55, 0.12, i % 2 ? 'teal' : 'ink');
      back.position.z = -0.22;
      seat.add(back);
      add(seat, (i % 3) * 0.55 - 0.55, Math.floor(i / 3) * 0.6, (i % 2) * 0.3, i * 0.9);
    }
  }
  return g;
}

const corner = new THREE.Vector3();
/**
 * Models have their bottom at y = 0. Turned onto a side, part of one would dip below the
 * ground: this is how far to lift it so its lowest corner just touches.
 */
function lowestCorner(o: THREE.Object3D): number {
  let box = o.userData.box as THREE.Box3 | undefined;
  if (!box) {
    // Measured once, unturned.
    const r = o.rotation.clone();
    o.rotation.set(0, 0, 0);
    o.position.set(0, 0, 0);
    o.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(o, false);
    o.userData.box = box;
    o.rotation.copy(r);
  }
  const q = new THREE.Quaternion().setFromEuler(o.rotation);
  let low = Infinity;
  for (let i = 0; i < 8; i++) {
    corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyQuaternion(q);
    low = Math.min(low, corner.y);
  }
  return -low;
}

export class ThingsView {
  private pieces = new Map<string, THREE.Object3D>();
  private assemblies = new Map<string, { rev: number; obj: THREE.Group }>();
  private heaps = new Map<string, { left: number; obj: THREE.Object3D }>();
  private handsObj?: THREE.Object3D;
  private handsThing?: CarriedItem;

  constructor(
    private sim: Sim,
    private scene: THREE.Scene,
  ) {}

  /** Bring the drawn things in line with the sim. */
  update(player: THREE.Object3D) {
    const world = this.sim.state.world;
    const live = new Set<string>();
    for (const pc of world.pieces) {
      live.add(pc.id);
      let o = this.pieces.get(pc.id);
      if (!o) {
        o = look(thingObject(pc.thing));
        o.rotation.order = 'YXZ';
        this.scene.add(o);
        this.pieces.set(pc.id, o);
      }
      // Follow the sim: flying and tumbling, or lying where it settled.
      o.rotation.set(pc.tilt?.[0] ?? 0, pc.rot, pc.tilt?.[1] ?? 0);
      o.position.set(pc.x, (pc.y ?? this.sim.groundY(pc.x, pc.z)) + lowestCorner(o), pc.z);
    }
    for (const [id, o] of this.pieces) {
      if (live.has(id)) continue;
      this.scene.remove(o);
      this.pieces.delete(id);
    }

    // Player-built assemblies are composed from the same loose-piece models. Rebuild only
    // when the simulation increments the assembly revision.
    const liveAssemblies = new Set<string>();
    for (const assembly of world.assemblies) {
      liveAssemblies.add(assembly.id);
      const current = this.assemblies.get(assembly.id);
      if (current) {
        current.obj.position.set(assembly.x, assembly.y, assembly.z);
        current.obj.rotation.y = assembly.rot;
      }
      if (current?.rev === assembly.rev) continue;
      if (current) this.scene.remove(current.obj);
      const root = new THREE.Group();
      root.position.set(assembly.x, assembly.y, assembly.z);
      root.rotation.y = assembly.rot;
      for (const component of assembly.components) {
        const object = look(thingObject(component.thing));
        object.rotation.order = 'YXZ';
        object.rotation.set(component.tilt?.[0] ?? 0, component.rot, component.tilt?.[1] ?? 0);
        const local = componentAssemblyPosition(assembly, component);
        object.position.set(local.x, local.y + lowestCorner(object), local.z);
        object.rotation.y = local.rot;
        root.add(object);
      }
      const componentById = new Map(assembly.components.map((component) => [component.id, component]));
      for (const connection of assembly.connections) {
        const a = componentById.get(connection.a);
        const b = componentById.get(connection.b);
        if (!a || !b) continue;
        const aLocal = componentAssemblyPosition(assembly, a);
        const bLocal = componentAssemblyPosition(assembly, b);
        const start = new THREE.Vector3(aLocal.x, aLocal.y + 0.2, aLocal.z);
        const end = new THREE.Vector3(bLocal.x, bLocal.y + 0.2, bLocal.z);
        const colour = connection.method === 'weld' ? 0x9b6347 : 0x66727a;
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([start, end]),
          new THREE.LineBasicMaterial({ color: colour }),
        );
        root.add(line);
        const marker = box(0.08, 0.08, 0.08, connection.method === 'weld' ? 'rust' : 'slate');
        marker.position.copy(start).add(end).multiplyScalar(0.5);
        root.add(marker);
      }
      this.scene.add(root);
      this.assemblies.set(assembly.id, { rev: assembly.rev, obj: root });
    }
    for (const [id, current] of this.assemblies) {
      if (liveAssemblies.has(id)) continue;
      this.scene.remove(current.obj);
      this.assemblies.delete(id);
    }

    for (const h of world.heaps) {
      const cur = this.heaps.get(h.id);
      if (cur && cur.left === h.left) continue;
      if (cur) this.scene.remove(cur.obj);
      const obj = look(heapObject(h));
      obj.position.set(h.x, this.sim.groundY(h.x, h.z), h.z);
      this.scene.add(obj);
      this.heaps.set(h.id, { left: h.left, obj });
    }

    // Whatever's in your hands, held out in front at waist height.
    const hands = this.sim.player().hands;
    if (hands !== this.handsThing) {
      if (this.handsObj) player.remove(this.handsObj);
      this.handsObj = undefined;
      this.handsThing = hands;
      if (hands) {
        this.handsObj = look(thingObject(hands));
        this.handsObj.position.set(0, 0.85, 0.45);
        if (isModuleId(hands.def)) this.handsObj.rotation.x = Math.PI / 2; // a wheel, held upright
        player.add(this.handsObj);
      }
    }
  }
}
