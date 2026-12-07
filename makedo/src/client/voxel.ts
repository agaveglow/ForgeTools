// A look test: "3D pixel art", in the spirit of Teardown and Shadows of Doubt.
// Switch it on with ?look=voxel in the address. Nothing about the rules changes:
// this only re-draws the same models out of little cubes.
//
// How it works: every model in the game is built from simple solid shapes (boxes,
// cylinders, domes). We lay a grid of cubes over a model, keep every cube whose centre
// is inside one of its shapes, and draw only the cube faces you can see. The ground is
// rebuilt as columns of cubes from the heightmap. The originals stay (hidden) so the
// camera still bumps into walls the same way.

import * as THREE from 'three';
import { shared } from './clearLine';
import { PALETTE } from './palette';
import type { Terrain } from '../sim/types';
import { heightAt } from '../sim/world/terrain';

export const VOXEL_LOOK = new URLSearchParams(location.search).get('look') === 'voxel';

/** Cube sizes, metres: small things (rigs, people, parts) and the world's fixed things. */
export const VOXEL_SMALL = 0.125;
export const VOXEL_WORLD = 0.25;

const vertex = /* glsl */ `
  attribute vec3 color;
  uniform vec3 uSunDir;
  uniform float uShadow;
  varying vec3 vColor;
  varying float vDepth;
  void main() {
    // Same light as the rest of the game: faces turned from the sun take the one shadow tone.
    vec3 n = normalize(mat3(modelMatrix) * normal);
    float lit = step(0.08, dot(n, uSunDir));
    vColor = color * mix(uShadow, 1.0, lit);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const fragment = /* glsl */ `
  uniform vec3 uTint;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  varying vec3 vColor;
  varying float vDepth;
  void main() {
    vec3 c = vColor * uTint;
    float f = smoothstep(uFogNear, uFogFar, vDepth);
    gl_FragColor = vec4(mix(c, uFogColor, f), 1.0);
    #include <colorspace_fragment>
  }
