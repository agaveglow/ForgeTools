// The look: "3D pixel art", in the spirit of Teardown and Shadows of Doubt.
// On by default (?look=clear shows the old Clear Line look). Nothing about the rules
// changes: this only re-draws the same models out of little cubes.
//
// How it works: every model in the game is built from simple solid shapes (boxes,
// cylinders, domes). We lay a grid of cubes over a model, keep every cube whose centre
// is inside one of its shapes, and draw only the cube faces you can see. The ground is
// stays smooth (rolling hills with soft blemishes) so it never looks like stacked blocks. The originals stay (hidden) so the
// camera still bumps into walls the same way.
//
// Keeping it light enough for phones:
// - Each cube's little colour wobble is worked out on the graphics card from where the
//   pixel is, so a flat run of same-coloured cubes can be drawn as one big face.
// - Only a thin shell of cubes under each surface is stored; the solid inside isn't.

import * as THREE from 'three';
import { shared } from './clearLine';
import { PALETTE } from './palette';
import type { Terrain } from '../sim/types';
import { heightAt } from '../sim/world/terrain';

/** The look: on by default. Add ?look=clear to the address to see the old Clear Line look. */
export const VOXEL_LOOK = typeof location === 'undefined' || new URLSearchParams(location.search).get('look') !== 'clear';

/** Cube sizes, metres: small things (rigs, people, parts) and the world's fixed things. */
export const VOXEL_SMALL = 0.0625;
export const VOXEL_WORLD = 0.125;
/** Working on a rig up close (inspect mode): its cubes get this many times smaller. */
export const VOXEL_WORK_ZOOM = 3;

const vertex = /* glsl */ `
  attribute vec3 color;
  uniform vec3 uSunDir;
  uniform float uShadow;
  varying vec3 vColor;
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying float vDepth;
  void main() {
    // Same light as the rest of the game: faces turned from the sun take the one shadow tone.
    vec3 n = normalize(mat3(modelMatrix) * normal);
    float lit = step(0.08, dot(n, uSunDir));
    vColor = color * mix(uShadow, 1.0, lit);
    vLocal = position;
    vNormal = normal;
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
  uniform float uCell;
  varying vec3 vColor;
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying float vDepth;
  void main() {
    // Which cube this pixel belongs to (step back half a cube from the face), and its wobble.
    vec3 cube = floor((vLocal - vNormal * 0.5 * uCell) / uCell + 0.0001);
    float h = fract(sin(dot(cube, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    vec3 c = vColor * uTint * (0.93 + h * 0.12);
    float f = smoothstep(uFogNear, uFogFar, vDepth);
    gl_FragColor = vec4(mix(c, uFogColor, f), 1.0);
    #include <colorspace_fragment>
  }
`;

const materials = new Map<number, THREE.ShaderMaterial>();
/** One material per cube size: colour per corner, with time-of-day tint and mist shared with the rest. */
function voxelMaterial(cell: number): THREE.ShaderMaterial {
  let m = materials.get(cell);
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: {
        uTint: shared.uTint, uSunDir: shared.uSunDir, uShadow: shared.uShadow,
        uFogColor: shared.uFogColor, uFogNear: shared.uFogNear, uFogFar: shared.uFogFar,
        uCell: { value: cell },
      },
      vertexShader: vertex,
      fragmentShader: fragment,
    });
    materials.set(cell, m);
  }
  return m;
}

// The six faces of a cube. Shading like pixel art: tops brightest, then the sides, undersides darkest.
// `u` and `v` are the two directions that run along the face (used to merge neighbouring faces).
type Face = { n: [number, number, number]; shade: number; corners: [number, number, number][]; u: number; v: number };
const FACES: Face[] = [
  { n: [0, 1, 0], shade: 1.0, corners: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], u: 0, v: 2 },
  { n: [0, -1, 0], shade: 0.55, corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], u: 0, v: 2 },
  { n: [1, 0, 0], shade: 0.84, corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], u: 2, v: 1 },
  { n: [-1, 0, 0], shade: 0.72, corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], u: 2, v: 1 },
  { n: [0, 0, 1], shade: 0.92, corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], u: 0, v: 1 },
  { n: [0, 0, -1], shade: 0.66, corners: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], u: 0, v: 1 },
];

