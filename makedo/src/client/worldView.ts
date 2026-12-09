// Turns the sim's world data into Three.js objects. Draws only; no rules.

import * as THREE from 'three';
import { buildRig, type RigObject } from './rigView';
import type { Block, Npc, PaletteKey, Place, SalvagePile, Settlement, Station, Vehicle, World } from '../sim/types';
import type { WorldObjectInstance } from '../sim/data/worldObjects';
import { box, gableRoof, groundPatch, hill, outlined } from './clearLine';
import { PALETTE } from './palette';

export interface WorldView {
  root: THREE.Group;
  /** Meshes the camera should not pass through. */
  occluders: THREE.Object3D[];
  /** Roofs etc. that hide while the player is inside a place. */
  hideables: { object: THREE.Object3D; placeId: string }[];
  npcs: { npc: Npc; object: THREE.Object3D }[];
  /** Vehicles move, so the client updates these from the sim every frame. */
  vehicles: ({ vehicle: Vehicle } & RigObject)[];
  salvage: { pile: SalvagePile; object: THREE.Group }[];
  worldObjects: { instance: WorldObjectInstance; object: THREE.Group }[];
  settlements: { settlement: Settlement; object: THREE.Group }[];
}

export function buildWorldView(world: World): WorldView {
  const root = new THREE.Group();
  const occluders: THREE.Object3D[] = [];
  const hideables: WorldView['hideables'] = [];
  const npcs: WorldView['npcs'] = [];
  const vehicles: WorldView['vehicles'] = [];
  const salvage: WorldView['salvage'] = [];
  const worldObjects: WorldView['worldObjects'] = [];
  const settlements: WorldView['settlements'] = [];

  // Ground patches.
  for (const g of world.ground) {
    const big = g.w * g.d > 20000;
    const m = groundPatch(g.w, g.d, g.color, !big && g.d > 0.5);
    m.position.set(g.x, g.layer * 0.015, g.z);
    m.rotation.y = g.rot ?? 0;
    root.add(m);
  }

  for (const b of world.blocks) {
    const obj = buildBlockVisual(b);
    obj.userData.blockId = b.id;
    root.add(obj);
    if (b.hideWhenInside) hideables.push({ object: obj, placeId: b.hideWhenInside });
    else if (b.solid !== false && b.shape !== 'hill' && b.h > 1.6) occluders.push(obj);
  }

  for (const s of world.stations) {
    const object = stationObject(s);
    root.add(object);
    // Workshop equipment is solid in the scene and should also keep the camera out.
    occluders.push(object);
  }
  for (const instance of world.objects ?? []) {
    const object = worldObjectVisual(instance);
    root.add(object);
    worldObjects.push({ instance, object });
  }
  for (const pile of world.salvage) {
    const object = salvageObject(pile);
    root.add(object);
    salvage.push({ pile, object });
  }
  for (const v of world.vehicles) {
    const vo = buildRig(v);
    root.add(vo.object);
    vehicles.push({ vehicle: v, ...vo });
  }
  for (const p of world.places) if (p.sign) root.add(signObject(p));
  for (const settlement of world.settlements ?? []) { const object = settlementObject(settlement); root.add(object); settlements.push({ settlement, object }); }
  for (const n of world.npcs) {
    const obj = personObject(n.color);
    obj.position.set(n.x, 0, n.z);
    obj.rotation.y = n.rot;
    root.add(obj);
    npcs.push({ npc: n, object: obj });
  }

  return { root, occluders, hideables, npcs, vehicles, salvage, worldObjects, settlements };
}


