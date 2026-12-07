// Turns the sim's world data into Three.js objects. Draws only; no rules.

import * as THREE from 'three';
import { buildRig, type RigObject } from './rigView';
import type { Block, MistBank, Npc, PaletteKey, Place, Station, Terrain, Vehicle, World } from '../sim/types';
import { heightAt } from '../sim/world/terrain';
import { box, flat, gableRoof, groundPatch, hill, outlined } from './clearLine';
import { PALETTE } from './palette';
import { VOXEL_LOOK, voxelize, voxelizeStatic, voxelTerrain, VOXEL_WORLD } from './voxel';

export interface WorldView {
  root: THREE.Group;
  /** Meshes the camera should not pass through. */
  occluders: THREE.Object3D[];
  /** Roofs etc. that hide while the player is inside a place. */
  hideables: { object: THREE.Object3D; placeId: string }[];
  npcs: { npc: Npc; object: THREE.Object3D }[];
  /** Vehicles move, so the client updates these from the sim every frame. */
  vehicles: ({ vehicle: Vehicle } & RigObject)[];
  /** The mist's material, so it can dim at night. */
  mist: THREE.MeshBasicMaterial;
  /** Extras that are only for looks (mist banks, ground patches): hidden on Low graphics. */
  props: THREE.Object3D[];
}

export function buildWorldView(world: World): WorldView {
  const root = new THREE.Group();
  const occluders: THREE.Object3D[] = [];
  const hideables: WorldView['hideables'] = [];
  const npcs: WorldView['npcs'] = [];
  const vehicles: WorldView['vehicles'] = [];
  const props: THREE.Object3D[] = [];

  const terrain = terrainObject(world.terrain);
  root.add(terrain);
  occluders.push(terrain);

  // Small flat patches laid on the terrain.
  for (const g of world.ground) {
    const m = groundPatch(g.w, g.d, g.color, g.d > 0.5);
    m.position.set(g.x, heightAt(world.terrain, g.x, g.z) + 0.03 + g.layer * 0.015, g.z);
    m.rotation.y = g.rot ?? 0;
    root.add(m);
    props.push(m);
  }

  const fixed: THREE.Object3D[] = [];
  for (const b of world.blocks) {
    const obj = blockObject(b);
    root.add(obj);
    if (!b.hideWhenInside) fixed.push(obj);
    if (b.hideWhenInside) hideables.push({ object: obj, placeId: b.hideWhenInside });
    else if (b.solid !== false && b.shape !== 'hill' && b.h > 1.6) occluders.push(obj);
  }

  for (const s of world.stations) {
    const so = stationObject(s);
    so.position.y = heightAt(world.terrain, s.x, s.z);
    root.add(so);
    fixed.push(so);
  }
  for (const v of world.vehicles) {
    const vo = buildRig(v);
    root.add(vo.object);
    vehicles.push({ vehicle: v, ...vo });
  }
  for (const p of world.places) if (p.sign) root.add(signObject(p));
  for (const n of world.npcs) {
    const obj = personObject(n.color);
    obj.position.set(n.x, heightAt(world.terrain, n.x, n.z), n.z);
    obj.rotation.y = n.rot;
    root.add(obj);
    npcs.push({ npc: n, object: obj });
  }

  const mist = new THREE.MeshBasicMaterial({ color: '#F4F6F2', transparent: true, opacity: 0.32, depthWrite: false, fog: true });
  for (const m of world.mist) {
    const o = mistObject(m, mist);
    root.add(o);
    props.push(o);
  }

  if (VOXEL_LOOK) {
    // The look test: the same world, re-drawn in little cubes (see voxel.ts).
    terrain.visible = false;
    root.add(voxelTerrain(world.terrain));
    const cubes = voxelizeStatic(fixed);
    if (cubes) root.add(cubes);
    for (const h of hideables) voxelize(h.object, VOXEL_WORLD);
    for (const v of vehicles) voxelize(v.object, undefined, v.vehicle.cuts);
    for (const n of npcs) voxelize(n.object);
  }

  return { root, occluders, hideables, npcs, vehicles, mist, props };
}

