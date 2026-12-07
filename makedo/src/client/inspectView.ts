// Inspect mode on screen: the camera moves in close to one area of a rig at a time,
// a teal box marks the area, and a panel lists the checks you can do there.
// The rules (what each check finds, what tools it needs) live in sim/inspect.ts.

import * as THREE from 'three';
import { AREA_NAMES, AREA_ORDER, CHECKS, areaChecks, areaView, missingTool } from '../sim/inspect';
import { Sim, called } from '../sim/sim';
import type { NoteEntry, Vehicle } from '../sim/types';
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
    panel.addEventListener('pointerdown', (e) => {
      const t = e.target as HTMLElement;
      const arrow = t.closest('[data-step]') as HTMLElement | null;
      const row = t.closest('[data-i]') as HTMLElement | null;
      if (!arrow && !row) return;
      e.preventDefault();
      e.stopPropagation();
      if (arrow) this.control({ area: Number(arrow.dataset.step), check: 0, use: false });
      else if (row) {
        this.checkIdx = Number(row.dataset.i);
        this.control({ area: 0, check: 0, use: true });
      }
    });
  }

  get active() {
    return this.vehicleId !== undefined;
  }

  private get vehicle() {
    return this.vehicleId ? this.sim.vehicle(this.vehicleId) : undefined;
  }

  /** Start inspecting the rig next to you, at the area closest to where you stand. */
  open(camera: THREE.Camera) {
    const v = this.sim.inspectTarget();
    if (!v) return;
    const p = this.sim.state.player;
    const tmp = new THREE.Vector3();
    let best = 0;
    let bestD = Infinity;
    AREA_ORDER.forEach((a, i) => {
      toWorld(v, areaView(v, a).at, tmp);
      const d = Math.hypot(tmp.x - p.x, tmp.z - p.z);
      if (d < bestD) {
        best = i;
        bestD = d;
      }
    });
    this.vehicleId = v.id;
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
    this.marker.visible = false;
    this.panel.classList.add('hidden');
    this.lastHtml = '';
  }

  /** Step through areas (left/right) and checks (up/down), and do the chosen check. */
  control(step: { area: number; check: number; use: boolean }) {
    const v = this.vehicle;
    if (!v) return;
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

  private panelHtml(v: Vehicle) {
    const area = AREA_ORDER[this.areaIdx];
    const kb = (c: Parameters<InspectView['keyLabel']>[0]) => `<kbd>${this.keyLabel(c)}</kbd>`;
    const rows = areaChecks(area)
      .map((c, i) => {
        const note = this.sim.state.notebook.find((e) => e.vehicle === v.id && e.area === area && e.check === c);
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
