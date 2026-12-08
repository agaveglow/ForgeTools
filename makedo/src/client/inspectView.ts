// Inspect mode on screen: the camera moves in close to one area of a rig at a time,
// a teal box marks the area, and a panel lists the checks you can do there.
// The rules (what each check finds, what tools it needs) live in sim/inspect.ts.

import * as THREE from 'three';
import { AREA_NAMES, AREA_ORDER, CHECKS, areaChecks, areaView, missingTool } from '../sim/inspect';
import { carryDef } from '../sim/data/items';
import { MODULES } from '../sim/data/modules';
import { assessGenerator, componentAssemblyPosition, effectiveSectionCondition, sectionAssemblyPosition } from '../sim/building';
import { Sim, called } from '../sim/sim';
import type { BuildAssembly, NoteEntry, Vehicle } from '../sim/types';
import { PALETTE } from './palette';

interface Local {
  x: number;
  y: number;
  z: number;
}

/** A point on a rig (its own space) to the world, standing on the ground at height base. */
function toWorld(v: Vehicle, p: Local, out: THREE.Vector3, base = 0) {
  const c = Math.cos(v.rot);
  const s = Math.sin(v.rot);
  return out.set(v.x + p.x * c + p.z * s, base + p.y, v.z - p.x * s + p.z * c);
}

export class InspectView {
  /** The rig being inspected, or undefined when not in inspect mode. */
  vehicleId?: string;
  assemblyId?: string;
  private sectionStack: string[] = [];
  private selectedComponentId?: string;
  private assemblyCursor = 0;
  private areaIdx = 0;
  private checkIdx = 0;
  /** A message for a check that couldn't be done (missing tool). */
  private message = '';
  private marker: THREE.LineSegments;
  private camPos = new THREE.Vector3();
  private camAt = new THREE.Vector3();
  private lastHtml = '';