/**
 * The heightmap as low-poly ground: two flat triangles per cell, grouped by colour so each
 * colour is one mesh. Faces that turn from the sun fall into the one shadow tone.
 */
function terrainObject(t: Terrain): THREE.Group {
  const g = new THREE.Group();
  const byColor = new Map<PaletteKey, number[]>();
  const n = t.res + 1;
  const h = (i: number, j: number) => t.heights[j * n + i];
  for (let j = 0; j < t.res; j++) {
    for (let i = 0; i < t.res; i++) {
      const c = t.colors[j * t.res + i];
      let list = byColor.get(c);
      if (!list) byColor.set(c, (list = []));
      const x0 = t.x0 + i * t.cell;
      const z0 = t.z0 + j * t.cell;
      const x1 = x0 + t.cell;
      const z1 = z0 + t.cell;
      const a = [x0, h(i, j), z0];
      const b = [x1, h(i + 1, j), z0];
      const cc = [x0, h(i, j + 1), z1];
      const d = [x1, h(i + 1, j + 1), z1];
      // Alternate the diagonal so the facets don't all line up.
      if ((i + j) % 2 === 0) list.push(...a, ...cc, ...b, ...b, ...cc, ...d);
      else list.push(...a, ...cc, ...d, ...a, ...d, ...b);
    }
  }
  for (const [color, pos] of byColor) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals(); // not indexed, so every facet stays flat
    g.add(new THREE.Mesh(geo, flat(color)));
  }
  return g;
}

/** A soft, flattened dome of mist. */
function mistObject(m: MistBank, mat: THREE.MeshBasicMaterial): THREE.Mesh {
  const geo = new THREE.SphereGeometry(1, 14, 6);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.set(m.r, m.h, m.r);
  mesh.position.set(m.x, m.y, m.z);
  mesh.raycast = () => {};
  mesh.renderOrder = 5;
  return mesh;
}

function blockObject(b: Block): THREE.Object3D {
  const g = new THREE.Group();
  g.position.set(b.x, b.y ?? 0, b.z);
  g.rotation.order = 'YXZ';
  g.rotation.y = b.rot ?? 0;
  g.rotation.x = b.pitch ?? 0;
  if (b.shape === 'hill') {
    g.add(hill(b.w, b.h, b.d, b.color));
    return g;
  }
  g.add(box(b.w, b.h, b.d, b.color));
  if (b.roof === 'gable') {
    const roof = gableRoof(b.w + 0.5, Math.min(3, b.d * 0.32), b.d + 0.6, b.roofColor ?? 'slate');
    roof.position.y = b.h;
    g.add(roof);
    // Chimney stack.
    const ch = box(0.8, 1.6, 0.8, b.color);
    ch.position.set(b.w / 2 - 0.9, b.h + 0.6, 0);
    g.add(ch);
  } else if (b.roof === 'flat') {
    const lip = box(b.w + 0.3, 0.3, b.d + 0.3, b.roofColor ?? 'slate');
    lip.position.y = b.h;
    g.add(lip);
  }
  return g;
}