/** Small archetype-specific models make component salvage visible in the world. */
function worldObjectVisual(instance: WorldObjectInstance): THREE.Group {
  const group = new THREE.Group();
  group.position.set(instance.x, instance.y, instance.z);
  if(instance.deployedCamera)group.rotation.y=instance.deployedCamera.yaw;
  const addBox = (w: number, h: number, d: number, color: PaletteKey, x: number, y: number, z: number) => {
    const mesh = box(w, h, d, color);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  if (instance.archetypeId === 'portableRadio') {
    // Salvaged field receiver with speaker grille, tuning window, controls and telescopic aerial.
    addBox(0.255, 0.17, 0.115, 'ink', 0, 0, 0);
    addBox(0.235, 0.145, 0.018, 'slate', 0, 0, 0.06);
    addBox(0.105, 0.075, 0.009, 'teal', -0.055, 0.018, 0.073);
    addBox(0.08, 0.009, 0.006, 'cream', -0.055, -0.018, 0.079);
    // Speaker grille perforations.
    for (let row = 0; row < 4; row++) for (let col = 0; col < 5; col++) {
      const vent = new THREE.Mesh(new THREE.CircleGeometry(0.0045, 6), new THREE.MeshBasicMaterial({ color: PALETTE.ink }));
      vent.position.set(0.055 + col * 0.012, 0.035 - row * 0.017, 0.071); group.add(vent);
    }
    for (const x of [-0.085, -0.025, 0.09]) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 12), new THREE.MeshStandardMaterial({ color: PALETTE.gritstone, metalness: 0.35 }));
      knob.rotation.x = Math.PI / 2; knob.position.set(x, -0.065, 0.071); group.add(knob);
    }
    const aerial = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.008, 0.23, 8), new THREE.MeshStandardMaterial({ color: PALETTE.slate, metalness: 0.65 }));
    aerial.position.set(0.09, 0.19, -0.025); aerial.rotation.z = -0.16; group.add(aerial);
  } else if (instance.archetypeId === 'cordlessDrill') {
    addBox(0.2, 0.13, 0.085, 'terracotta', -0.015, 0.025, 0);
    addBox(0.065, 0.16, 0.075, 'ink', 0.025, -0.105, 0);
    addBox(0.09, 0.055, 0.09, 'slate', 0.025, -0.205, 0);
    const chuck = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.035, 0.1, 8), new THREE.MeshStandardMaterial({ color: PALETTE.gritstone }));
    chuck.rotation.z = Math.PI / 2; chuck.position.set(0.13, 0.025, 0); group.add(chuck);
    addBox(0.04, 0.018, 0.018, 'teal', -0.02, 0.1, 0.04);
  } else if (instance.archetypeId === 'desktopComputer') {
    // Salvaged tower with side panel, front drive bays, I/O and rear cooling.
    addBox(0.24, 0.47, 0.45, 'ink', 0, 0, 0);
    addBox(0.215, 0.435, 0.018, 'slate', 0, 0, 0.232);
    addBox(0.145, 0.24, 0.012, 'gritstone', -0.025, 0.055, 0.245);
    addBox(0.12, 0.19, 0.008, 'ink', -0.025, 0.055, 0.253);
    // Front optical bays and status strip.
    for (let i = 0; i < 2; i++) addBox(0.15, 0.045, 0.012, 'gritstone', 0, 0.185 - i * 0.055, 0.24);
    addBox(0.07, 0.012, 0.008, 'teal', 0, -0.12, 0.24);
    for (const x of [-0.075, -0.025, 0.025, 0.075]) addBox(0.018, 0.025, 0.012, 'ink', x, -0.19, 0.24);
    // Rear fan and expansion-slot detail.
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.018, 16), new THREE.MeshStandardMaterial({ color: PALETTE.gritstone, metalness: 0.3 }));
    fan.rotation.x = Math.PI / 2; fan.position.set(0, 0.13, -0.233); group.add(fan);
    for (let i = 0; i < 4; i++) addBox(0.14, 0.012, 0.008, 'slate', 0, -0.02 - i * 0.035, -0.235);
  } else if (instance.archetypeId === 'securityCamera') {
    // Compact outdoor bullet camera: weather hood, barrel, glass lens and adjustable wall mount.
    addBox(0.145, 0.105, 0.19, 'slate', 0, 0.015, -0.005);
    addBox(0.13, 0.025, 0.16, 'gritstone', 0, 0.07, -0.015);
    addBox(0.105, 0.075, 0.12, 'ink', 0, -0.005, 0.055);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.105, 16), new THREE.MeshStandardMaterial({ color: PALETTE.slate, metalness: 0.42, roughness: 0.38 }));
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0, 0.105); group.add(barrel);
    const lensRing = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.012, 16), new THREE.MeshStandardMaterial({ color: PALETTE.gritstone, metalness: 0.7, roughness: 0.22 }));
    lensRing.rotation.x = Math.PI / 2; lensRing.position.set(0, 0, 0.163); group.add(lensRing);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.027, 16), new THREE.MeshStandardMaterial({ color: PALETTE.ink, metalness: 0.25, roughness: 0.12 }));
    lens.position.set(0, 0, 0.17); group.add(lens);
    for (const x of [-0.044, -0.022, 0, 0.022, 0.044]) {
      const ir = new THREE.Mesh(new THREE.CircleGeometry(0.006, 8), new THREE.MeshBasicMaterial({ color: PALETTE.teal }));
      ir.position.set(x, -0.035, 0.169); group.add(ir);
    }
    addBox(0.07, 0.035, 0.075, 'teal', 0, -0.075, -0.035);
    addBox(0.035, 0.09, 0.035, 'gritstone', 0, -0.13, -0.035);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.025, 12), new THREE.MeshStandardMaterial({ color: PALETTE.ink, metalness: 0.5 }));
    foot.position.set(0, -0.18, -0.035); group.add(foot);
    if (instance.deployedCamera) {
      const coverage = new THREE.Shape();
      coverage.moveTo(0, 0);
      const halfFov = instance.deployedCamera.fieldOfViewDegrees * Math.PI / 360;
      coverage.absarc(0, 0, instance.deployedCamera.rangeMetres, Math.PI / 2 - halfFov, Math.PI / 2 + halfFov, false);
      coverage.lineTo(0, 0);
      const sector = new THREE.Mesh(
        new THREE.ShapeGeometry(coverage, 32),
        new THREE.MeshBasicMaterial({ color: PALETTE.teal, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false }),
      );
      sector.rotation.x = Math.PI / 2 - (instance.deployedCamera.pitch ?? -0.08);
      sector.position.set(0, -instance.y + 0.035, 0);
      sector.userData.cameraCoverage = true;
      sector.userData.coverageFov = instance.deployedCamera.fieldOfViewDegrees;
      sector.visible = false;
      group.add(sector);
    }
  } else if (instance.archetypeId === 'networkRecorder') {
    // Low-profile desktop NVR: metal chassis, front drive bay, status display and real port-like details.
    addBox(0.39, 0.17, 0.33, 'ink', 0, -0.005, 0);
    addBox(0.375, 0.135, 0.31, 'slate', 0, 0.012, 0);
    addBox(0.34, 0.012, 0.29, 'gritstone', 0, 0.085, 0);
    // Front face and removable hard-drive caddy.
    addBox(0.34, 0.105, 0.014, 'ink', 0, 0.005, 0.166);
    addBox(0.19, 0.067, 0.009, 'slate', -0.065, 0.015, 0.176);
    addBox(0.145, 0.038, 0.006, 'ink', -0.065, 0.015, 0.182);
    addBox(0.11, 0.008, 0.006, 'gritstone', -0.065, -0.002, 0.186);
    // Status screen, drive activity LED and power button.
    addBox(0.075, 0.025, 0.008, 'teal', 0.085, 0.035, 0.177);
    addBox(0.018, 0.018, 0.009, 'cream', 0.145, -0.025, 0.177);
    const powerButton = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.009, 12), new THREE.MeshStandardMaterial({ color: PALETTE.gritstone, metalness: 0.35 }));
    powerButton.rotation.x = Math.PI / 2; powerButton.position.set(0.085, -0.025, 0.18); group.add(powerButton);
    // Top ventilation slots.
    for (let i = 0; i < 7; i++) addBox(0.008, 0.004, 0.17, 'ink', -0.145 + i * 0.045, 0.094, -0.005);
    // Rear Ethernet and power sockets make the device read as network hardware from either side.
    for (let i = 0; i < 2; i++) {
      addBox(0.035, 0.027, 0.009, 'ink', -0.105 + i * 0.055, 0.018, -0.168);
      addBox(0.021, 0.014, 0.004, 'teal', -0.105 + i * 0.055, 0.018, -0.174);
    }
    addBox(0.04, 0.025, 0.009, 'ink', 0.105, 0.018, -0.168);
    for (let i = 0; i < 4; i++) addBox(0.012, 0.018, 0.004, 'gritstone', -0.135 + i * 0.035, -0.045, 0.177);
  } else if (instance.archetypeId === 'networkSwitch') {
    // Rugged eight-port switch with visible Ethernet bank and experimental bridge antenna.
    addBox(0.34, 0.085, 0.21, 'ink', 0, 0, 0);
    addBox(0.325, 0.055, 0.195, 'slate', 0, 0.012, 0);
    addBox(0.31, 0.008, 0.18, 'gritstone', 0, 0.044, 0);
    for (let row = 0; row < 2; row++) for (let col = 0; col < 4; col++) {
      const x = -0.115 + col * 0.075;
      const z = 0.07 - row * 0.14;
      addBox(0.043, 0.026, 0.012, 'ink', x, 0.012, z);
      addBox(0.028, 0.012, 0.004, 'teal', x, 0.01, z + (row === 0 ? 0.008 : -0.008));
    }
    for (let i = 0; i < 8; i++) addBox(0.018, 0.008, 0.006, instance.deployedSwitch?.powered ? 'teal' : 'rust', -0.13 + i * 0.037, 0.048, 0.098);
    addBox(0.035, 0.014, 0.018, 'cream', 0.13, 0.045, -0.075);
    const aerial = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.19, 8), new THREE.MeshStandardMaterial({ color: PALETTE.gritstone, metalness: 0.65 }));
    aerial.position.set(0.13, 0.14, -0.075); aerial.rotation.z = -0.2; group.add(aerial);
  } else {
    addBox(instance.dimensions.width, instance.dimensions.height, instance.dimensions.depth, 'slate', 0, 0, 0);
  }
  group.visible = !instance.dismantled;
  return group;
}
function salvageObject(pile: SalvagePile): THREE.Group {
  const g = new THREE.Group(); g.position.set(pile.x, 0, pile.z);
  for (let i = 0; i < Math.min(6, pile.amount); i++) {
    const x = (i % 3 - 1) * 0.34, z = (Math.floor(i / 3) - 0.5) * 0.38, y = 0.12 + Math.floor(i / 3) * 0.18;
    if (pile.kind === 'scrap') {
      const plate = box(0.48, 0.14, 0.62, i % 2 ? 'slate' : 'rust'); plate.rotation.y = i * 0.63; plate.position.set(x,y,z); g.add(plate);
      const rib = box(0.06,0.16,0.48,'gritstone'); rib.position.set(x+0.12,y+0.08,z); g.add(rib);
    } else if (pile.kind === 'components') {
      const casework = box(0.38,0.22,0.34,i%2?'slate':'ink'); casework.position.set(x,y,z); g.add(casework);
      const board = box(0.24,0.035,0.2,'sage'); board.position.set(x,y+0.13,z); g.add(board);
      for(const dx of [-0.07,0.07]) { const chip=box(0.055,0.045,0.055,'teal'); chip.position.set(x+dx,y+0.17,z); g.add(chip); }
    } else if (pile.kind === 'fuel') {
      const can = box(0.3,0.34,0.22,i%2?'rust':'terracotta'); can.position.set(x,y+0.05,z); g.add(can);
      const cap = box(0.09,0.05,0.09,'ink'); cap.position.set(x+0.1,y+0.25,z); g.add(cap);
      const handle = box(0.2,0.045,0.07,'cream'); handle.position.set(x,y+0.25,z); g.add(handle);
    } else if (pile.kind === 'cables') {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 8, 20), new THREE.MeshStandardMaterial({ color: PALETTE.teal, roughness: 0.72 }));
      coil.rotation.x = Math.PI / 2; coil.position.set(x, y + 0.08, z); g.add(coil);
      const spool = box(0.08, 0.2, 0.08, 'gritstone'); spool.position.set(x, y + 0.08, z); g.add(spool);
    } else {
      const timber=box(0.78,0.16,0.2,i%2?'moor':'sand'); timber.rotation.y=i*0.12; timber.position.set(x,y,z); g.add(timber);
      const end=box(0.12,0.18,0.22,'rust'); end.position.set(x-0.27,y,z); g.add(end);
    }
  }
  const tag=box(0.16,0.26,0.06,pile.kind==='components'||pile.kind==='cables'?'teal':pile.kind==='scrap'?'terracotta':pile.kind==='fuel'?'rust':'sage'); tag.position.set(0.66,0.13,-0.28); g.add(tag);
  return g;
}

