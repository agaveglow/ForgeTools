import * as THREE from 'three';
import type { CircuitBoard, CircuitComponent } from '../sim/types';
import { PALETTE } from './palette';

const COMPONENT_X: Record<CircuitComponent['kind'], number> = {
  battery: -0.32,
  switch: -0.16,
  fuse: 0,
  resistor: 0.16,
  led: 0.32,
};

function terminalPosition(part: CircuitComponent, terminal: 0 | 1) {
  return new THREE.Vector3(COMPONENT_X[part.kind] + (terminal === 0 ? -0.055 : 0.055), 0.095, 0);
}

function componentMesh(part: CircuitComponent, powered: boolean) {
  const group = new THREE.Group();
  const material = (color: string, emissive = '#000000') => new THREE.MeshStandardMaterial({
    color,
    roughness: 0.72,
    metalness: 0.18,
    emissive,
    emissiveIntensity: powered ? 0.7 : 0,
  });
  const addBox = (w: number, h: number, d: number, color: string, y: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material(color));
    mesh.position.y = y;
    group.add(mesh);
  };
  if (part.kind === 'battery') {
    addBox(0.105, 0.075, 0.13, PALETTE.ink, 0.045);
    for (const side of [-1, 1]) {
      const terminal = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.025, 6), material(side < 0 ? PALETTE.terracotta : PALETTE.cream));
      terminal.position.set(side * 0.042, 0.095, 0);
      group.add(terminal);
    }
    const label = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.008, 0.045), material(PALETTE.cream));
    label.position.set(0, 0.084, 0);
    group.add(label);
  } else if (part.kind === 'switch') {
    addBox(0.12, 0.035, 0.12, PALETTE.slate, 0.025);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.085, 0.018), material(part.closed ? PALETTE.teal : PALETTE.terracotta));
    lever.position.set(0, part.closed ? 0.085 : 0.07, part.closed ? -0.018 : 0.018);
    lever.rotation.x = part.closed ? -0.25 : 0.25;
    group.add(lever);
  } else if (part.kind === 'fuse') {
    addBox(0.095, 0.045, 0.055, part.condition >= 0.1 ? PALETTE.cream : PALETTE.rust, 0.045);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.012, 0.06), material(PALETTE.terracotta));
    band.position.y = 0.071;
    group.add(band);
  } else if (part.kind === 'resistor') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.105, 8), material(PALETTE.sand));
    body.rotation.z = Math.PI / 2;
    body.position.y = 0.045;
    group.add(body);
    const bandColor = part.resistanceOhms === 47 ? PALETTE.terracotta : part.resistanceOhms === 1000 ? PALETTE.teal : PALETTE.rust;
    for (const side of [-1, 1]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.052, 0.074), material(side < 0 ? bandColor : PALETTE.terracotta));
      band.position.set(side * 0.018, 0.045, 0);
      group.add(band);
    }
  } else {
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), material(powered ? PALETTE.teal : PALETTE.sage, powered ? PALETTE.teal : '#000000'));
    lens.position.y = 0.055;
    group.add(lens);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.022, 8), material(PALETTE.ink));
    rim.position.y = 0.018;
    group.add(rim);
  }
  if (part.kind !== 'battery') {
    for (const side of [-1, 1]) {
      const pin = new THREE.Mesh(
        new THREE.BoxGeometry(0.018, 0.022, 0.018),
        material(PALETTE.cream),
      );
      pin.position.set(side * 0.055, 0.085, 0);
      group.add(pin);
    }
  }
  group.position.x = COMPONENT_X[part.kind];
  return group;
}

/** Render the live circuit board and its individual components/wires on the electronics bench. */
export function buildCircuitView(board: CircuitBoard): THREE.Group {
  const root = new THREE.Group();
  const boardMat = new THREE.MeshStandardMaterial({ color: PALETTE.sage, roughness: 0.82, metalness: 0.08 });
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.018, 0.58), boardMat);
  root.add(pcb);

  // Copper pads are visible even before a component is fitted.
  for (const x of Object.values(COMPONENT_X)) {
    for (const side of [-1, 1]) {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.012, 8),
        new THREE.MeshStandardMaterial({ color: PALETTE.terracotta, metalness: 0.55, roughness: 0.4 }),
      );
      pad.position.set(x + side * 0.055, 0.017, 0);
      root.add(pad);
    }
  }

  const powered = board.lastTest?.status === 'powered';
  const byId = new Map<string, CircuitComponent>(board.components.map((part) => [part.id, part] as const));
  for (const part of board.components) root.add(componentMesh(part, powered && part.kind === 'led'));

  for (const wire of board.connections) {
    const a = byId.get(wire.a.componentId);
    const b = byId.get(wire.b.componentId);
    if (!a || !b) continue;
    const start = terminalPosition(a, wire.a.terminal);
    const end = terminalPosition(b, wire.b.terminal);
    const routeZ = a.kind === 'led' && b.kind === 'battery' || a.kind === 'battery' && b.kind === 'led' ? -0.22 : 0.14;
    const points = [start, new THREE.Vector3(start.x, 0.045, routeZ), new THREE.Vector3(end.x, 0.045, routeZ), end];
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const line = new THREE.Line(geometry, new THREE.LineBasicMaterial({
      color: routeZ < 0 ? PALETTE.teal : PALETTE.terracotta,
    }));
    root.add(line);
  }

  for (const [index, color] of [[board.sourceIndex, PALETTE.teal], [board.targetIndex, PALETTE.terracotta]] as const) {
    const part = board.components[index];
    if (!part) continue;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.085, 0.009, 4, 12),
      new THREE.MeshBasicMaterial({ color }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(COMPONENT_X[part.kind], 0.11, 0);
    root.add(ring);
  }
  root.position.set(58.15, 0.93, -26.38);
  return root;
}
/** Dispose the rebuilt view's GPU resources before replacing it after a circuit edit. */
export function disposeCircuitView(root: THREE.Object3D) {
  root.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.Line) {
      child.geometry.dispose();
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) material.dispose();
    }
  });
}