/** Collects cube faces and turns them into one mesh. */
class FaceBuilder {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  idx: number[] = [];
  /** Add one face of the box whose low corner is (x, y, z), sized sx × sy × sz. */
  face(f: Face, x: number, y: number, z: number, sx: number, sy: number, sz: number, c: THREE.Color, ao?: number[]) {
    const base = this.pos.length / 3;
    f.corners.forEach(([a, b, d], ci) => {
      const k = f.shade * (ao ? ao[ci] : 1);
      this.pos.push(x + a * sx, y + b * sy, z + d * sz);
      this.nor.push(...f.n);
      this.col.push(c.r * k, c.g * k, c.b * k);
    });
    // Split the quad along the brighter diagonal so the corner shading blends evenly.
    if (ao && ao[0] + ao[2] < ao[1] + ao[3]) this.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
    else this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  mesh(cell: number): THREE.Mesh {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    geo.setIndex(this.idx);
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, voxelMaterial(cell));
    m.raycast = () => {}; // the hidden originals do the camera bumping
    m.userData.voxel = true;
    return m;
  }
}

const KEY = 32768;
const SPAN = 65536;
const pack = (i: number, j: number, k: number) => ((i + KEY) * SPAN + (j + KEY)) * SPAN + (k + KEY);

/** The colour a Clear Line mesh is drawn in, or undefined for things that aren't solid models (signs, mist). */
function meshColor(m: THREE.Mesh): THREE.Color | undefined {
  const mat = m.material as THREE.ShaderMaterial;
  const c = mat?.uniforms?.uColor?.value;
  return c instanceof THREE.Color ? c : undefined;
}

/** A hole cut in a rig, in the rig's own space. */
export interface Hole {
  x: number;
  y: number;
  z: number;
  r: number;
}

/** One solid shape, as the flat sides that bound it (every shape in the game is convex). */
interface Shape {
  planes: THREE.Plane[];
  box: THREE.Box3;
  color: THREE.Color;
}

function shapesOf(obj: THREE.Object3D, frame: THREE.Matrix4, hide: boolean): Shape[] {
  obj.updateMatrixWorld(true);
  const shapes: Shape[] = [];
  const tri = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  obj.traverse((o) => {
    if (o.userData.voxel) return;
    if (hide && (o as THREE.LineSegments).isLineSegments) o.visible = false;
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const color = meshColor(mesh);
    if (!color) return;
    if (hide) mesh.visible = false;
    const m = new THREE.Matrix4().multiplyMatrices(frame, mesh.matrixWorld);
    const pa = mesh.geometry.getAttribute('position');
    const index = mesh.geometry.getIndex();
    const nTri = index ? index.count / 3 : pa.count / 3;
    const planes: THREE.Plane[] = [];
    const box = new THREE.Box3();
    for (let t = 0; t < nTri; t++) {
      for (let v = 0; v < 3; v++) {
        tri[v].fromBufferAttribute(pa, index ? index.getX(t * 3 + v) : t * 3 + v).applyMatrix4(m);
        box.expandByPoint(tri[v]);
      }
      const pl = new THREE.Plane().setFromCoplanarPoints(tri[0], tri[1], tri[2]);
      if (!Number.isFinite(pl.constant) || pl.normal.lengthSq() < 0.5) continue;
      if (!planes.some((q) => q.normal.dot(pl.normal) > 0.9999 && Math.abs(q.constant - pl.constant) < 1e-4)) planes.push(pl);
    }
    shapes.push({ planes, box, color });
  });
  return shapes;
}

/** How far a point is outside a shape (negative: that deep inside). */
function outside(s: Shape, p: THREE.Vector3) {
  let d = -Infinity;
  for (const pl of s.planes) {
    const di = pl.distanceToPoint(p);
    if (di > d) d = di;
  }
  return d;
}