function constructionPieceVisual(block: Block, group: THREE.Group): boolean {
  const state = block.construction;
  if (!state) return false;
  const parts = new Map((state.components ?? []).map((part) => [part.id, part]));
  const condition = (id: string) => parts.get(id)?.condition ?? state.condition;
  const installed = (id: string) => parts.get(id)?.installed !== false;
  const materialColor = (id: string, sound: PaletteKey, worn: PaletteKey = 'rust'): PaletteKey =>
    condition(id) < 40 ? worn : sound;
  const addPart = (id: string, w: number, h: number, d: number, x: number, y: number, z: number, color: PaletteKey) => {
    if (!installed(id)) return null;
    const mesh = box(w, h, d, color);
    mesh.position.set(x, y, z);
    mesh.userData.constructionComponentId = id;
    mesh.userData.constructionCondition = condition(id);
    group.add(mesh);
    return mesh;
  };
  const halfW = block.w / 2, halfD = block.d / 2;
  switch (state.kind) {
    case 'timber-wall': {
      // Exposed frame sits behind individually modelled cladding boards.
      const frame = materialColor('frame', 'moor');
      addPart('frame', 0.13, block.h, 0.13, -halfW + 0.09, block.h / 2, 0, frame);
      addPart('frame', 0.13, block.h, 0.13, halfW - 0.09, block.h / 2, 0, frame);
      addPart('frame', 0.13, block.h, 0.13, 0, block.h / 2, 0, frame);
      addPart('frame', block.w, 0.13, block.d, 0, 0.08, 0, frame);
      addPart('frame', block.w, 0.13, block.d, 0, block.h - 0.08, 0, frame);
      const boards = materialColor('cladding', 'sand');
      for (let i = 0; i < 6; i++) {
        const y = 0.29 + i * 0.36;
        addPart('cladding', block.w - 0.12, 0.31, 0.035, 0, y, halfD + 0.018, boards);
      }
      const fixings = materialColor('fixings', 'slate');
      for (const x of [-halfW + 0.09, 0, halfW - 0.09]) {
        for (const y of [0.29, 1.01, 1.73, 2.09]) addPart('fixings', 0.035, 0.035, 0.025, x, y, halfD + 0.04, fixings);
      }
      return true;
    }
    case 'timber-floor': {
      const joists = materialColor('joists', 'moor');
      for (let i = 0; i < 5; i++) {
        const x = -halfW + 0.18 + i * ((block.w - 0.36) / 4);
        addPart('joists', 0.12, 0.13, block.d - 0.08, x, 0.035, 0, joists);
      }
      const boards = materialColor('boards', 'sand');
      for (let i = 0; i < 7; i++) {
        const z = -halfD + 0.18 + i * ((block.d - 0.36) / 6);
        addPart('boards', block.w - 0.08, 0.055, 0.31, 0, 0.105, z, boards);
      }
      const fixings = materialColor('fixings', 'slate');
      for (const x of [-halfW + 0.2, 0, halfW - 0.2]) {
        for (const z of [-halfD + 0.2, halfD - 0.2]) addPart('fixings', 0.035, 0.025, 0.035, x, 0.14, z, fixings);
      }
      return true;
    }
    case 'timber-post': {
      addPart('post', block.w * 0.72, block.h - 0.12, block.d * 0.72, 0, block.h / 2, 0, materialColor('post', 'moor'));
      addPart('base-fixing', block.w + 0.12, 0.07, block.d + 0.12, 0, 0.035, 0, materialColor('base-fixing', 'slate'));
      return true;
    }
    case 'scrap-panel': {
      addPart('sheet', block.w, block.h, block.d * 0.45, 0, block.h / 2, 0, materialColor('sheet', 'slate'));
      for (let i = 0; i < 9; i++) {
        const x = -halfW + 0.14 + i * ((block.w - 0.28) / 8);
        addPart('sheet', 0.035, block.h - 0.12, block.d * 0.35, x, block.h / 2, halfD * 0.55, materialColor('sheet', 'gritstone'));
      }
      for (const x of [-halfW + 0.09, halfW - 0.09]) {
        addPart('mounts', 0.11, block.h, block.d, x, block.h / 2, 0, materialColor('mounts', 'rust'));
        for (const y of [0.12, block.h - 0.12]) addPart('mounts', 0.18, 0.06, block.d + 0.04, x, y, 0, materialColor('mounts', 'rust'));
      }
      return true;
    }
    default:
      return false;
  }
}