`;

/** One material for every cube: colour per corner, time-of-day tint and mist shared with the rest. */
export const voxelMaterial = new THREE.ShaderMaterial({
  uniforms: { uTint: shared.uTint, uSunDir: shared.uSunDir, uShadow: shared.uShadow, uFogColor: shared.uFogColor, uFogNear: shared.uFogNear, uFogFar: shared.uFogFar },
  vertexShader: vertex,
  fragmentShader: fragment,
});

// Each face of a cube is shaded once, like pixel art: tops brightest, then the sides, undersides darkest.
const FACES: { n: [number, number, number]; shade: number; corners: [number, number, number][] }[] = [
  { n: [0, 1, 0], shade: 1.0, corners: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
  { n: [0, -1, 0], shade: 0.55, corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [1, 0, 0], shade: 0.84, corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { n: [-1, 0, 0], shade: 0.72, corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { n: [0, 0, 1], shade: 0.92, corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { n: [0, 0, -1], shade: 0.66, corners: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
];

/** A steady little wobble per cube, so flat colours read like hand-placed pixels. */
function jitter(i: number, j: number, k: number) {
  let h = (i * 374761393 + j * 668265263 + k * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return 0.93 + (((h ^ (h >>> 16)) >>> 0) % 1000) / 1000 * 0.12;
}

/** Collects cube faces and turns them into one mesh. */
class FaceBuilder {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  idx: number[] = [];
  /** Add one face of the cube whose low corner is (x, y, z), sized sx × sy × sz. */
  face(f: (typeof FACES)[number], x: number, y: number, z: number, sx: number, sy: number, sz: number, c: THREE.Color, tone: number, ao?: number[]) {
    const base = this.pos.length / 3;
    f.corners.forEach(([a, b, d], ci) => {
      const k = f.shade * tone * (ao ? ao[ci] : 1);
      this.pos.push(x + a * sx, y + b * sy, z + d * sz);
      this.nor.push(...f.n);
      this.col.push(c.r * k, c.g * k, c.b * k);
    });
    // Split the quad along the brighter diagonal so the corner shading blends evenly.
    if (ao && ao[0] + ao[2] < ao[1] + ao[3]) this.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
    else this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  mesh(): THREE.Mesh {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    geo.setIndex(this.idx);
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, voxelMaterial);
    m.raycast = () => {}; // the hidden originals do the camera bumping
    m.userData.voxel = true;
    return m;
  }
}

const KEY = 4096;
const pack = (i: number, j: number, k: number) => ((i + KEY) * 8192 + (j + KEY)) * 8192 + (k + KEY);

/** The colour a Clear Line mesh is drawn in, or undefined for things that aren't solid models (signs, mist). */
function meshColor(m: THREE.Mesh): THREE.Color | undefined {
  const mat = m.material as THREE.ShaderMaterial;
  const c = mat?.uniforms?.uColor?.value;
  return c instanceof THREE.Color ? c : undefined;
}

/**
 * Build cubes for every solid mesh under `obj`, in `frame`'s space (obj itself, or the
 * world). Hides the original meshes and outlines. Returns the cube mesh.
 */
function cubesFor(obj: THREE.Object3D, size: number, frame: THREE.Matrix4): THREE.Mesh | undefined {
  obj.updateMatrixWorld(true);
  const cells = new Map<number, THREE.Color>();
  const p = new THREE.Vector3();
  const tri = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const meshes: THREE.Mesh[] = [];
  obj.traverse((o) => {
    if (o.userData.voxel) return;
    if ((o as THREE.LineSegments).isLineSegments) o.visible = false;
    if ((o as THREE.Mesh).isMesh && meshColor(o as THREE.Mesh)) meshes.push(o as THREE.Mesh);
  });
  // Thin parts (a fence sheet, brake pads) are fattened up to at least one cube.
  const tol = size * 0.4;
  for (const mesh of meshes) {
    const color = meshColor(mesh)!;
    mesh.visible = false;
    const m = new THREE.Matrix4().multiplyMatrices(frame, mesh.matrixWorld);
    const geo = mesh.geometry;
    const pa = geo.getAttribute('position');
    const index = geo.getIndex();
    const nTri = index ? index.count / 3 : pa.count / 3;
    // Every shape is convex, so "inside" means behind all of its faces.
    const planes: THREE.Plane[] = [];
    const box = new THREE.Box3();
    for (let t = 0; t < nTri; t++) {
      for (let v = 0; v < 3; v++) {
        const vi = index ? index.getX(t * 3 + v) : t * 3 + v;
        tri[v].fromBufferAttribute(pa, vi).applyMatrix4(m);
        box.expandByPoint(tri[v]);
      }
      const pl = new THREE.Plane().setFromCoplanarPoints(tri[0], tri[1], tri[2]);
      if (!Number.isFinite(pl.constant) || pl.normal.lengthSq() < 0.5) continue;
      if (!planes.some((q) => q.normal.dot(pl.normal) > 0.9999 && Math.abs(q.constant - pl.constant) < 1e-4)) planes.push(pl);
    }
    // An open shape (a flat patch) has its planes facing one way only: treat it as a thin slab.
    const i0 = Math.floor((box.min.x - tol) / size);
    const i1 = Math.floor((box.max.x + tol) / size);
    const j0 = Math.floor((box.min.y - tol) / size);
    const j1 = Math.floor((box.max.y + tol) / size);
    const k0 = Math.floor((box.min.z - tol) / size);
    const k1 = Math.floor((box.max.z + tol) / size);
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++)
        for (let k = k0; k <= k1; k++) {
          p.set((i + 0.5) * size, (j + 0.5) * size, (k + 0.5) * size);
          let inside = true;
          for (const pl of planes) {
            if (pl.distanceToPoint(p) > tol) {
              inside = false;
              break;
            }
          }
          if (inside) cells.set(pack(i, j, k), color);
        }
  }
  if (!cells.size) return undefined;
  const fb = new FaceBuilder();
  const step = [
    [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1],
  ];
  for (const [key, color] of cells) {
    const k = (key % 8192) - KEY;
    const j = (Math.floor(key / 8192) % 8192) - KEY;
    const i = Math.floor(key / 8192 / 8192) - KEY;
    const tone = jitter(i, j, k);
    FACES.forEach((f, fi) => {
      const [di, dj, dk] = step[fi];
      if (cells.has(pack(i + di, j + dj, k + dk))) return;
      // Corner shading: a corner tucked against other cubes gets darker (ambient occlusion).
      const ao = f.corners.map(([a, b, d]) => {
        // The two directions along the face that lead to this corner.
        const along = [[a * 2 - 1, 0, 0], [0, b * 2 - 1, 0], [0, 0, d * 2 - 1]].filter((_, ax) => [di, dj, dk][ax] === 0);
        const [u, v] = along;
        const has = (o: number[]) => cells.has(pack(i + di + o[0], j + dj + o[1], k + dk + o[2]));
        const s1 = has(u);
        const s2 = has(v);
        const c = has([u[0] + v[0], u[1] + v[1], u[2] + v[2]]);
        const occ = s1 && s2 ? 3 : Number(s1) + Number(s2) + Number(c);
        return [1, 0.86, 0.74, 0.62][occ];
      });
      fb.face(f, i * size, j * size, k * size, size, size, size, color, tone, ao);
    });
  }
  return fb.mesh();
}

/** Re-draw one model (a rig, a person, a part) in cubes, attached to it so it moves with it. */
export function voxelize(obj: THREE.Object3D, size = VOXEL_SMALL): THREE.Object3D {
  // Work in the model's own space, so the cubes ride along as it moves and turns.
  const saved = obj.matrixWorld.clone();
  obj.updateMatrixWorld(true);
  const frame = obj.matrixWorld.clone().invert();
  const cubes = cubesFor(obj, size, frame);
  obj.matrixWorld.copy(saved);
  if (cubes) obj.add(cubes);
  return obj;
}

/** Re-draw many fixed things (walls, the tor, the lean-to) as one mesh, in world space. */
export function voxelizeStatic(objects: THREE.Object3D[], size = VOXEL_WORLD): THREE.Mesh | undefined {
  const group = new THREE.Group();
  const parents = objects.map((o) => o.parent);
  for (const o of objects) group.add(o);
  const cubes = cubesFor(group, size, new THREE.Matrix4());
  objects.forEach((o, i) => parents[i]?.add(o));
  return cubes;
}

/**
 * The ground as columns of cubes: small ones round the junkland where you play,
 * bigger ones further out, and the biggest far off in the mist.
 */
export function voxelTerrain(t: Terrain): THREE.Group {
  const g = new THREE.Group();
  const near = { half: 64, size: 0.5 };
  const far = { size: 2 };
  const minX = t.x0;
  const maxX = t.x0 + t.cell * t.res;
  const colorAt = (x: number, z: number) => {
    const i = Math.max(0, Math.min(t.res - 1, Math.floor((x - t.x0) / t.cell)));
    const j = Math.max(0, Math.min(t.res - 1, Math.floor((z - t.z0) / t.cell)));
    return new THREE.Color(PALETTE[t.colors[j * t.res + i]]);
  };
  const layer = (size: number, x0: number, x1: number, skip?: (x: number, z: number) => boolean, skirt = 0) => {
    const fb = new FaceBuilder();
    const n = Math.round((x1 - x0) / size);
    const top = (a: number, b: number) => Math.round(heightAt(t, x0 + (a + 0.5) * size, x0 + (b + 0.5) * size) / size);
    const tops = new Int32Array(n * n);
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) tops[b * n + a] = top(a, b);
    const colorCache = new Map<number, THREE.Color>();
    for (let b = 0; b < n; b++)
      for (let a = 0; a < n; a++) {
        const x = x0 + a * size;
        const z = x0 + b * size;
        if (skip?.(x + size / 2, z + size / 2)) continue;
        const h = tops[b * n + a];
        const ck = Math.floor((x - t.x0) / t.cell) * 1000 + Math.floor((z - t.z0) / t.cell);
        let c = colorCache.get(ck);
        if (!c) colorCache.set(ck, (c = colorAt(x + size / 2, z + size / 2)));
        fb.face(FACES[0], x, (h - 1) * size, z, size, size, size, c, jitter(a, h, b));
        // Sides down to the lower neighbour, so slopes become little cliffs of cubes.
        const sides: [number, number, number][] = [[2, a + 1, b], [3, a - 1, b], [4, a, b + 1], [5, a, b - 1]];
        for (const [fi, na, nb] of sides) {
          const out = na < 0 || nb < 0 || na >= n || nb >= n;
          const nh = out ? h - skirt : tops[nb * n + na];
          for (let y = nh; y < h; y++) fb.face(FACES[fi], x, y * size, z, size, size, size, c, jitter(a, y, b) * 0.97);
        }
      }
    g.add(fb.mesh());
  };
  const mid = { half: 160, size: 1 };
  const inside = (half: number) => (x: number, z: number) => Math.abs(x) < half && Math.abs(z) < half;
  layer(near.size, -near.half, near.half, undefined, 8);
  layer(mid.size, -mid.half, mid.half, inside(near.half), 8);
  layer(far.size, minX, maxX, inside(mid.half));
  return g;
}