  constructor(
    private sim: Sim,
    scene: THREE.Scene,
    private panel: HTMLElement,
    private keyLabel: (c: 'left' | 'right' | 'forward' | 'back' | 'interact' | 'inspect') => string,
  ) {
    const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.9, 0.9, 0.9));
    const mat = new THREE.LineBasicMaterial({ color: PALETTE.teal, depthTest: false, transparent: true });
    this.marker = new THREE.LineSegments(geo, mat);
    this.marker.renderOrder = 10;
    this.marker.visible = false;
    scene.add(this.marker);

    // Tap (or click) the arrows to change area, or a check to do it.
    panel.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      const arrow = t.closest('[data-step]') as HTMLElement | null;
      const row = t.closest('[data-i]') as HTMLElement | null;
      const section = t.closest('[data-section]') as HTMLElement | null;
      const component = t.closest('[data-component]') as HTMLElement | null;
      const back = t.closest('[data-back]') as HTMLElement | null;
      const remove = t.closest('[data-remove]') as HTMLElement | null;
      const replace = t.closest('[data-replace]') as HTMLElement | null;
      const disconnect = t.closest('[data-disconnect]') as HTMLElement | null;
      if (!arrow && !row && !section && !component && !back && !remove && !replace && !disconnect) return;
      e.preventDefault();
      e.stopPropagation();
      if (replace && this.assemblyId && this.selectedComponentId) {
        try {
          this.sim.replaceAssemblyComponent(this.assemblyId, this.selectedComponentId, replace.dataset.replace!, this.sim.player().id);
          this.message = 'Component replaced. The previous part has been returned to the ground.';
        } catch (error) {
          this.message = error instanceof Error ? error.message : 'Could not replace that component.';
        }
        this.lastHtml = '';
      } else if (remove && this.assemblyId) {
        try {
          this.sim.removeAssemblyComponent(this.assemblyId, remove.dataset.remove!, this.sim.player().id);
          this.message = 'Component removed and returned to the ground.';
        } catch (error) {
          this.message = error instanceof Error ? error.message : 'Could not remove that component.';
        }
        this.selectedComponentId = undefined;
        this.lastHtml = '';
      } else if (disconnect && this.assemblyId) {
        try {
          this.sim.disconnectAssemblyConnection(this.assemblyId, disconnect.dataset.disconnect!, this.sim.player().id, disconnect.dataset.method === 'weld' ? 'weld' : 'bolt');
          this.message = disconnect.dataset.method === 'weld' ? 'Weld cut. Scrap consumed.' : 'Bolt undone.';
        } catch (error) {
          this.message = error instanceof Error ? error.message : 'Could not undo that connection.';
        }
        this.selectedComponentId = undefined;
        this.lastHtml = '';
      } else if (section) {
        this.selectedComponentId = undefined;
        this.sectionStack.push(section.dataset.section!);
        this.assemblyCursor = 0;
      } else if (component) {
        this.selectedComponentId = component.dataset.component;
        this.assemblyCursor = 0;
      } else if (back) {
        if (this.selectedComponentId) this.selectedComponentId = undefined;
        else this.sectionStack.pop();
        this.assemblyCursor = 0;
      } else if (arrow) this.control({ area: Number(arrow.dataset.step), check: 0, use: false });
      else if (row) {
        this.checkIdx = Number(row.dataset.i);
        this.control({ area: 0, check: 0, use: true });
      }
    });
  }

  get active() {
    return this.vehicleId !== undefined || this.assemblyId !== undefined;
  }

  private get vehicle() {
    return this.vehicleId ? this.sim.vehicle(this.vehicleId) : undefined;
  }

  private get assembly(): BuildAssembly | undefined {
    return this.assemblyId
      ? this.sim.state.world.assemblies.find((item) => item.id === this.assemblyId)
      : undefined;
  }

  /** Start inspecting the rig next to you, at the area closest to where you stand. */
  open(camera: THREE.Camera) {
    const v = this.sim.inspectTarget();
    const assembly = v ? undefined : this.sim.inspectAssemblyTarget();
    if (!v && !assembly) return;
    const p = this.sim.player();
    const tmp = new THREE.Vector3();
    let best = 0;
    let bestD = Infinity;
    const vehicle = v;
    if (vehicle) {
      AREA_ORDER.forEach((a, i) => {
        toWorld(vehicle, areaView(vehicle, a).at, tmp);
        const d = Math.hypot(tmp.x - p.x, tmp.z - p.z);
        if (d < bestD) {
          best = i;
          bestD = d;
        }
      });
    }
    this.vehicleId = v?.id;
    this.assemblyId = assembly?.id;
    this.sectionStack = [];
    this.selectedComponentId = undefined;
    this.assemblyCursor = 0;
    this.areaIdx = best;
    this.resetOrbit();
    this.checkIdx = 0;
    this.message = '';
    // Start the camera move from wherever the camera is now.
    this.camPos.copy(camera.position);
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    this.camAt.copy(camera.position).addScaledVector(dir, 5);
  }

  close() {
    this.vehicleId = undefined;
    this.assemblyId = undefined;
    this.sectionStack = [];
    this.selectedComponentId = undefined;
    this.assemblyCursor = 0;
    this.marker.visible = false;
    this.panel.classList.add('hidden');
    this.lastHtml = '';
  }

  /** Step through areas (left/right) and checks (up/down), and do the chosen check. */
  control(step: { area: number; check: number; use: boolean }) {
    const v = this.vehicle;
    if (!v) {
      const assembly = this.assembly;
      if (assembly) this.controlAssembly(step, assembly);
      return;
    }
    if (step.area) {
      this.areaIdx = (this.areaIdx + step.area + AREA_ORDER.length) % AREA_ORDER.length;
      this.resetOrbit();
      this.checkIdx = 0;
      this.message = '';
    }
    const checks = areaChecks(AREA_ORDER[this.areaIdx]);
    if (step.check) {
      this.checkIdx = (this.checkIdx + step.check + checks.length) % checks.length;
      this.message = '';
    }
    if (step.use) {
      const r = this.sim.inspect(v.id, AREA_ORDER[this.areaIdx], checks[this.checkIdx]);
      this.message = r.done ? '' : r.text;
      if (!r.done && r.text === 'Too far away.') this.close();
    }
  }

  /** Keyboard/gamepad navigation through the currently open construction hierarchy. */
  private controlAssembly(step: { area: number; check: number; use: boolean }, assembly: BuildAssembly) {
    if (step.area < 0) {
      if (this.selectedComponentId) this.selectedComponentId = undefined;
      else this.sectionStack.pop();
      this.assemblyCursor = 0;
      this.lastHtml = '';
      return;
    }
    const parentId = this.sectionStack[this.sectionStack.length - 1] ?? null;
    const sections = (assembly.sections ?? []).filter((section) => section.parentId === parentId);
    const components = this.selectedComponentId
      ? []
      : assembly.components.filter((part) => (part.parentId ?? null) === parentId);
    const entries = [
      ...sections.map((section) => ({ type: 'section' as const, id: section.id })),
      ...components.map((part) => ({ type: 'component' as const, id: part.id })),
    ];
    if (step.check && entries.length) {
      this.assemblyCursor = (this.assemblyCursor + step.check + entries.length) % entries.length;
    }
    if (step.area > 0 || step.use) {
      const entry = entries[this.assemblyCursor];
      if (entry?.type === 'section') this.sectionStack.push(entry.id);
      else if (entry?.type === 'component') this.selectedComponentId = entry.id;
      this.assemblyCursor = 0;
    }
    this.lastHtml = '';
  }

  /** Your own turn round the area (drag) and zoom (pinch or wheel), on top of the set view. */
  private orbitYaw = 0;
  private orbitPitch = 0;
  private zoom = 1;

  private resetOrbit() {
    this.orbitYaw = 0;
    this.orbitPitch = 0;
    this.zoom = 1;
  }

  /** Drag to turn round the part; pinch or wheel to zoom. dx, dy in pixels. */
  orbit(dx: number, dy: number, zoom: number) {
    this.orbitYaw -= dx * 0.006;
    this.orbitPitch = Math.max(-0.6, Math.min(0.9, this.orbitPitch + dy * 0.004));
    this.zoom = Math.max(0.45, Math.min(1.8, this.zoom * (1 - zoom * 0.5)));
  }

  /** Move the camera in on the current area. Returns false if inspect mode ended. */
  update(camera: THREE.PerspectiveCamera, dt: number): boolean {
    const assembly = this.assembly;
    if (assembly) return this.updateAssembly(camera, dt, assembly);
    const v = this.vehicle;
    if (!v) {
      this.close();
      return false;
    }
    const area = AREA_ORDER[this.areaIdx];
    const view = areaView(v, area);
    const base = this.sim.groundY(v.x, v.z);
    const at = toWorld(v, view.at, new THREE.Vector3(), base);
    const from = toWorld(v, view.from, new THREE.Vector3(), base);
    // Swing the set view round the point you're looking at, and in or out.
    const off = from.clone().sub(at);
    const flat = Math.hypot(off.x, off.z);
    const yaw = Math.atan2(off.x, off.z) + this.orbitYaw;
    const pitch = Math.max(-0.2, Math.min(1.4, Math.atan2(off.y, flat) + this.orbitPitch));
    const dist = off.length() * this.zoom;
    from.set(at.x + Math.sin(yaw) * Math.cos(pitch) * dist, at.y + Math.sin(pitch) * dist, at.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    const k = Math.min(1, 5 * dt);
    this.camPos.lerp(from, k);
    this.camAt.lerp(at, k);
    camera.position.copy(this.camPos);
    camera.lookAt(this.camAt);
    this.marker.visible = true;
    this.marker.position.copy(at);
    this.marker.rotation.y = v.rot;

    const html = this.panelHtml(v);
    if (html !== this.lastHtml) {
      this.panel.innerHTML = html;
      this.lastHtml = html;
    }
    this.panel.classList.remove('hidden');
    return true;
  }

  /** Close-up inspection of a construction, drilling down through its real section tree. */
  private updateAssembly(camera: THREE.PerspectiveCamera, dt: number, assembly: BuildAssembly): boolean {
    const sectionId = this.sectionStack[this.sectionStack.length - 1];
    if (sectionId && !(assembly.sections ?? []).some((section) => section.id === sectionId)) {
      this.sectionStack = [];
    }
    const selectedId = this.sectionStack[this.sectionStack.length - 1];
    const selectedComponent = assembly.components.find((part) => part.id === this.selectedComponentId);
    if (this.selectedComponentId && !selectedComponent) this.selectedComponentId = undefined;
    const local = selectedComponent
      ? componentAssemblyPosition(assembly, selectedComponent)
      : selectedId
        ? sectionAssemblyPosition(assembly, selectedId)
        : { x: 0, y: 0, z: 0, rot: 0 };
    const c = Math.cos(assembly.rot);
    const s = Math.sin(assembly.rot);
    const at = new THREE.Vector3(
      assembly.x + local.x * c + local.z * s,
      assembly.y + local.y + 0.35,
      assembly.z - local.x * s + local.z * c,
    );
    const yaw = assembly.rot + local.rot + this.orbitYaw;
    const pitch = Math.max(-0.2, Math.min(1.4, 0.28 + this.orbitPitch));
    const distance = 2.8 * this.zoom;
    const from = new THREE.Vector3(
      at.x + Math.sin(yaw) * Math.cos(pitch) * distance,
      at.y + Math.sin(pitch) * distance,
      at.z + Math.cos(yaw) * Math.cos(pitch) * distance,
    );
    const k = Math.min(1, 5 * dt);
    this.camPos.lerp(from, k);
    this.camAt.lerp(at, k);
    camera.position.copy(this.camPos);
    camera.lookAt(this.camAt);
    this.marker.visible = true;
    this.marker.position.copy(at);
    this.marker.rotation.y = assembly.rot + local.rot;
    this.marker.scale.setScalar(selectedComponent ? 0.48 : selectedId ? 0.9 : 1.35);
    const html = this.assemblyPanelHtml(assembly);
    if (html !== this.lastHtml) {
      this.panel.innerHTML = html;
      this.lastHtml = html;
    }
    this.panel.classList.remove('hidden');
    return true;
  }

  private assemblyPanelHtml(assembly: BuildAssembly) {
    const selectedId = this.sectionStack[this.sectionStack.length - 1] ?? null;
    const selected = (assembly.sections ?? []).find((section) => section.id === selectedId);
    const selectedComponent = assembly.components.find((part) => part.id === this.selectedComponentId);
    const parentName = selectedComponent
      ? carryDef(selectedComponent.thing.def).name
      : selected?.name ?? 'Construction';
    const sections = selectedComponent ? [] : (assembly.sections ?? []).filter((section) => section.parentId === selectedId);
    const components = selectedComponent ? [] : assembly.components.filter((part) => (part.parentId ?? null) === selectedId);
    const sectionRows = sections.map((section, index) => {
      const condition = Math.round(effectiveSectionCondition(assembly, section.id) * 100);
      const selectedRow = !selectedComponent && this.assemblyCursor === index;
      return `<li data-section="${this.escapeHtml(section.id)}" class="${selectedRow ? 'sel' : ''}"><div class="row"><span class="pick">${selectedRow ? '&#9654;' : ''}</span><span>${this.escapeHtml(section.name)}</span><span class="kg">${condition}%</span></div></li>`;
    }).join('');
    const canModify = assembly.owner === this.sim.player().id;
    const componentRows = components.map((part, index) => {
      const condition = typeof part.thing.condition === 'number' ? part.thing.condition : 1;
      const word = condition >= 0.85 ? 'Good' : condition >= 0.6 ? 'Used' : condition >= 0.3 ? 'Worn' : 'Scrap';
      const selectedRow = !selectedComponent && this.assemblyCursor === sections.length + index;
      const action = canModify
        ? `<button class="component-remove" data-remove="${this.escapeHtml(part.id)}">Remove</button>`
        : '';
      return `<li data-component="${this.escapeHtml(part.id)}" class="${selectedRow ? 'sel' : ''}"><div class="row"><span class="pick">${selectedRow ? '&#9654;' : ''}</span><span>${this.escapeHtml(carryDef(part.thing.def).name)}</span><span class="kg">${word} · ${Math.round(condition * 100)}%</span>${action}</div></li>`;
    }).join('');
    const back = selected || selectedComponent ? '<button class="arrow" data-back>&#9664; Back</button>' : '';
    const visibleConnections = selectedComponent
      ? assembly.connections.filter((joint) => joint.a === selectedComponent.id || joint.b === selectedComponent.id)
      : !selectedId ? assembly.connections : [];
    const connectionRows = visibleConnections.map((joint) => {
      const a = assembly.components.find((part) => part.id === joint.a);
      const b = assembly.components.find((part) => part.id === joint.b);
      const aName = a ? carryDef(a.thing.def).name : 'Missing part';
      const bName = b ? carryDef(b.thing.def).name : 'Missing part';
      const undo = canModify && (joint.method === 'bolt' || joint.method === 'weld')
        ? `<button class="component-remove" data-disconnect="${this.escapeHtml(joint.id)}" data-method="${joint.method}">${joint.method === 'bolt' ? 'Undo bolt' : 'Cut weld (welder + scrap)'}</button>`
        : '';
      const method = joint.method === 'bolt' ? 'Bolted' : joint.method === 'weld' ? 'Welded' : joint.method;
      return `<li><div class="row"><span>${this.escapeHtml(aName)} ↔ ${this.escapeHtml(bName)}</span><span class="kg">${this.escapeHtml(method)}</span>${undo}</div></li>`;
    }).join('');
    const cutHint = visibleConnections.some((joint) => joint.method === 'weld')
      ? '<div class="assembly-note">Cutting a weld requires the welder selected and one scrap bundle.</div>'
      : '';
    const connectionPanel = connectionRows
      ? `<div class="assembly-connections"><b>Connections</b><ul>${connectionRows}</ul>${cutHint}</div>`
      : '';
    const generator = assembly.function === 'generator' && !selectedId && !selectedComponent
      ? assessGenerator(assembly, MODULES)
      : undefined;
    const generatorStatus = generator ? ({
      incomplete: 'Incomplete',
      disconnected: 'Disconnected',
      damaged: 'Severely damaged',
      degraded: 'Needs repair',
      ready: 'Mechanically assembled',
    } as const)[generator.status] : '';
    const generatorSummary = generator ? `<div class="assembly-check">
      <div><b>Generator structure: ${generatorStatus}</b></div>
      <div class="assembly-check-grid">
        <span>Engine</span><b>${Math.round(generator.engineCondition * 100)}%</b>
        <span>Alternator</span><b>${Math.round(generator.alternatorCondition * 100)}%</b>
        <span>Mounting frame</span><b>${Math.round(generator.mountingCondition * 100)}%</b>
      </div>
      ${generator.reasons.length ? `<div class="assembly-reasons">${generator.reasons.map((reason) => this.escapeHtml(reason)).join(' · ')}</div>` : ''}
      <div class="assembly-note">Structural check only. Fuel supply, wiring and operating load are not yet tested.</div>
    </div>` : '';
    const sectionDetail = selected && !selectedComponent ? (() => {
      const effective = Math.round(effectiveSectionCondition(assembly, selected.id) * 100);
      const own = Math.round(selected.condition * 100);
      const repairHint = canModify && selected.condition < 0.999
        ? 'Equip the welder and carry scrap. Hold Use close to this section to restore 25% structural condition per bundle.'
        : 'Effective condition includes this section and its contents.';
      return `<div class="component-detail">
        <b>Section inspection</b>
        <div class="assembly-check-grid">
          <span>Section condition</span><b>${own}%</b>
          <span>Effective condition</span><b>${effective}%</b>
          <span>Direct components</span><b>${components.length}</b>
          <span>Subsections</span><b>${sections.length}</b>
        </div>
        <div class="assembly-note">${repairHint}</div>
      </div>`;
    })() : '';
    const componentDetail = selectedComponent ? (() => {
      const condition = typeof selectedComponent.thing.condition === 'number' ? selectedComponent.thing.condition : 1;
      const pose = componentAssemblyPosition(assembly, selectedComponent);
      const kind = carryDef(selectedComponent.thing.def).kind;
      const repairable = kind === 'material' || kind === 'part' || kind === 'module';
      const repairHint = canModify && repairable && condition < 0.999
        ? 'Equip the welder and carry scrap. Hold Use close to this component to restore 25% condition per bundle.'
        : 'Condition is assessed by the construction and its structural function.';
      const replacement = canModify ? this.sim.findAssemblyReplacement(assembly.id, selectedComponent.id, this.sim.player().id) : undefined;
      const replaceAction = replacement
        ? `<button class="component-remove" data-replace="${this.escapeHtml(replacement.id)}">Replace with ${this.escapeHtml(carryDef(replacement.thing.def).name)}</button>`
        : '';
      const componentJoints = assembly.connections.filter((joint) => joint.a === selectedComponent.id || joint.b === selectedComponent.id);
      const replacementBlock = !this.sim.carrying('socketSet')
        ? 'Select and carry a socket set to replace a fitted component.'
        : componentJoints.some((joint) => joint.method !== 'bolt')
          ? 'Disconnect welded or service connections before replacing this component.'
          : 'Place a compatible loose material, part or module nearby to replace this component.';
      const replacementNote = canModify && repairable && !replacement
        ? `<div class="assembly-note">${this.escapeHtml(replacementBlock)}</div>`
        : '';
      return `<div class="component-detail">
        <b>Component inspection</b>
        <div class="assembly-check-grid">
          <span>Condition</span><b>${Math.round(condition * 100)}%</b>
          <span>Position in assembly</span><b>${pose.x.toFixed(2)}, ${pose.y.toFixed(2)}, ${pose.z.toFixed(2)} m</b>
          <span>Connections</span><b>${assembly.connections.filter((joint) => joint.a === selectedComponent.id || joint.b === selectedComponent.id).length}</b>
        </div>
        <div class="assembly-note">${repairHint}</div>
        ${replaceAction}
        ${replacementNote}
        ${canModify ? `<button class="component-remove" data-remove="${this.escapeHtml(selectedComponent.id)}">Remove component</button>` : ''}
      </div>`;
    })() : '';
    return `<div class="title">Inspecting construction</div>
      <h2>${back} ${this.escapeHtml(parentName)}</h2>
      ${generatorSummary}
      ${sectionDetail}
      ${componentDetail}
      <ul>${sectionRows}${componentRows || (!sections.length && !selectedComponent ? '<li class="off">No components in this section</li>' : '')}</ul>
      ${connectionPanel}
      ${this.message ? `<div class="msg">${this.escapeHtml(this.message)}</div>` : ''}
      <div class="keys touch-help">Tap a section or component to inspect it &middot; drag to turn &middot; pinch to zoom &middot; close inspection when done</div>
      <div class="keys key-help">${this.keyLabel('forward')}/${this.keyLabel('back')} choose &middot; ${this.keyLabel('right')} or ${this.keyLabel('interact')} inspect &middot; ${this.keyLabel('left')} back &middot; ${this.keyLabel('inspect')} done</div>`;
  }

  private escapeHtml(value: string): string {
    return value.replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[char]!);
  }

  private panelHtml(v: Vehicle) {
    const area = AREA_ORDER[this.areaIdx];
    const kb = (c: Parameters<InspectView['keyLabel']>[0]) => `<kbd>${this.keyLabel(c)}</kbd>`;
    const rows = areaChecks(area)
      .map((c, i) => {
        const note = this.sim.player().notebook.find((e) => e.vehicle === v.id && e.area === area && e.check === c);
        const tool = missingTool(c, (id) => this.sim.carrying(id));
        const mark = note ? (note.problem ? '<span class="mark bad">&#10005;</span>' : '<span class="mark ok">&#10003;</span>') : '<span class="mark"></span>';
        const sel = i === this.checkIdx;
        return `<li data-i="${i}" class="${sel ? 'sel' : ''}${tool ? ' off' : ''}">
          <div class="row"><span class="pick">${sel ? '&#9654;' : ''}</span>${mark}<span>${CHECKS[c].label}${tool ? ` (needs a ${tool.toLowerCase()})` : ''}</span></div>
          ${note ? `<div class="found">${note.text}</div>` : ''}</li>`;
      })
      .join('');
    return `<div class="title">Inspecting ${called(v)}</div>
      <h2><span class="arrow" data-step="-1">&#9664;</span> ${AREA_NAMES[area]} <span class="arrow" data-step="1">&#9654;</span></h2>
      <ul>${rows}</ul>
      ${this.message ? `<div class="msg">${this.message}</div>` : ''}
      <div class="keys touch-help">Tap a check to do it &middot; drag to turn &middot; pinch to zoom &middot; ${kb('inspect')} when done</div>
      <div class="keys key-help">${kb('left')}${kb('right')} area &nbsp; ${kb('forward')}${kb('back')} choose &nbsp; ${kb('interact')} check &nbsp; ${kb('inspect')} done</div>`;
  }
}