/** Add a bright outline to every rendered mesh belonging to the selected logical subcomponent. */
export function highlightConstructionComponent(root: THREE.Object3D, componentId?: string): number {
  const meshes: THREE.Mesh[] = [];
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.userData.constructionHighlight) {
      mesh.parent?.remove(mesh);
      mesh.geometry.dispose();
      const material = mesh.material;
      if (Array.isArray(material)) material.forEach((entry) => entry.dispose());
      else material.dispose();
    } else if (mesh.userData.constructionComponentId) {
      meshes.push(mesh);
    }
  });
  if (!componentId) return 0;
  let highlighted = 0;
  for (const mesh of meshes) {
    if (mesh.userData.constructionComponentId !== componentId || !(mesh.geometry instanceof THREE.BufferGeometry)) continue;
    const outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(mesh.geometry),
      new THREE.LineBasicMaterial({ color: 0x5be7ee, depthTest: false, transparent: true, opacity: 0.98 }),
    );
    outline.name = 'construction-component-highlight';
    outline.userData.constructionHighlight = true;
    outline.scale.setScalar(1.025);
    mesh.add(outline);
    highlighted++;
  }
  return highlighted;
}

export function buildBlockVisual(b: Block): THREE.Object3D {
  const g = new THREE.Group(); g.position.set(b.x,b.y??0,b.z); g.rotation.order='YXZ'; g.rotation.y=b.rot??0; g.rotation.x=b.pitch??0;
  if(b.shape==='hill'){g.add(hill(b.w,b.h,b.d,b.color));return g;}
  if (b.construction?.collapsed) {
    const rubble = [
      { w: b.w * 0.82, h: 0.12, d: Math.max(0.12, b.d * 0.34), x: -0.12, y: 0.02, z: -0.18, color: 'moor' as PaletteKey, rz: 0.08 },
      { w: b.w * 0.68, h: 0.1, d: Math.max(0.12, b.d * 0.3), x: 0.18, y: 0.14, z: 0.16, color: 'sand' as PaletteKey, rz: -0.12 },
      { w: b.w * 0.48, h: 0.14, d: Math.max(0.12, b.d * 0.4), x: -0.08, y: 0.24, z: 0.02, color: 'rust' as PaletteKey, rz: 0.2 },
    ];
    for (const piece of rubble) {
      const mesh = box(piece.w, piece.h, piece.d, piece.color);
      mesh.position.set(piece.x, piece.y, piece.z);
      mesh.rotation.z = piece.rz;
      g.add(mesh);
    }
    return g;
  }
  if (!constructionPieceVisual(b, g)) g.add(box(b.w,b.h,b.d,b.color));
  if(b.roof==='gable'){const roof=gableRoof(b.w+0.5,Math.min(3,b.d*0.32),b.d+0.6,b.roofColor??'slate');roof.position.y=b.h;g.add(roof);
    const chimney=box(0.55,1.25,0.55,'slate');chimney.position.set(b.w/2-0.85,b.h+0.5,-b.d*0.18);g.add(chimney);
  } else if(b.roof==='flat'){const lip=box(b.w+0.3,0.3,b.d+0.3,b.roofColor??'slate');lip.position.y=b.h;g.add(lip);}
  if((b.roof&&b.roof!=='none'||b.w>5.5)&&b.w>4&&b.h>2&&b.d>1.5){
    const fz=b.d/2+0.035;
    for(const side of [-1,1]){const pier=box(0.18,b.h*0.88,0.16,'slate');pier.position.set(side*(b.w/2-0.16),b.h*0.44,fz);g.add(pier);}
    const plinth=box(b.w+0.12,0.18,b.d+0.12,'slate');plinth.position.y=0.08;g.add(plinth);
    const accent=box(Math.min(b.w*0.72,5.5),0.12,0.12,'teal');accent.position.set(0,b.h-0.42,fz+0.015);g.add(accent);
    for(const side of [-1,1]){const panel=box(0.72,0.48,0.045,'gritstone');panel.position.set(side*Math.min(b.w*0.28,2.2),b.h*0.48,fz+0.02);g.add(panel);}
  }
  // Small industrial props receive the same service-panel language as the larger machines.
  if ((b.color === 'ink' || b.color === 'slate' || b.color === 'rust') &&
      b.w >= 0.7 && b.w <= 3.5 && b.h >= 0.55 && b.h <= 2.2 && b.d >= 0.5 && b.d <= 2.5) {
    const panelW = Math.min(0.38, b.w * 0.42);
    const panelH = Math.min(0.28, b.h * 0.4);
    const panel = box(panelW, panelH, 0.045, 'ink');
    panel.position.set(0, b.h * 0.52, b.d / 2 + 0.025);
    g.add(panel);
    const stripe = box(panelW * 0.68, 0.035, 0.055, 'teal');
    stripe.position.set(0, b.h * 0.52 + panelH * 0.22, b.d / 2 + 0.055);
    g.add(stripe);
    for (const side of [-1, 1]) {
      const fastener = box(0.045, 0.045, 0.055, 'cream');
      fastener.position.set(side * panelW * 0.38, b.h * 0.52 - panelH * 0.25, b.d / 2 + 0.06);
      g.add(fastener);
    }
  }
  return g;
}