/**
 * Build cubes for every solid mesh under `obj`, in `frame`'s space (obj itself, or the
 * world). With `hide`, the original meshes and outlines are hidden.
 */
function cubesFor(obj: THREE.Object3D, size: number, frame: THREE.Matrix4, hide = true, holes: Hole[] = []): THREE.Mesh | undefined {
  const shapes = shapesOf(obj, frame, hide);
  // Holes cut with the salvage tool: no cubes inside, and the walls of the hole drawn dark.
  const inHole = (q: THREE.Vector3, pad = 0) => holes.some((h) => (q.x - h.x) ** 2 + (q.y - h.y) ** 2 + (q.z - h.z) ** 2 < (h.r + pad) ** 2);
  const darker = new Map<THREE.Color, THREE.Color>();
  const dark = (c: THREE.Color) => darker.get(c) ?? darker.set(c, c.clone().multiplyScalar(0.35)).get(c)!;
  // Thin parts (a fence sheet, brake pads) are fattened up to at least one cube.
  const tol = size * 0.4;
  const shell = size * 1.5;
  const cells = new Map<number, THREE.Color>();
  const p = new THREE.Vector3();
  for (const s of shapes) {
    const r = (a: number, pad: number) => Math.floor((a + pad) / size);
    const [i0, i1, j0, j1, k0, k1] = [r(s.box.min.x, -tol), r(s.box.max.x, tol), r(s.box.min.y, -tol), r(s.box.max.y, tol), r(s.box.min.z, -tol), r(s.box.max.z, tol)];
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++)
        for (let k = k0; k <= k1; k++) {
          const d = outside(s, p.set((i + 0.5) * size, (j + 0.5) * size, (k + 0.5) * size));
          if (d > tol) continue;
          if (holes.length && inHole(p)) continue;
          // Keep only the shell just under the surface: the solid inside is never seen,
          // except round a hole, where the inside shows dark.
          if (d > -shell) cells.set(pack(i, j, k), s.color);
          else if (holes.length && inHole(p, size * 2)) cells.set(pack(i, j, k), dark(s.color));
        }
  }
  if (!cells.size) return undefined;
  // Solid here? Either a stored shell cube, or deep inside some shape.
  const solid = (i: number, j: number, k: number) => {
    if (cells.has(pack(i, j, k))) return true;
    p.set((i + 0.5) * size, (j + 0.5) * size, (k + 0.5) * size);
    if (holes.length && inHole(p)) return false;
    for (const s of shapes) if (s.box.containsPoint(p) && outside(s, p) <= -shell) return true;
    return false;
  };

  // Every face you can see, with its corner shading (darker where tucked against other cubes).
  const step = FACES.map((f) => f.n);
  type Vis = { color: THREE.Color; ao: number[]; flat: boolean };
  const visible = FACES.map(() => new Map<number, Vis>());
  for (const [key, color] of cells) {
    const k = (key % SPAN) - KEY;
    const j = (Math.floor(key / SPAN) % SPAN) - KEY;
    const i = Math.floor(key / SPAN / SPAN) - KEY;
    FACES.forEach((f, fi) => {
      const [di, dj, dk] = step[fi];
      if (solid(i + di, j + dj, k + dk)) return;
      const ao = f.corners.map(([a, b, d]) => {
        const along = [[a * 2 - 1, 0, 0], [0, b * 2 - 1, 0], [0, 0, d * 2 - 1]].filter((_, ax) => [di, dj, dk][ax] === 0);
        const [u, v] = along;
        const has = (o: number[]) => cells.has(pack(i + di + o[0], j + dj + o[1], k + dk + o[2]));
        const s1 = has(u);
        const s2 = has(v);
        const c = has([u[0] + v[0], u[1] + v[1], u[2] + v[2]]);
        const occ = s1 && s2 ? 3 : Number(s1) + Number(s2) + Number(c);
        return [1, 0.86, 0.74, 0.62][occ];
      });
      visible[fi].set(key, { color, ao, flat: ao.every((x) => x === 1) });
    });
  }

  // Merge flat runs of same-coloured faces into rectangles (fewer shapes to draw).
  const fb = new FaceBuilder();
  FACES.forEach((f, fi) => {
    const faces = visible[fi];
    const done = new Set<number>();
    const unit = (ax: number) => [ax === 0 ? 1 : 0, ax === 1 ? 1 : 0, ax === 2 ? 1 : 0];
    const U = unit(f.u);
    const V = unit(f.v);
    for (const [key, vis] of faces) {
      if (done.has(key)) continue;
      const k = (key % SPAN) - KEY;
      const j = (Math.floor(key / SPAN) % SPAN) - KEY;
      const i = Math.floor(key / SPAN / SPAN) - KEY;
      let nu = 1;
      let nv = 1;
      if (vis.flat) {
        const ok = (a: number, b: number) => {
          const kk = pack(i + U[0] * a + V[0] * b, j + U[1] * a + V[1] * b, k + U[2] * a + V[2] * b);
          const o = faces.get(kk);
          return o && o.flat && o.color === vis.color && !done.has(kk) ? kk : undefined;
        };
        while (ok(nu, 0) !== undefined) nu++;
        grow: for (;;) {
          for (let a = 0; a < nu; a++) if (ok(a, nv) === undefined) break grow;
          nv++;
        }
        for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) done.add(ok(a, b) ?? key);
      }
      done.add(key);
      const dims = [size, size, size];
      dims[f.u] *= nu;
      dims[f.v] *= nv;
      fb.face(f, i * size, j * size, k * size, dims[0], dims[1], dims[2], vis.color, vis.flat ? undefined : vis.ao);
    }
  });
  return fb.mesh(size);
}

