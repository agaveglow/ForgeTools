// The 3D client: draws the sim's state and sends it actions. No game rules here.

import * as THREE from 'three';
import { carryDef } from '../sim/data/items';
import { rigStats, type RigProblem } from '../sim/rig';
import type { CarriedItem } from '../sim/types';
import { RULES, Sim, clockParts } from '../sim/sim';
import { applyPack, readPack } from '../sim/content';
import { shared } from './clearLine';
import { Input } from './input';
import { QUALITY_NAMES, loadQuality, qualitySettings, saveQuality, type QualityLevel } from './quality';
import { TouchControls } from './touch';
import { VOXEL_LOOK, voxelize, workDetail } from './voxel';
import { InspectView, notebookHtml } from './inspectView';
import { ThingsView } from './thingsView';
import { TOOLS, TOOL_ORDER } from '../sim/data/tools';
import { lightingAt } from './palette';
import { RopeView } from './rope';
import { buildRig } from './rigView';
import { buildWorldView, personObject } from './worldView';
import { IndexedDbSaveStore, type SaveBundle } from '../platform/saveStore';

const SEED = 1;
const MPH = 2.237; // m/s to miles per hour

/** What the dashboard says about each problem the sim reports. Order: most serious first. */
const PROBLEM_TEXT: Record<RigProblem, string> = {
  noEngine: 'there is no engine',
  noDrivetrain: 'there is no gearbox',
  batteryMissing: 'no battery',
  batteryFlat: 'the battery is flat (just a click)',
  tankEmpty: 'the tank is empty',
  wheelMissing: 'a wheel is missing',
  wheelWontFit: "a wheel doesn't fit the hub",
  brakesSeized: 'a brake is seized on',
  brakesWorn: 'the brakes are metal on metal',
  exhaustHoled: 'the exhaust is blowing',
  exhaustMissing: 'no exhaust',
  wheelLoose: 'a wheel wobbles (a nut is loose?)',
  brakesLoose: 'a clunk from the front brake when you stop',
  batteryLoose: 'something rattles under the bonnet',
  exhaustLoose: 'the exhaust rattles underneath',
};

/** Condition in words: the bag never shows numbers. */
function conditionWord(c: number) {
  return c >= 0.85 ? 'good' : c >= 0.6 ? 'used' : c >= 0.3 ? 'worn' : 'scrap';
}

/** The bag panel: like items grouped, heaviest first, with the weight you're carrying. */
function bagHtml(bag: CarriedItem[], weight: number, capacity: number) {
  const groups = new Map<string, CarriedItem[]>();
  for (const it of bag) groups.set(it.def, [...(groups.get(it.def) ?? []), it]);
  const rows = [...groups.values()]
    .sort((a, b) => carryDef(b[0].def).weight * b.length - carryDef(a[0].def).weight * a.length)
    .map((items) => {
      const d = carryDef(items[0].def);
      const count = items.length > 1 ? ` &times;${items.length}` : '';
      const kg = d.weight * items.length;
      const cond = items[0].def === 'fuelCan'
        ? `<span class="cond">${items.reduce((sum, item) => sum + (item.fuel ?? 1), 0).toFixed(1)} cans</span>`
        : d.kind === 'tool' || d.kind === 'part' ? `<span class="cond">${conditionWord(items[0].condition)}</span>` : '';
      return `<li><div class="row"><span class="name">${d.name}${count}</span>${cond}<span class="kg">${Number.isInteger(kg) ? kg : kg.toFixed(1)} kg</span></div>`
        + (d.note ? `<div class="note">${d.note}</div>` : '') + '</li>';
    })
    .join('');
  const full = Math.min(1, weight / capacity);
  return `<h2>Bag</h2>
    <div class="weight"><div class="fuel-bar"><div class="fuel-fill${full > 0.9 ? ' low' : ''}" style="width:${full * 100}%"></div></div>
    <span>${weight.toFixed(1)} / ${capacity} kg</span></div>
    <ul>${rows || '<li class="note">Empty</li>'}</ul>`;
}