function stationObject(s: Station): THREE.Object3D {
  const g=new THREE.Group();g.position.set(s.x,0,s.z);g.rotation.y=s.rot;
  const add=(m:THREE.Object3D,x:number,y:number,z:number)=>{m.position.set(x,y,z);g.add(m);};
  switch(s.kind){
    case 'lift':
      for(const side of [-1,1]){add(box(0.48,3.6,0.52,'slate'),side*1.7,0,0);add(box(0.72,0.12,0.78,'ink'),side*1.7,0,0);add(box(0.16,2.9,0.12,'teal'),side*1.7,0.35,0.28);add(box(0.18,0.14,1.6,'terracotta'),side*1.35,0.35,0.8);add(box(0.18,0.14,1.6,'terracotta'),side*1.35,0.35,-0.8);}
      add(box(3.85,0.25,0.38,'slate'),0,3.6,0);add(box(0.3,0.34,0.3,'ink'),1.7,1.2,0.3);add(box(0.16,0.12,0.05,'teal'),1.7,1.25,0.47);break;
    case 'deviceWorkbench':
    case 'workbench':
      add(box(2.75,0.78,0.86,'slate'),0,0,0);add(box(2.85,0.12,0.96,'gritstone'),0,0.78,0);
      for(const x of [-1.15,1.15]){add(box(0.1,0.78,0.86,'ink'),x,0,0);add(box(0.08,0.045,0.08,'cream'),x,0.88,-0.34);add(box(0.08,0.045,0.08,'cream'),x,0.88,0.34);}
      add(box(0.38,0.24,0.34,'ink'),-0.9,0.9,0);add(box(0.08,0.34,0.08,'slate'),-0.9,1.08,0);add(box(0.48,0.08,0.12,'terracotta'),-0.9,1.25,0);
      add(box(0.62,0.035,0.42,'teal'),0.72,0.87,-0.12);for(const x of [0.55,0.72,0.89])add(box(0.035,0.035,0.24,'ink'),x,0.91,-0.12);break;
    case 'trolleyJack': {
      add(box(0.62,0.14,1.15,'slate'),0,0.14,0);add(box(0.38,0.2,0.5,'terracotta'),0,0.28,-0.12);add(box(0.08,0.9,0.08,'ink'),0,0.7,0.55);add(box(0.08,0.08,0.08,'cream'),0,1.14,0.55);
      for(const x of [-0.28,0.28])for(const z of [-0.42,0.42]){const w=outlined(new THREE.CylinderGeometry(0.1,0.1,0.08,8),'ink');w.rotation.z=Math.PI/2;add(w,x,0.1,z);}break;
    }
    case 'generator':
      add(box(1.25,0.82,0.82,'slate'),0,0.42,0);add(box(1.08,0.12,0.68,'ink'),0,0.88,0);add(box(0.72,0.46,0.06,'ink'),0,0.46,0.43);
      for(let i=0;i<4;i++)add(box(0.055,0.34,0.07,'teal'),-0.25+i*0.17,0.46,0.48);add(box(0.28,0.16,0.08,'terracotta'),0.42,0.42,0.48);add(box(0.18,0.08,0.18,'cream'),-0.42,0.96,-0.18);add(box(0.05,0.05,0.42,'ink'),0,0.12,-0.56);break;
    case 'toolWall': {
      add(box(2.7,1.45,0.1,'slate'),0,1.18,0);add(box(2.55,1.3,0.08,'ink'),0,1.18,0.08);
      const tools:[number,number,number,number,PaletteKey][]=[[-1,1.45,0.07,0.62,'cream'],[-0.73,1.45,0.07,0.48,'terracotta'],[-0.43,1.43,0.12,0.72,'cream'],[-0.08,1.53,0.48,0.08,'teal'],[-0.08,1.29,0.56,0.08,'cream'],[0.43,1.43,0.12,0.68,'terracotta'],[0.76,1.43,0.2,0.22,'teal'],[1.05,1.45,0.08,0.58,'cream']];
      for(const [x,y,w,h,color] of tools)add(box(w,h,0.08,color),x,y,0.16);add(box(2.45,0.12,0.22,'ink'),0,0.45,0.18);break;
    }
    case 'partsShelf':
      for(const x of [-1.05,1.05]){add(box(0.1,2.2,0.68,'ink'),x,0,0);add(box(0.18,2.2,0.72,'slate'),x,0,0.04);}
      for(const y of [0.3,1,1.7]){add(box(2.2,0.09,0.72,'gritstone'),0,y,0);add(box(0.5,0.4,0.48,'rust'),-0.6,y+0.06,0);add(box(0.4,0.3,0.45,'sand'),0.1,y+0.06,0);add(box(0.35,0.45,0.42,'teal'),0.7,y+0.06,0);}break;
    case 'electronicsBench':
      add(box(2.15,0.78,0.9,'slate'),0,0,0);
      add(box(2.25,0.12,1.0,'ink'),0,0.78,0);
      add(box(0.82,0.055,0.62,'sage'),-0.35,0.88,-0.08);
      for(const x of [-0.62,-0.35,-0.08]) for(const z of [-0.25,0.02,0.29]) add(box(0.09,0.055,0.09,'teal'),x,0.92,z);
      add(box(0.52,0.36,0.12,'ink'),0.72,1.0,-0.12);
      add(box(0.4,0.2,0.045,'teal'),0.72,1.02,-0.045);
      add(box(0.16,0.055,0.12,'terracotta'),0.72,0.73,0.25);
      add(box(0.045,0.045,0.52,'cream'),0.95,0.12,0.12);
      add(box(0.045,0.045,0.52,'terracotta'),1.02,0.12,0.12);
      break;

  }
  return g;
}