/**
 * A sagging rig body tilted a few degrees against the cube grid comes out as stripes of
 * stair-steps. Straighten it while the cubes are made (the whole rig still tilts on the ground).
 */
function straightened<T>(obj: THREE.Object3D, fn: () => T): T {
  const saved: [THREE.Object3D, number, number][] = [];
  obj.traverse((o) => {
    if (!o.userData.sag) return;
    saved.push([o, o.rotation.x, o.rotation.z]);
    o.rotation.x = 0;
    o.rotation.z = 0;
  });
  const out = fn();
  for (const [o, x, z] of saved) o.rotation.set(x, o.rotation.y, z);
  obj.updateMatrixWorld(true);
  return out;
}

/** Re-draw one model (a rig, a person, a part) in cubes, attached to it so it moves with it. */
export function voxelize(obj: THREE.Object3D, size = VOXEL_SMALL, holes: Hole[] = []): THREE.Object3D {
  // Work in the model's own space, so the cubes ride along as it moves and turns.
  obj.updateMatrixWorld(true);
  obj.userData.holes = holes;
  const cubes = straightened(obj, () => cubesFor(obj, size, obj.matrixWorld.clone().invert(), true, holes));
  if (cubes) obj.add(cubes);
  return obj;
}

/**
 * Up close on a rig (inspect mode): swap its cubes for finer ones, and back again after.
 * The fine version is built once per rig and kept until the rig changes.
 */