/**
 * Mod packs: any listed in packs/index.json (an array of folder names under public/packs/),
 * plus any named in the address, e.g. ?packs=example. Applied before the world is made.
 */
async function loadModPacks() {
  const read = (id: string) => async (name: string) => {
    const r = await fetch(`packs/${id}/${name}`).catch(() => undefined);
    // A missing file is fine (some web servers answer with the game's page instead of "not found").
    return r?.ok && r.headers.get('content-type')?.includes('json') ? r.text() : undefined;
  };
  let ids: string[] = [];
  try {
    const r = await fetch('packs/index.json');
    if (r.ok) ids = await r.json();
  } catch {
    // No list: just the base game.
  }
  const fromUrl = new URLSearchParams(location.search).get('packs');
  if (fromUrl) ids.push(...fromUrl.split(',').filter(Boolean));
  for (const id of ids) {
    try {
      applyPack(await readPack(read(id)));
    } catch (e) {
      console.warn(`Pack "${id}" didn't load:`, e);
    }
  }
}

async function start() {
  // Make sure the sign font is ready before signs are painted.
  try {
    await Promise.race([
      document.fonts.load('700 64px "Josefin Sans"'),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
  } catch {
    // Fall back to the default font.
  }

  await loadModPacks();
  const saveStore = new IndexedDbSaveStore();
  let loadedSave: SaveBundle | undefined;
  let saveWarning = '';
  let saveBlocked = false;
  try {
    loadedSave = await saveStore.load();
  } catch (error) {
    saveWarning = error instanceof Error ? error.message : 'Local save storage is unavailable.';
    saveBlocked = true;
    console.warn('MakeDo could not load its local save:', error);
  }
  let sim: Sim;
  if (loadedSave) {
    try {
      sim = await Sim.load(loadedSave.world);
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Unknown save validation error.';
      saveWarning = `The saved world could not be loaded: ${reason} The existing save has been left untouched. Use Save now only if you intend to replace it with a new world.`;
      saveBlocked = true;
      loadedSave = undefined;
      sim = await Sim.create(SEED);
      console.warn('MakeDo kept an invalid saved world untouched and started a fresh session:', error);
    }
  } else {
    sim = await Sim.create(SEED);
  }
  let profile = loadedSave?.profile ?? sim.saveProfile();
  if (profile.name) sim.player().name = profile.name;
  const app = document.getElementById('app')!;

  // ── Renderer, scene, camera ───────────────────────────────
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  app.appendChild(renderer.domElement);

  // Mobile browsers change the visible viewport as their address bars appear/disappear.
  // Listen to both the layout and visual viewport so rotation and browser chrome never
  // leave the camera or drawing buffer stuck at the previous dimensions.
  const viewport = () => {
    const visual = window.visualViewport;
    const width = Math.max(1, Math.round(visual?.width ?? window.innerWidth));
    const height = Math.max(1, Math.round(visual?.height ?? window.innerHeight));
    return { width, height };
  };
  const initialViewport = viewport();
  renderer.setSize(initialViewport.width, initialViewport.height);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xdceff0, shared.uFogNear.value, shared.uFogFar.value);
  const camera = new THREE.PerspectiveCamera(55, initialViewport.width / initialViewport.height, 0.1, 600);
  let resizeFrame = 0;
  const syncViewport = () => {
    if (resizeFrame) cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      const { width, height } = viewport();
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    });
  };
  window.addEventListener('resize', syncViewport, { passive: true });
  window.addEventListener('orientationchange', syncViewport, { passive: true });
  window.visualViewport?.addEventListener('resize', syncViewport, { passive: true });
  window.visualViewport?.addEventListener('scroll', syncViewport, { passive: true });
  if (typeof ResizeObserver !== 'undefined') {
    const appResizeObserver = new ResizeObserver(syncViewport);
    appResizeObserver.observe(app);
  }

  const view = buildWorldView(sim.state.world);
  scene.add(view.root);

  // Sign boards are plain textured planes; collect their materials to tint at night.
  const signMats: THREE.MeshBasicMaterial[] = [];
  view.root.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshBasicMaterial && o.material !== view.mist) signMats.push(o.material);
  });

  const playerObj = personObject('terracotta');
  if (VOXEL_LOOK) voxelize(playerObj);
  scene.add(playerObj);

  // ── HUD ───────────────────────────────────────────────────
  const input = new Input(renderer.domElement);
  document.body.classList.toggle('touch', input.touch);
  const k = (c: Parameters<Input['label']>[0]) => `<kbd>${input.label(c)}</kbd>`;
  const hud = document.createElement('div');
  hud.className = 'hud';
  hud.innerHTML = `
    <div class="clock panel"><span class="day heading"></span><span class="time"></span><span class="mood"></span><span class="save-state" aria-live="polite"></span></div>
    <div class="place panel"></div>
    <div class="bag panel hidden"></div>
    <div class="inspect panel hidden"></div>
    <div class="notebook panel hidden"></div>
    <div class="help panel walk-help">
      ${k('forward')}${k('left')}${k('back')}${k('right')} walk &nbsp; ${k('run')} run &nbsp; ${k('inventory')} bag &nbsp; ${k('notebook')} notebook &nbsp;
      mouse or <kbd>←</kbd><kbd>→</kbd> look &nbsp; <kbd>Esc</kbd> free the mouse
    </div>
    <div class="help panel drive-help hidden">
      ${k('forward')} accelerate &nbsp; ${k('back')} brake / reverse &nbsp; ${k('left')}${k('right')} steer &nbsp;
      ${k('handbrake')} handbrake &nbsp; mouse to look back<br>Towing: get out, stand at the back of the van, ${k('tow')} hooks up the rope
    </div>
    <div class="prompt panel hidden"></div>
    <div class="work panel hidden"><div class="work-text"></div><div class="fuel-bar"><div class="fuel-fill work-fill"></div><div class="torque-zone hidden"></div><div class="torque-mark hidden"></div></div></div>
    <div class="said panel hidden"></div>
    <div class="toolbar"></div>
    <div class="dash panel hidden">
      <div class="speed"><span class="mph"></span><span class="unit">mph</span></div>
      <div class="fuel"><span class="fuel-label">Fuel</span><div class="fuel-bar"><div class="fuel-fill"></div></div><span class="fuel-text"></span></div>
      <div class="warn hidden"></div>
      <div class="towing hidden">&#9650; Towing: max 27 mph, double fuel</div>
    </div>
    <div class="click-to-play panel">
      <h1>Make Do</h1>
      <p>Get it running &middot; a junkland in a hollow on the moor &middot; prototype 0.1</p>
      <p><b class="start-text">Click to start</b></p>
      <div class="menu-options">
        <div class="menu-row"><span>Graphics</span>${(Object.keys(QUALITY_NAMES) as QualityLevel[])
          .map((l) => `<button class="tbtn" data-quality="${l}">${QUALITY_NAMES[l]}</button>`).join('')}</div>
        <p class="note quality-note"></p>
        <div class="menu-row"><span>Game</span><button class="tbtn save-now">Save now</button></div>
        <p class="note save-note"></p>
      </div>
    </div>
  `;
  document.body.appendChild(hud);
  const q = (sel: string) => hud.querySelector(sel) as HTMLElement;
  const elDay = q('.day');
  const elTime = q('.time');
  const elMood = q('.mood');
  const elSaveState = q('.save-state');
  const elSaveNote = q('.save-note');
  let saving = false;
  let saveQueued = false;
  let saveElapsed = 0;
  const saveGame = async (manual = false) => {
    if (saveBlocked && !manual) return;
    if (saving) { saveQueued = true; return; }
    saving = true;
    elSaveState.textContent = 'Saving…';
    try {
      do {
        saveQueued = false;
        const player = sim.player();
        profile = { ...profile, id: player.id, name: player.name ?? profile.name };
        await saveStore.save({ version: 1, savedAt: Date.now(), profile, world: sim.saveWorld() });
        saveBlocked = false;
      } while (saveQueued);
      const savedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      elSaveState.textContent = `Saved ${savedAt}`;
      elSaveNote.textContent = `Saved on this device at ${savedAt}.`;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown storage error.';
      elSaveState.textContent = 'Save failed';
      elSaveNote.textContent = `Could not save: ${message}`;
      console.error('MakeDo save failed:', error);
    } finally {
      saving = false;
    }
  };
  elSaveState.textContent = saveWarning ? 'Save unavailable' : loadedSave ? 'Loaded' : 'New game';
  elSaveNote.textContent = saveWarning || (loadedSave ? 'Your previous world was restored.' : 'Your world will be saved automatically on this device.');
  hud.querySelector('.save-now')!.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    void saveGame(true);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void saveGame();
  });
  window.addEventListener('pagehide', () => { void saveGame(); });
  const elPlace = q('.place');
  const elClick = q('.click-to-play');
  const touchControls = new TouchControls(input, hud);
  // On a phone the first tap starts the game (and goes full screen where the browser allows it).
  const startTouch = () => {
    if (!input.touch || input.started) return;
    input.started = true;
    document.documentElement.requestFullscreen?.().catch(() => {});
  };
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse') input.touch = true;
    // Tapping the menu's own buttons changes a setting; it doesn't start the game.
    if ((e.target as HTMLElement).closest('.menu-options')) return;
    startTouch();
  });

  // ── Graphics quality (in the pause menu) ──────────────────
  let quality = loadQuality();
  let frameCap = 0;
  const QUALITY_NOTE: Record<QualityLevel, string> = {
    low: 'Low: softer picture, shorter view, 30 frames a second. Best for older phones and battery.',
    medium: 'Medium: a bit softer picture and view distance. Good for most phones.',
    high: 'High: sharpest picture and longest view.',
  };
  function applyQuality(level: QualityLevel) {
    quality = level;
    saveQuality(level);
    const s = qualitySettings(level);
    renderer.setPixelRatio(s.pixelRatio);
    syncViewport();
    frameCap = s.fps;
    shared.uFogNear.value = s.fogNear;
    shared.uFogFar.value = s.fogFar;
    const fog = scene.fog as THREE.Fog;
    fog.near = s.fogNear;
    fog.far = s.fogFar;
    camera.far = s.fogFar + 30; // nothing past the haze is drawn at all
    camera.updateProjectionMatrix();
    for (const o of view.props) o.visible = s.props;
    for (const b of hud.querySelectorAll<HTMLElement>('[data-quality]')) b.classList.toggle('on', b.dataset.quality === level);
    q('.quality-note').textContent = QUALITY_NOTE[level];
  }
  hud.querySelector('.menu-options')!.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('[data-quality]') as HTMLElement | null;
    if (b) applyQuality(b.dataset.quality as QualityLevel);
  });
  applyQuality(quality);
  let everStarted = false;
  // Tap a tool on the tool bar to take it out (or click it with the mouse).
  elToolbarClick();
  function elToolbarClick() {
    const bar = hud.querySelector('.toolbar') as HTMLElement;
    bar.addEventListener('pointerdown', (e) => {
      const slot = (e.target as HTMLElement).closest('[data-tool]') as HTMLElement | null;
      if (!slot) return;
      e.preventDefault();
      e.stopPropagation();
      startTouch();
      const c = `tool${slot.dataset.tool}` as 'tool1';
      input.buttonDown(c);
      input.buttonUp(c);
    });
  }
  const elWalkHelp = q('.walk-help');
  const elDriveHelp = q('.drive-help');
  const elPrompt = q('.prompt');
  const elDash = q('.dash');
  const elMph = q('.mph');
  const elFuelFill = q('.fuel-fill');
  const elFuelText = q('.fuel-text');
  const elTowing = q('.towing');
  const elWarn = q('.warn');
  const elBag = q('.bag');
  let bagOpen = false;
  let lastBag = '';
  const elNotebook = q('.notebook');
  let notebookOpen = false;
  let lastNotebook = '';
  const inspect = new InspectView(sim, scene, q('.inspect'), (c) => input.label(c));
  const things = new ThingsView(sim, scene);
  const elWork = q('.work');
  const elWorkText = q('.work-text');
  const elWorkFill = q('.work-fill');
  const elZone = q('.torque-zone');
  const elMark = q('.torque-mark');
  const elSaid = q('.said');
  const elToolbar = q('.toolbar');
  let lastToolbar = '';
  const rope = new RopeView(scene);

  // Name labels over people, shown when you're close.
  const labels = view.npcs.map(({ npc }) => {
    const el = document.createElement('div');
    el.className = 'label panel hidden';
    el.innerHTML = `<div class="name">${npc.name}</div><div class="role">${npc.role}</div>`;
    hud.appendChild(el);
    return el;
  });

  // ── Camera ────────────────────────────────────────────────
  let camYaw = sim.player().rot; // camera sits behind the player to start
  let camPitch = 0.32;
  let camDist = 6;
  let lastMouseLook = -1e9; // when the player last looked around with the mouse
  const MOUSE_SENS = 0.0028;
  const raycaster = new THREE.Raycaster();

  // ── Main loop ─────────────────────────────────────────────
  let last = performance.now();
  let acc = 0;
  let lastPlace = '';
  let lastPrompt = '';
  const target = new THREE.Vector3();
  const wanted = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  let lastDrawn = 0;
  function frame(now: number) {
    document.getElementById('boot')?.remove(); // the loading screen, once the game is drawing
    // Low graphics caps the frame rate: skip this screen refresh if it's too soon.
    if (frameCap > 0 && now - lastDrawn < 1000 / frameCap - 2) {
      requestAnimationFrame(frame);
      return;
    }
    lastDrawn = now;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    saveElapsed += dt;
    if (saveElapsed >= 30) {
      saveElapsed = 0;
      void saveGame();
    }
    const p = sim.player();
    const driving = p.inVehicle ? sim.vehicle(p.inVehicle) : undefined;

    // Look around.
    const m = input.takeMouse();
    const zoom = input.takeZoom();
    if (inspect.active) {
      // In inspect mode, dragging turns round the part and pinching zooms.
      inspect.orbit(m.dx, m.dy, zoom);
    } else {
      if (m.dx !== 0 || m.dy !== 0) lastMouseLook = now;
      camYaw -= m.dx * MOUSE_SENS;
      camPitch = Math.max(-0.15, Math.min(1.2, camPitch + m.dy * MOUSE_SENS));
    }
    if (input.held('turnLeft')) camYaw += 2.2 * dt;
    if (input.held('turnRight')) camYaw -= 2.2 * dt;

    // Controls: walking moves relative to the camera; driving uses the pedals and wheel.
    const { x: ax, z: az } = input.axis();
    if (input.pressed('inspect')) {
      if (inspect.active) inspect.close();
      else if (!driving) inspect.open(camera);
    }
    if (inspect.active) {
      // Stand still while you look; the movement keys step through areas and checks.
      sim.send({ type: 'move', dirX: 0, dirZ: 0, run: false });
      inspect.control({
        area: (input.pressed('right') ? 1 : 0) - (input.pressed('left') ? 1 : 0),
        check: (input.pressed('back') ? 1 : 0) - (input.pressed('forward') ? 1 : 0),
        use: input.pressed('interact'),
      });
    } else if (driving) {
      sim.send({ type: 'move', dirX: 0, dirZ: 0, run: false });
      sim.send({ type: 'drive', throttle: az, steer: ax, handbrake: input.held('handbrake') });
    } else {
      const fwdX = Math.sin(camYaw);
      const fwdZ = Math.cos(camYaw);
      sim.send({
        type: 'move',
        dirX: fwdX * az - fwdZ * ax,
        dirZ: fwdZ * az + fwdX * ax,
        run: input.held('run'),
      });
    }
    // E works the tool you have out (or gets you in and out of the van). Not while inspecting.
    sim.send({ type: 'use', held: !inspect.active && input.held('interact') });
    TOOL_ORDER.forEach((t, i) => {
      if (!input.pressed(`tool${i + 1}` as 'tool1')) return;
      sim.send({ type: 'tool', tool: sim.player().tool === t ? undefined : t });
    });
    if (!inspect.active && input.pressed('tow')) sim.send({ type: 'tow' });
    if (input.pressed('notebook')) notebookOpen = !notebookOpen;
    if (input.pressed('inventory')) bagOpen = !bagOpen;
    // The menu (Esc, or ☰ on a phone) pauses the game.
    if (input.pressed('menu')) {
      if (input.touch) input.started = false;
      else document.exitPointerLock?.();
    }
    const paused = !input.active;
    if (!paused) everStarted = true;
    input.endFrame();

    // Run the sim in fixed steps so it behaves the same on any machine. Nothing moves while paused.
    acc = paused ? 0 : acc + dt;
    while (acc >= RULES.dt) {
      sim.step();
      acc -= RULES.dt;
    }

    // Vehicles.
    for (const vv of view.vehicles) {
      const v = vv.vehicle;
      if (vv.rev !== v.rev) {
        // A part or module was swapped: redraw this rig from its new parts.
        view.root.remove(vv.object);
        Object.assign(vv, buildRig(v));
        if (VOXEL_LOOK) voxelize(vv.object, undefined, v.cuts);
        view.root.add(vv.object);
      }
      // Sit on the ground, tilted to the slope under the wheels.
      const st = rigStats(v);
      const fx = Math.sin(v.rot) * st.length * 0.4;
      const fz = Math.cos(v.rot) * st.length * 0.4;
      const lx = Math.cos(v.rot) * st.width * 0.45;
      const lz = -Math.sin(v.rot) * st.width * 0.45;
      const hF = sim.groundY(v.x + fx, v.z + fz);
      const hR = sim.groundY(v.x - fx, v.z - fz);
      const hL = sim.groundY(v.x + lx, v.z + lz);
      const hRt = sim.groundY(v.x - lx, v.z - lz);
      vv.object.position.set(v.x, Math.min((hF + hR) / 2, (hL + hRt) / 2) + 0.02, v.z);
      vv.object.rotation.order = 'YXZ';
      vv.object.rotation.y = v.rot;
      vv.object.rotation.x = -Math.atan2(hF - hR, st.length * 0.8);
      vv.object.rotation.z = Math.atan2(hL - hRt, st.width * 0.9);
      const lock = -(v.steer ?? 0) * rigStats(v).maxSteer;
      for (const w of vv.frontWheels) w.rotation.y = lock;
    }
    rope.update(sim);

    // Player figure, with a little walking bob. Hidden while driving.
    const inCab = !!p.inVehicle;
    playerObj.visible = !inCab;
    const groundHere = sim.groundY(p.x, p.z);
    playerObj.position.set(p.x, groundHere + Math.abs(Math.sin(now / 140)) * Math.min(1, p.speed / 4) * 0.06, p.z);
    playerObj.rotation.y = p.rot;

    // Camera. Driving: further back, and swings in behind the vehicle
    // unless you've just looked around with the mouse.
    const camMax = inCab ? 9.5 : 6;
    if (driving && now - lastMouseLook > 1200) {
      const behind = (driving.speed ?? 0) < -0.5 ? driving.rot + Math.PI : driving.rot;
      const diff = Math.atan2(Math.sin(behind - camYaw), Math.cos(behind - camYaw));
      camYaw += diff * Math.min(1, 2.2 * dt);
      camPitch += (0.3 - camPitch) * Math.min(1, 1.5 * dt);
    }
    target.set(p.x, groundHere + (inCab ? 2.0 : 1.55), p.z);
    wanted.set(
      -Math.sin(camYaw) * Math.cos(camPitch),
      Math.sin(camPitch),
      -Math.cos(camYaw) * Math.cos(camPitch),
    );
    raycaster.set(target, wanted);
    raycaster.far = camMax;
    const hit = raycaster.intersectObjects(view.occluders, true)[0];
    const want = hit ? Math.max(1.0, hit.distance - 0.3) : camMax;
    camDist += (want - camDist) * Math.min(1, (want < camDist ? 20 : 4) * dt);
    camera.position.copy(target).addScaledVector(wanted, camDist);
    // Never let the camera dip under the hillside.
    camera.position.y = Math.max(sim.groundY(camera.position.x, camera.position.z) + 0.4, camera.position.y);
    camera.lookAt(target);
    // Inspect mode takes the camera in close to one area of the rig.
    const inspecting = inspect.active && inspect.update(camera, dt);
    // Voxel look: the rig you're working on shows its parts in finer cubes.
    if (VOXEL_LOOK) for (const vv of view.vehicles) workDetail(vv.object, inspecting && inspect.vehicleId === vv.vehicle.id);
    if (inspecting) playerObj.visible = false; // you'd only be in the way of the close-up

    // Roofs vanish while you're inside.
    for (const h of view.hideables) {
      const pl = sim.state.world.places.find((x) => x.id === h.placeId);
      const inside = !!pl && Math.abs(p.x - pl.x) <= pl.w / 2 + 0.5 && Math.abs(p.z - pl.z) <= pl.d / 2 + 0.5;
      h.object.visible = !inside;
    }

    // Time of day.
    const clock = clockParts(sim.state.clock);
    const light = lightingAt(clock.hourOfDay);
    shared.uTint.value.copy(light.tint);
    shared.uSunDir.value.copy(light.sunDir);
    shared.uShadow.value = light.shadow;
    shared.uFogColor.value.copy(light.sky);
    (scene.fog as THREE.Fog).color.copy(light.sky);
    renderer.setClearColor(light.sky);
    for (const sm of signMats) sm.color.copy(light.tint);
    view.mist.color.set('#F4F6F2').multiply(light.tint);

    // HUD.
    elDay.textContent = `Day ${clock.day}`;
    elTime.textContent = clock.text;
    elMood.textContent = light.name;
    const placeName = sim.placeAtPlayer()?.name ?? 'The moor';
    if (placeName !== lastPlace) {
      elPlace.textContent = placeName;
      lastPlace = placeName;
    }
    elClick.classList.toggle('hidden', input.active);
    elClick.querySelector('h1')!.textContent = everStarted ? 'Paused' : 'Make Do';
    elClick.querySelector('.start-text')!.textContent = `${input.touch ? 'Tap' : 'Click'} to ${everStarted ? 'carry on' : 'start'}`;
    touchControls.update({ driving: inCab, inspecting, paused: !input.active });
    elWalkHelp.classList.toggle('hidden', inCab || inspecting);
    elDriveHelp.classList.toggle('hidden', !inCab);

    const hints = inspecting ? [] : sim.hints();
    const promptHtml = hints.map((h) => `<div>${h.hold ? 'Hold ' : ''}<kbd>${input.label(h.control)}</kbd> ${h.text}</div>`).join('');
    if (promptHtml !== lastPrompt) {
      elPrompt.innerHTML = promptHtml;
      elPrompt.classList.toggle('hidden', hints.length === 0);
      lastPrompt = promptHtml;
    }

    // Tools: the bar along the bottom, what's in your hands, and a held job's progress.
    things.update(playerObj);
    const pl = sim.player();
    const handsName = pl.hands ? carryDef(pl.hands.def).name : '';
    const barHtml = TOOL_ORDER.map((t, i) => `<div class="slot${pl.tool === t ? ' on' : ''}" data-tool="${i + 1}"><kbd>${input.label(`tool${i + 1}` as 'tool1')}</kbd> ${TOOLS[t].name}</div>`).join('')
      + (handsName ? `<div class="hands">In your hands: <b>${handsName}</b></div>` : '');
    if (barHtml !== lastToolbar) {
      elToolbar.innerHTML = barHtml;
      lastToolbar = barHtml;
    }
    elToolbar.classList.toggle('hidden', inCab || inspecting);
    elWork.classList.toggle('hidden', !pl.work);
    if (pl.work) {
      elWorkText.textContent = pl.work.text;
      // A torque moment shows a green zone and a climbing marker: let go in the green.
      const zone = pl.work.zone;
      elWorkFill.classList.toggle('hidden', !!zone);
      elZone.classList.toggle('hidden', !zone);
      elMark.classList.toggle('hidden', !zone);
      if (zone) {
        elZone.style.left = `${zone[0] * 100}%`;
        elZone.style.width = `${(zone[1] - zone[0]) * 100}%`;
        elMark.style.left = `${pl.work.progress * 100}%`;
      } else elWorkFill.style.width = `${pl.work.progress * 100}%`;
    }
    // What just happened ("Tight."), for a few seconds.
    const said = pl.said && sim.state.clock - pl.said.at < 3 * RULES.gameHoursPerSecond ? pl.said.text : '';
    elSaid.classList.toggle('hidden', !said || !!pl.work);
    if (elSaid.textContent !== said) elSaid.textContent = said;

    elNotebook.classList.toggle('hidden', !notebookOpen);
    if (notebookOpen) {
      const html = notebookHtml(sim, sim.player().notebook);
      if (html !== lastNotebook) {
        elNotebook.innerHTML = html;
        lastNotebook = html;
      }
    }

    elBag.classList.toggle('hidden', !bagOpen);
    if (bagOpen) {
      const html = bagHtml(p.bag, sim.bagWeight(), RULES.bagCapacity);
      if (html !== lastBag) {
        elBag.innerHTML = html;
        lastBag = html;
      }
    }

    elDash.classList.toggle('hidden', !driving);
    const towingNow = !!driving && sim.state.tow?.towing === driving.id;
    elTowing.classList.toggle('hidden', !towingNow);
    if (driving) {
      const cap = rigStats(driving).fuelCapacity;
      const fuel = driving.fuel ?? 0;
      elMph.textContent = String(Math.round(Math.abs(driving.speed ?? 0) * MPH));
      elFuelFill.style.width = `${(fuel / cap) * 100}%`;
      elFuelFill.classList.toggle('low', fuel < cap * 0.15);
      elFuelText.textContent = fuel > 0 ? `${fuel.toFixed(1)} / ${cap} cans` : 'Empty';
      const check = sim.rigCheck(driving.id);
      const why = check.problems.map((x) => PROBLEM_TEXT[x]).filter(Boolean);
      const warn = !check.starts ? `Won't start: ${why[0] ?? 'something is wrong'}`
        : !check.rolls ? `Won't budge: ${why[0] ?? 'something is wrong'}`
        : why.length ? `Running rough: ${why[0]}` : '';
      if (elWarn.textContent !== warn) elWarn.textContent = warn;
      elWarn.classList.toggle('hidden', !warn);
    }

    // NPC labels within 9 m, placed above their heads on screen.
    view.npcs.forEach(({ object }, i) => {
      const el = labels[i];
      const d = Math.hypot(object.position.x - p.x, object.position.z - p.z);
      tmp.set(object.position.x, 2.25, object.position.z).project(camera);
      const onScreen = tmp.z < 1 && Math.abs(tmp.x) < 1.1 && Math.abs(tmp.y) < 1.1;
      if (d < 9 && onScreen && !inCab) {
        el.classList.remove('hidden');
        el.style.left = `${((tmp.x + 1) / 2) * window.innerWidth}px`;
        el.style.top = `${((1 - tmp.y) / 2) * window.innerHeight}px`;
      } else {
        el.classList.add('hidden');
      }
    });

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Handy for testing in the browser console: __makedo.sim.state
  (window as unknown as { __makedo: unknown }).__makedo = {
    sim,
    camera,
    look: (yaw: number, pitch = camPitch) => {
      camYaw = yaw;
      camPitch = pitch;
    },
  };
}

start();