/** A modular field-worker silhouette: layered workwear, hard-wearing boots and a visor. */
export function personObject(jacket: PaletteKey | string): THREE.Group {
  const g = new THREE.Group();
  const add = (o: THREE.Object3D, x: number, y: number, z: number) => { o.position.set(x,y,z); g.add(o); };
  add(box(0.22,0.18,0.34,'ink'),0,0.09,0);
  for(const side of [-1,1]) {
    add(box(0.18,0.68,0.22,'slate'),side*0.13,0.43,0);
    add(box(0.2,0.12,0.28,'ink'),side*0.13,0.08,0.02);
    add(box(0.13,0.2,0.13,'terracotta'),side*0.22,1.12,0);
  }
  add(box(0.42,0.64,0.27,jacket),0,1.08,0);
  add(box(0.46,0.12,0.3,'ink'),0,0.82,0);
  add(box(0.48,0.08,0.31,'teal'),0,1.31,0.02);
  add(box(0.18,0.28,0.16,'slate'),0.29,1.02,-0.04);
  add(box(0.18,0.32,0.16,'slate'),-0.29,1.02,-0.04);
  add(outlined(new THREE.IcosahedronGeometry(0.17,0),'sand'),0,1.58,0);
  add(box(0.28,0.09,0.22,'ink'),0,1.61,0.08);
  add(box(0.22,0.055,0.04,'teal'),0,1.62,0.2);
  add(box(0.16,0.05,0.1,'ink'),0,1.77,-0.01);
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
  const H=128, W=Math.round(H*aspect);
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='#171923';ctx.fillRect(0,0,W,H);
  ctx.strokeStyle='#39A9B5';ctx.lineWidth=4;ctx.strokeRect(7,7,W-14,H-14);
  ctx.fillStyle='#D5D0C1';
  let size=64;ctx.font=`700 ${size}px "Josefin Sans", sans-serif`;
  while(ctx.measureText(text).width>W-40&&size>20){size-=2;ctx.font=`700 ${size}px "Josefin Sans", sans-serif`;}
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,W/2,H/2-size*0.02);
  ctx.fillStyle='#B76550';ctx.fillRect(14,H-20,W-28,5);
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;return tex;
}