/** The job notebook: what you've found, rig by rig, problems first. */
export function notebookHtml(sim: Sim, notebook: NoteEntry[]) {
  if (!notebook.length) {
    return '<h2>Job notebook</h2><p class="note">Nothing yet. Walk up to your van and inspect it to find out what\'s wrong.</p>';
  }
  const byRig = new Map<string, NoteEntry[]>();
  for (const e of notebook) byRig.set(e.vehicle, [...(byRig.get(e.vehicle) ?? []), e]);
  const sections = [...byRig.entries()].map(([id, entries]) => {
    const v = sim.vehicle(id);
    const name = v ? called(v) : id;
    // Two clues to the same fault (a flat reading and "just a click") are one problem.
    const problems = new Set(entries.filter((e) => e.problem).map((e) => e.fault ?? `${e.area}:${e.check}`)).size;
    const sorted = [...entries].sort((a, b) => Number(b.problem) - Number(a.problem));
    const lines = sorted
      .map((e) => `<li class="${e.problem ? 'bad' : 'ok'}"><span class="mark ${e.problem ? 'bad' : 'ok'}">${e.problem ? '&#10005;' : '&#10003;'}</span>
        <div><div class="what">${Sim.noteLabel(e.area, e.check)}</div><div class="found">${e.text}</div></div></li>`)
      .join('');
    const head = name.charAt(0).toUpperCase() + name.slice(1);
    return `<h3>${head}</h3><div class="count">${problems ? `${problems} problem${problems > 1 ? 's' : ''} found` : 'Nothing wrong found yet'}</div><ul>${lines}</ul>`;
  });
  return `<h2>Job notebook</h2>${sections.join('')}`;
}
