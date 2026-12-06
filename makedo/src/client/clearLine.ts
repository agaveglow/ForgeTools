// The Clear Line look: flat unlit colours, one flat shadow tone, a thin ink outline.
// Every mesh shares the same light uniforms, so changing the time of day is one update.

import * as THREE from 'three';
import { INK, PALETTE } from './palette';
import type { PaletteKey } from '../sim/types';

export const shared = {
  uTint: { value: new THREE.Color(1, 1, 1) },
  uSunDir: { value: new THREE.Vector3(0.3, 0.8, 0.5).normalize() },
  uShadow: { value: 0.72 },
  uFogColor: { value: new THREE.Color(PALETTE.sky) },
  // Moorland mist: things fade out sooner than in town.
  uFogNear: { value: 45 },
  uFogFar: { value: 210 },
};

const vertex = /* glsl */ `
  varying vec3 vNormalW;
  varying float vDepth;
  void main() {
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const fragment = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uTint;
  uniform vec3 uSunDir;
  uniform float uShadow;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  varying vec3 vNormalW;
  varying float vDepth;
  void main() {
    float lit = step(0.08, dot(normalize(vNormalW), uSunDir));
    vec3 c = uColor * uTint * mix(uShadow, 1.0, lit);
    float f = smoothstep(uFogNear, uFogFar, vDepth);
    gl_FragColor = vec4(mix(c, uFogColor, f), 1.0);
    #include <colorspace_fragment>
  }
`;

const materialCache = new Map<string, THREE.ShaderMaterial>();

/** A flat Clear Line material for a palette colour (or any hex colour). */
export function flat(color: PaletteKey | string): THREE.ShaderMaterial {
  const hex = color in PALETTE ? PALETTE[color as PaletteKey] : color;
  let m = materialCache.get(hex);
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: { ...shared, uColor: { value: new THREE.Color(hex) } },
      vertexShader: vertex,
      fragmentShader: fragment,
      // Push faces back a touch so the outlines always draw on top.
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    materialCache.set(hex, m);
  }
  return m;
}

export const outlineMaterial = new THREE.LineBasicMaterial({ color: INK, fog: true });

/** Make a mesh with a thin ink outline on its hard edges. */
export function outlined(geometry: THREE.BufferGeometry, color: PaletteKey | string, edgeAngle = 25): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, flat(color));
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, edgeAngle), outlineMaterial);
  edges.raycast = () => {}; // outlines never block camera rays
  mesh.add(edges);
  return mesh;
}

/** A box sitting on the ground (its bottom at y = 0 in local space). */
export function box(w: number, h: number, d: number, color: PaletteKey | string): THREE.Mesh {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(0, h / 2, 0);
  return outlined(g, color);
}

/** A gable roof (triangular prism) with its ridge along X. Bottom at y = 0. */
export function gableRoof(w: number, h: number, d: number, color: PaletteKey | string): THREE.Mesh {
  const x0 = -w / 2;
  const x1 = w / 2;
  const z0 = -d / 2;
  const z1 = d / 2;
  // Two sloped faces and two triangle ends.
  const v = [
    // front slope
    x0, 0, z1, x1, 0, z1, x1, h, 0,
    x0, 0, z1, x1, h, 0, x0, h, 0,
    // back slope
    x1, 0, z0, x0, 0, z0, x0, h, 0,
    x1, 0, z0, x0, h, 0, x1, h, 0,
    // ends
    x0, 0, z0, x0, 0, z1, x0, h, 0,
    x1, 0, z1, x1, 0, z0, x1, h, 0,
    // underside
    x0, 0, z0, x1, 0, z0, x1, 0, z1,
    x0, 0, z0, x1, 0, z1, x0, 0, z1,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return outlined(g, color);
}

/** A low-poly mound for moors and tree tops. Bottom at y = 0. */
export function hill(w: number, h: number, d: number, color: PaletteKey | string, sides = 7): THREE.Mesh {
  const g = new THREE.ConeGeometry(0.5, 1, sides, 1).toNonIndexed();
  g.scale(w, h, d);
  g.translate(0, h / 2, 0);
  g.computeVertexNormals();
  return outlined(g, color, 40);
}

/** A flat ground patch, lying at height y. */
export function groundPatch(w: number, d: number, color: PaletteKey | string, outline = true): THREE.Mesh {
  const g = new THREE.PlaneGeometry(w, d);
  g.rotateX(-Math.PI / 2);
  if (!outline) return new THREE.Mesh(g, flat(color));
  return outlined(g, color);
}