export function workDetail(obj: THREE.Object3D, on: boolean) {
  const coarse = obj.children.find((c) => c.userData.voxel && !c.userData.fine);
  let fine = obj.children.find((c) => c.userData.fine);
  if (on && !fine) {
    obj.updateMatrixWorld(true);
    const m = straightened(obj, () => cubesFor(obj, VOXEL_SMALL / VOXEL_WORK_ZOOM, obj.matrixWorld.clone().invert(), false, obj.userData.holes ?? []));
    if (m) {
      m.userData.fine = true;
      obj.add(m);
      fine = m;
    }
  }
  if (coarse) coarse.visible = !on || !fine;
  if (fine) fine.visible = on;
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

const groundVertex = /* glsl */ `
  attribute vec3 color;
  varying vec3 vColor;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  varying float vDepth;
  void main() {
    vColor = color;
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const groundFragment = /* glsl */ `
  uniform vec3 uTint;
  uniform vec3 uSunDir;
  uniform float uShadow;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  varying vec3 vColor;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  varying float vDepth;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  void main() {
    // Soft light over the hills (not the hard steps of the cubes).
    float lit = smoothstep(-0.05, 0.55, dot(normalize(vNormalW), uSunDir));
    vec3 c = vColor * mix(uShadow, 1.0, lit);
    // Blemishes: big soft patches, smaller clumps, and a fine grain that matches the cubes.
    vec2 p = vWorld.xz;
    float b = noise(p / 11.0) * 0.16 + noise(p / 2.7) * 0.1 + hash(floor(p / 0.125)) * 0.05;
    c *= 0.85 + b;
    c *= uTint;
    float f = smoothstep(uFogNear, uFogFar, vDepth);
    gl_FragColor = vec4(mix(c, uFogColor, f), 1.0);
    #include <colorspace_fragment>
  }
`;

/**
 * The ground stays smooth: rolling hills, not steps. Colours blend softly from one patch
 * to the next, and the shader adds blemishes so it never looks flat or tiled.
 */
export function voxelTerrain(t: Terrain): THREE.Mesh {
  const step = 2;
  const x0 = t.x0;
  const size = t.cell * t.res;
  const n = Math.round(size / step) + 1;
  const pos = new Float32Array(n * n * 3);
  const col = new Float32Array(n * n * 3);
  const palette = new Map<string, THREE.Color>();
  const colorOf = (i: number, j: number) => {
    const ci = Math.max(0, Math.min(t.res - 1, i));
    const cj = Math.max(0, Math.min(t.res - 1, j));
    const k = t.colors[cj * t.res + ci];
    return palette.get(k) ?? palette.set(k, new THREE.Color(PALETTE[k])).get(k)!;
  };
  const c = new THREE.Color();
  for (let b = 0; b < n; b++)
    for (let a = 0; a < n; a++) {
      const x = x0 + a * step;
      const z = x0 + b * step;
      const v = (b * n + a) * 3;
      pos[v] = x;
      pos[v + 1] = heightAt(t, x, z);
      pos[v + 2] = z;
      // Blend the colours of the patches around this point, so edges are soft.
      const fi = (x - t.x0) / t.cell - 0.5;
      const fj = (z - t.z0) / t.cell - 0.5;
      const i = Math.floor(fi);
      const j = Math.floor(fj);
      // Sharper than a plain blend, so patches keep their shape with a short soft edge.
      const sharp = (f: number) => THREE.MathUtils.smoothstep(f, 0.2, 0.8);
      const u = sharp(fi - i);
      const w = sharp(fj - j);
      c.setRGB(0, 0, 0);
      const add = (ci: number, cj: number, k: number) => {
        const p = colorOf(ci, cj);
        c.r += p.r * k;
        c.g += p.g * k;
        c.b += p.b * k;
      };
      add(i, j, (1 - u) * (1 - w));
      add(i + 1, j, u * (1 - w));
      add(i, j + 1, (1 - u) * w);
      add(i + 1, j + 1, u * w);
      col[v] = c.r;
      col[v + 1] = c.g;
      col[v + 2] = c.b;
    }
  const idx: number[] = [];
  for (let b = 0; b < n - 1; b++)
    for (let a = 0; a < n - 1; a++) {
      const p = b * n + a;
      idx.push(p, p + n, p + 1, p + 1, p + n, p + n + 1);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTint: shared.uTint, uSunDir: shared.uSunDir, uShadow: shared.uShadow,
      uFogColor: shared.uFogColor, uFogNear: shared.uFogNear, uFogFar: shared.uFogFar,
    },
    vertexShader: groundVertex,
    fragmentShader: groundFragment,
  });
  const m = new THREE.Mesh(geo, mat);
  m.raycast = () => {};
  m.userData.voxel = true;
  return m;
}