/** Simple world-space camp marker and shelter; simulation data remains authoritative. */
export function settlementObject(settlement: Settlement): THREE.Group {
  const group = new THREE.Group(); group.position.set(settlement.x, 0, settlement.z); group.userData.settlementId = settlement.id;
  const earth = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.3, 0.08, 20), new THREE.MeshStandardMaterial({ color: 0x76654c, roughness: 1 }));
  earth.position.y = 0.04; group.add(earth);
  const stoneMaterial = new THREE.MeshStandardMaterial({ color: 0x77766d, roughness: 1 });
  for (let i = 0; i < 8; i++) { const angle = i * Math.PI / 4, stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), stoneMaterial); stone.position.set(Math.cos(angle) * 0.62, 0.12, Math.sin(angle) * 0.62); stone.scale.set(1.2, 0.7, 1); group.add(stone); }
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.65, 0.75), new THREE.MeshStandardMaterial({ color: 0x765137, roughness: 1 }));
  crate.position.set(-2.4, 0.34, -0.8); group.add(crate);
  const logMaterial = new THREE.MeshStandardMaterial({ color: 0x765137, roughness: 1 });
  for (const angle of [Math.PI / 4, -Math.PI / 4]) { const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.05, 6), logMaterial); log.rotation.z = Math.PI / 2; log.rotation.y = angle; log.position.y = 0.2; group.add(log); }
  if (settlement.shelterBuilt) {
    const tent = new THREE.Mesh(new THREE.ConeGeometry(2.15, 2.25, 4), new THREE.MeshStandardMaterial({ color: 0x8b7657, roughness: 1 }));
    tent.position.set(3.1, 1.13, 0.1); tent.rotation.y = Math.PI / 4; group.add(tent);
    const entrance = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.25, 0.08), new THREE.MeshStandardMaterial({ color: 0x302a22, roughness: 1 }));
    entrance.position.set(3.1, 0.62, 1.12); group.add(entrance);
  }
  return group;
}