function stationObject(s: Station): THREE.Object3D {
  const g = new THREE.Group();
  g.position.set(s.x, 0, s.z);
  g.rotation.y = s.rot;
  const add = (m: THREE.Object3D, x: number, y: number, z: number) => {
    m.position.set(x, y, z);
    g.add(m);
  };
  switch (s.kind) {
    case 'lift':
      for (const side of [-1, 1]) {
        add(box(0.45, 3.6, 0.45, 'teal'), side * 1.7, 0, 0);
        add(box(0.8, 0.08, 0.8, 'slate'), side * 1.7, 0, 0);
        // Swing arms, folded along the car's length.
        add(box(0.18, 0.14, 1.6, 'terracotta'), side * 1.35, 0.35, 0.8);
        add(box(0.18, 0.14, 1.6, 'terracotta'), side * 1.35, 0.35, -0.8);
      }
      add(box(3.85, 0.25, 0.3, 'teal'), 0, 3.6, 0); // top beam
      add(box(0.3, 0.3, 0.3, 'sand'), 1.7, 1.2, 0.3); // control box
      break;
    case 'workbench':
      add(box(2.6, 0.85, 0.75, 'slate'), 0, 0, 0);
      add(box(2.7, 0.08, 0.85, 'sand'), 0, 0.85, 0);
      add(box(0.35, 0.25, 0.3, 'ink'), -0.9, 0.93, 0); // vice
      break;
    case 'toolWall': {
      add(box(2.6, 1.3, 0.06, 'sage'), 0, 1.15, 0);
      // Tool silhouettes.
      const tools: [number, number, number, number][] = [
        [-1.0, 1.5, 0.08, 0.6], [-0.75, 1.55, 0.08, 0.5], [-0.5, 1.45, 0.1, 0.7],
        [-0.1, 1.6, 0.5, 0.08], [-0.1, 1.35, 0.6, 0.08], [0.45, 1.4, 0.12, 0.65],
        [0.75, 1.5, 0.22, 0.22], [1.0, 1.45, 0.1, 0.55],
      ];
      for (const [x, y, w, h] of tools) add(box(w, h, 0.05, 'ink'), x, y, 0.06);
      break;
    }
    case 'partsShelf':
      for (const x of [-1.05, 1.05]) add(box(0.08, 2.2, 0.6, 'slate'), x, 0, 0);
      for (const y of [0.3, 1.0, 1.7]) {
        add(box(2.2, 0.06, 0.6, 'slate'), 0, y, 0);
        add(box(0.5, 0.4, 0.45, y > 1 ? 'terracotta' : 'sand'), -0.6, y + 0.06, 0);
        add(box(0.4, 0.3, 0.4, 'sand'), 0.1, y + 0.06, 0);
        add(box(0.35, 0.45, 0.4, 'teal'), 0.7, y + 0.06, 0);
      }
      break;
  }
  return g;
}


/** A simple standing person: body, head, legs. Faces +Z. */
export function personObject(jacket: PaletteKey | string): THREE.Group {
  const g = new THREE.Group();
  const legs = box(0.42, 0.85, 0.26, 'ink');
  g.add(legs);
  const torsoGeo = new THREE.CylinderGeometry(0.24, 0.27, 0.7, 6);
  torsoGeo.translate(0, 0.35, 0);
  const torso = outlined(torsoGeo, jacket);
  torso.position.y = 0.85;
  g.add(torso);
  const head = outlined(new THREE.IcosahedronGeometry(0.17, 0), 'sand');
  head.position.y = 1.72;
  g.add(head);
  // A nose-ish marker so you can tell which way someone faces.
  const peak = box(0.18, 0.05, 0.14, 'ink');
  peak.position.set(0, 1.8, 0.14);
  g.add(peak);
  return g;
}

function signObject(p: Place): THREE.Object3D {
  const s = p.sign!;
  const h = Math.max(0.6, Math.min(1.2, s.w * 0.14));
  const tex = signTexture(p.name.toUpperCase(), s.w / h);
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  const geo = new THREE.PlaneGeometry(s.w, h);
  const mesh = new THREE.Mesh(geo, mat);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: PALETTE.ink }));
  mesh.add(edges);
  mesh.position.set(s.x, s.y, s.z);
  mesh.rotation.y = s.rot;
  return mesh;
}

function signTexture(text: string, aspect: number): THREE.CanvasTexture {
  const H = 128;
  const W = Math.round(H * aspect);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = PALETTE.sand;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, W - 16, H - 16);
  ctx.fillStyle = PALETTE.ink;
  let size = 64;
  ctx.font = `700 ${size}px "Josefin Sans", sans-serif`;
  while (ctx.measureText(text).width > W - 40 && size > 20) {
    size -= 2;
    ctx.font = `700 ${size}px "Josefin Sans", sans-serif`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, W / 2, H / 2 + size * 0.08);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
