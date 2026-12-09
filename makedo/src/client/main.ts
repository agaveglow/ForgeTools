// The 3D client: draws the sim's state and sends it actions. No game rules here.

import * as THREE from 'three';
import { rigStats, type RigProblem } from '../sim/rig';
import { MODULES, PARTS } from '../sim/data/modules';
import { RULES, Sim, clockParts } from '../sim/sim';
import { createSave, LEGACY_SAVE_KEYS, parseSave, SAVE_KEY } from '../sim/save';
import { deleteSaveSlot, listSaveSlots, readSaveSlot, renameSaveSlot, writeSaveSlot } from '../sim/saveSlots';
import { getEnabledModLoadOrder, installModPack, readModLibrary, removeModPack, setEnabledModSet, setModEnabled } from '../sim/modLibrary';
import { resolveModLoadOrder } from '../sim/mods';
import type { GameState, WorldMapId } from '../sim/types';
import { getStartingLocations } from '../sim/world/startLocations';
import { deleteWorldSeedConfig, parseWorldSeedConfig, readWorldSeedLibrary, saveWorldSeedConfig, type WorldSeedConfig } from '../sim/worldSeeds';
import { compatibleInterfacePairs, connectAssemblyComponents, createDeviceAssembly, installRecoveredComponent, returnAssemblyComponent, toBuildInstance, validateDeviceAssembly, type DeviceAssembly } from '../sim/deviceAssembly';
import { diagnoseAssembly } from '../sim/componentDiagnostics';
import { repairComponent } from '../sim/componentRepair';
import { simulateRadio } from '../sim/deviceOperation';
import { radioSignalAt } from '../sim/radioEnvironment';
import { checkConstructionPlacement, CONSTRUCTION_PIECES, createConstructionBlock } from '../sim/construction';
import { runAssemblyBenchTests } from '../sim/assemblyBenchTests';
import { validateRegionalMachineAssembly } from '../sim/regionalReconstruction';
import { previewRegionalMachineOperation, executeRegionalMachineOperation } from '../sim/regionalMachineOperation';
import type { RegionalTerrainRequest } from '../sim/regionalReconstruction';
import { shared } from './clearLine';
import { DEFAULT_KEYMAP, Input, type Control } from './input';
import { lightingAt } from './palette';
import { RopeView } from './rope';
import { buildRig } from './rigView';
import { buildCircuitView, disposeCircuitView } from './circuitView';
import { buildBlockVisual, buildWorldView, highlightConstructionComponent, personObject, settlementObject } from './worldView';

const SEED = 1;
const MPH = 2.237; // m/s to miles per hour
function circuitVisualSignature(board: GameState['circuit']): string {
  return JSON.stringify({
    components: board.components.map((part) => ({
      id: part.id,
      kind: part.kind,
      condition: part.condition,
      chargePercent: Math.round((part.charge ?? 0) * 100),
      resistanceOhms: part.resistanceOhms,
      closed: part.closed,
    })),
    connections: board.connections,
    sourceIndex: board.sourceIndex,
    targetIndex: board.targetIndex,
    test: board.lastTest ? { status: board.lastTest.status, message: board.lastTest.message } : null,
  });
}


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
};

async function start() {
  const bootScreen = document.getElementById('boot-screen');
  const bootStatus = bootScreen?.querySelector('.boot-status');
  // Make sure the sign font is ready before signs are painted.
  try {
    await Promise.race([
      document.fonts.load('700 64px "Josefin Sans"'),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
  } catch {
    // Fall back to the default font.
  }

  if (bootStatus) bootStatus.textContent = 'Loading saved worlds…';
  let savedState: GameState | undefined;
  try {
    const current = localStorage.getItem(SAVE_KEY);
    savedState = current ? parseSave(current)?.state : undefined;
    if (!savedState) {
      for (const key of LEGACY_SAVE_KEYS) {
        const legacy = localStorage.getItem(key);
        savedState = legacy ? parseSave(legacy)?.state : undefined;
        if (savedState) break;
      }
    }
  } catch {
    // Storage can be disabled or full; the game remains playable without it.
  }
  let forceNewWorld = false;
  let pendingSeed = 0;
  let pendingMapId: WorldMapId = 'graft';
  let pendingStartId = 'generator';
  try {
    forceNewWorld = localStorage.getItem('makedo.pending-world-action') === 'new';
    localStorage.removeItem('makedo.pending-world-action');
    pendingSeed = Number(localStorage.getItem('makedo.pending-world-seed'));
    localStorage.removeItem('makedo.pending-world-seed');
    const storedMapId = localStorage.getItem('makedo.pending-world-map');
    if (storedMapId === 'moorland-depot') pendingMapId = 'moorland-depot';
    localStorage.removeItem('makedo.pending-world-map');
    pendingStartId = localStorage.getItem('makedo.pending-world-start') || 'generator';
    localStorage.removeItem('makedo.pending-world-start');
  } catch {
    // Storage can be disabled; fall back to the default seed and map.
  }
  // An explicit New World request always wins over recovery data.
  if (forceNewWorld) savedState = undefined;
  if (bootStatus) bootStatus.textContent = pendingMapId === 'moorland-depot' ? 'Generating the Moorland Service Depot…' : 'Generating the edge of Graft…';
  let initialModIds: string[] = [];
  let initialModArchetypes: import('../sim/data/worldObjects').WorldObjectArchetype[] = [];
  if (!savedState) {
    try {
      const initialMods = getEnabledModLoadOrder(localStorage);
      if (initialMods.ok) {
        initialModIds = initialMods.packs.map((pack) => pack.manifest.id);
        initialModArchetypes = initialMods.packs.flatMap((pack) => pack.content.worldObjects).slice(0, 12);
      }
    } catch {
      initialModIds = [];
      initialModArchetypes = [];
    }
  }
  const sim = await Sim.create(
    savedState?.world.seed ?? (Number.isInteger(pendingSeed) && pendingSeed > 0 ? pendingSeed : SEED),
    savedState,
    initialModArchetypes,
    pendingMapId,
    pendingStartId,
  );
  if (!savedState) sim.state.world.modIds = initialModIds;

  const app = document.getElementById('app')!;

  // ── Renderer, scene, camera ───────────────────────────────
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  const CLIENT_SETTINGS_KEY = 'makedo.client-settings.v1';
  type ClientSettings = { textScale: '1' | '1.15' | '1.3'; renderQuality: 'low' | 'standard' | 'high' };
  const defaultClientSettings: ClientSettings = { textScale: '1', renderQuality: 'standard' };
  let clientSettings = defaultClientSettings;
  try {
    const stored = JSON.parse(localStorage.getItem(CLIENT_SETTINGS_KEY) ?? 'null') as Partial<ClientSettings> | null;
    if (stored && ['1', '1.15', '1.3'].includes(String(stored.textScale)) && ['low', 'standard', 'high'].includes(String(stored.renderQuality))) {
      clientSettings = { textScale: stored.textScale!, renderQuality: stored.renderQuality! };
    }
  } catch { /* Keep accessible defaults when browser storage is unavailable. */ }
  const renderPixelRatio = () => {
    const deviceRatio = Math.min(window.devicePixelRatio || 1, 2);
    return clientSettings.renderQuality === 'low' ? 1 : clientSettings.renderQuality === 'high' ? deviceRatio : Math.min(deviceRatio, 1.5);
  };
  renderer.setPixelRatio(renderPixelRatio());
  document.documentElement.style.setProperty('--text-scale', clientSettings.textScale);
  renderer.setSize(window.innerWidth, window.innerHeight);
  app.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xdceff0, shared.uFogNear.value, shared.uFogFar.value);
  const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 600);
  let monitoredCameraId: string | null = null;
  let monitoredRecorderId: string | null = null;
  const feedCamera = new THREE.PerspectiveCamera(90, window.innerWidth / window.innerHeight, 0.1, 120);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    feedCamera.aspect = window.innerWidth / window.innerHeight;
    feedCamera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  if (bootStatus) bootStatus.textContent = 'Building the world…';
  const view = buildWorldView(sim.state.world);
  const constructionVisuals = new Map<string, THREE.Object3D>();
  for (const child of view.root.children) {
    const blockId = child.userData.blockId;
    if (typeof blockId === 'string' && blockId.startsWith('player-build:')) constructionVisuals.set(blockId, child);
  }
  scene.add(view.root);
  const networkCableRoot = new THREE.Group();
  networkCableRoot.name = 'network-cable-runs';
  scene.add(networkCableRoot);
  function refreshNetworkCableVisuals() {
    for (const child of [...networkCableRoot.children]) {
      networkCableRoot.remove(child);
      const line = child as THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
      line.geometry.dispose(); line.material.dispose();
    }
    const objects = new Map(sim.state.world.objects.map(object => [object.id, object]));
    for (const link of sim.state.world.networkLinks ?? []) {
      const a = objects.get(link.a.deviceId), b = objects.get(link.b.deviceId);
      if (!a || !b) continue;
      const geometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(a.x, a.y + 0.12, a.z),
        new THREE.Vector3(b.x, b.y + 0.12, b.z),
      ]);
      const material = new THREE.LineBasicMaterial({ color: link.condition >= 0.2 ? 0x39a9b5 : 0xb76550, transparent: true, opacity: 0.9 });
      networkCableRoot.add(new THREE.Line(geometry, material));
    }
  }
  refreshNetworkCableVisuals();
  const generatorLampMaterial = new THREE.MeshStandardMaterial({
    color: sim.state.generator.running ? 0x39a9b5 : 0x96533f,
    emissive: sim.state.generator.running ? 0x39a9b5 : 0x301b1a,
    emissiveIntensity: 0.8,
  });
  const generatorLamp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.06), generatorLampMaterial);
  generatorLamp.position.set(62.58, 0.98, -22.82);
  scene.add(generatorLamp);
  let generatorRunningVisual = sim.state.generator.running;
  let circuitView = buildCircuitView(sim.state.circuit);
  scene.add(circuitView);
  let circuitSignature = circuitVisualSignature(sim.state.circuit);

  // Sign boards are plain textured planes; collect their materials to tint at night.
  const signMats: THREE.MeshBasicMaterial[] = [];
  view.root.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshBasicMaterial) signMats.push(o.material);
  });

  const playerObj = personObject('terracotta');
  scene.add(playerObj);

  // ── HUD ───────────────────────────────────────────────────
  const input = new Input(renderer.domElement);
  const k = (c: Parameters<Input['label']>[0]) => `<kbd>${input.label(c)}</kbd>`;
  const hud = document.createElement('div');
  hud.className = 'hud';
  hud.innerHTML = `
    <div class="clock panel"><span class="day heading"></span><span class="time"></span><span class="mood"></span></div>
    <div class="place panel"></div>
    <div class="inventory panel">Materials: <span class="inventory-count"></span><span class="parts-count"></span></div>
    <div class="survey-readout panel hidden"></div>
    <button class="menu-button" type="button">MENU</button>
    <div class="touch-controls hidden" aria-label="Touch game controls">
      <div class="touch-stick" aria-label="Movement joystick"><div class="touch-stick-knob"></div></div>
      <div class="touch-actions">
        <button type="button" data-touch-control="interact" data-touch-group="always">USE</button>
        <button type="button" data-touch-control="inspect" data-touch-group="always">INSPECT</button>
        <button type="button" data-touch-control="survey" data-touch-group="always">SCAN</button>
        <button type="button" data-touch-control="cameraView" data-touch-group="walking">CCTV</button>
        <button type="button" data-touch-control="cameraHistory" data-touch-group="walking">HISTORY</button>
        <button type="button" data-touch-control="cameraNext" data-touch-group="walking">NEXT CAM</button>
        <button type="button" data-touch-control="radioTuneDown" data-touch-group="walking">TUNE −</button>
        <button type="button" data-touch-control="radioTuneUp" data-touch-group="walking">TUNE +</button>
        <button type="button" data-touch-control="radioVolumeDown" data-touch-group="walking">VOL −</button>
        <button type="button" data-touch-control="radioVolumeUp" data-touch-group="walking">VOL +</button>
        <button type="button" data-touch-control="handbrake" data-touch-group="driving">BRAKE</button>
        <button type="button" data-touch-control="buildMode" data-touch-group="always">BUILD</button>
        <button type="button" data-touch-control="buildPlace" data-touch-group="build">PLACE</button>
        <button type="button" data-touch-control="buildDismantle" data-touch-group="build">REMOVE</button>
        <button type="button" data-touch-control="run" data-touch-group="walking">RUN</button>
        <button type="button" data-touch-control="tow" data-touch-group="walking">TOW</button>
        <button type="button" data-touch-control="buildPieceNext" data-touch-group="build">PIECE</button>
        <button type="button" data-touch-control="buildRotateRight" data-touch-group="build">ROTATE</button>
        <button type="button" data-touch-control="buildPartNext" data-touch-group="build">PART</button>
        <button type="button" data-touch-control="buildRepair" data-touch-group="build">REPAIR</button>
        <button type="button" data-touch-control="buildRepairPart" data-touch-group="build">FIX PART</button>
        <button type="button" data-touch-control="buildReplacePart" data-touch-group="build">REPLACE</button>
      </div>
    </div>
    <div class="construction-panel panel hidden"><strong>BUILD MODE</strong><div class="construction-piece">1 Timber wall · 2 Timber floor · 3 Support post · 4 Scrap panel</div><div>Z / C rotate · P place · F inspect parts · N/M select · L repair · K remove · J replace · U repair piece · X dismantle · B exit</div><div class="construction-status">Select a piece and place it in front of you.</div><div class="construction-feedback" aria-live="polite"></div></div>
    <div class="world-menu panel hidden">
      <h2>WORLD MANAGEMENT</h2>
      <p class="menu-subtitle">Save slots are separate from the automatic recovery save.</p>
      <section class="settlement-management">
        <h3>Player settlements</h3>
        <p class="menu-subtitle">Claim a camp, build shelter and assign travelling survivors. Camp: 8 timber + 3 scrap. Shelter: 5 timber + 2 scrap.</p>
        <div class="settlement-found-row"><input class="settlement-name" maxlength="32" value="New Camp" aria-label="New camp name"><button class="settlement-found" type="button">Found camp here</button></div>
        <div class="settlement-feedback" aria-live="polite"></div><div class="settlement-list"></div>
      </section>
      <div class="menu-actions">
        <button class="menu-resume" type="button">Continue</button>
        <button class="menu-save" type="button">Save current world</button>
        <button class="menu-new" type="button">New world</button>
        <button class="menu-workbench" type="button">Open workbench</button>
        <button class="menu-settings-toggle" type="button" aria-expanded="false">Settings</button>
      </div>
      <section class="menu-settings new-world-panel hidden" aria-label="Game settings">
        <h3>Game settings</h3>
        <p class="menu-subtitle">Display preferences are saved in this browser and apply immediately.</p>
        <div class="settings-controls">
          <label>Interface text size
            <select class="setting-text-scale"><option value="1">Standard · 100%</option><option value="1.15">Large · 115%</option><option value="1.3">Extra large · 130%</option></select>
          </label>
          <label>Rendering quality
            <select class="setting-render-quality"><option value="low">Low · performance</option><option value="standard">Standard · balanced</option><option value="high">High · device maximum</option></select>
          </label>
        </div>
        <h3>Keyboard controls</h3>
        <p class="menu-subtitle">Select a binding, then press a key. Assigning a key already in use moves it to the new action. Escape cancels capture and remains reserved for the pause menu.</p>
        <div class="keybinding-list"></div>
        <button class="keybinding-reset" type="button">Restore default controls</button>
        <p class="keybinding-status" aria-live="polite"></p>
        <p class="settings-status" aria-live="polite"></p>
      </section>
      <section class="new-world-panel hidden">
        <h3>Generate a new world</h3>
        <p class="menu-subtitle">Choose a district preset and a reproducible seed. Leave the seed blank to generate one automatically. Named save slots are kept.</p>
        <div class="new-world-controls">
          <label>Map preset
            <select class="new-world-map">
              <option value="graft">Garage Street · Graft</option>
              <option value="moorland-depot">Moorland Service Depot</option>
            </select>
          </label>
          <label>Starting location
            <select class="new-world-start"><option value="generator">Let generator choose (balanced)</option></select>
          </label>
          <div class="new-world-start-preview" aria-live="polite">The generator will select a balanced starting site using this world's seed.</div>
          <section class="seed-library">
            <h4>Seed library</h4>
            <p class="menu-subtitle">Save and reuse world seeds, map presets and starting-site choices. This is separate from importing a complete world save.</p>
            <label>Saved configurations<select class="world-seed-library"></select></label>
            <div class="seed-library-actions">
              <button class="seed-save" type="button">Save current setup</button>
              <button class="seed-load" type="button">Load setup</button>
              <button class="seed-export" type="button">Export JSON</button>
              <button class="seed-delete" type="button">Delete</button>
              <button class="seed-import" type="button">Import JSON</button>
              <input class="seed-import-file" type="file" accept=".json,application/json" hidden>
            </div>
            <div class="seed-library-status" aria-live="polite"></div>
          </section>
          <label>World seed
            <input class="new-world-seed" type="number" min="1" max="2147483647" step="1" placeholder="Random seed">
          </label>
          <button class="new-world-random" type="button">Randomise seed</button>
        </div>
        <div class="new-world-status" aria-live="polite"></div>
        <div class="new-world-actions">
          <button class="new-world-generate" type="button">Generate world</button>
          <button class="new-world-cancel" type="button">Cancel</button>
        </div>
      </section>
      <section class="network-management">
        <h3>Physical network</h3>
        <p class="menu-subtitle">Install recovered 25 m Ethernet patch leads between free device ports. Damaged or unplugged links do not carry traffic.</p>
        <div class="network-cable-controls">
          <label>Device A<select class="network-device-a"></select></label>
          <label>Port<select class="network-port-a"></select></label>
          <label>Device B<select class="network-device-b"></select></label>
          <label>Port<select class="network-port-b"></select></label>
          <button class="network-cable-connect" type="button">Connect cable</button>
        </div>
        <div class="network-status" aria-live="polite"></div>
        <div class="network-links"></div>
      </section>
      <h3>Saved worlds</h3>
      <div class="save-tools">
        <button class="save-import" type="button">Import save file</button>
        <input class="save-import-file" type="file" accept=".json,application/json" hidden>
        <span>Export individual saves to move worlds between browsers or devices.</span>
      </div>
      <section class="assembly-workbench hidden">
        <h3>Recovered-component workbench</h3>
        <p class="menu-subtitle">Assemble recovered parts by matching their actual interface identifiers, then use the live radio receiver test below to check tuning and reception against seeded world stations.</p>
        <div class="assembly-controls">
          <select class="assembly-project" aria-label="Assembly project"></select>
          <button class="assembly-new" type="button">New build</button>
          <button class="assembly-delete" type="button">Delete build</button>
        </div>
        <div class="assembly-controls">
          <input class="assembly-name" type="text" maxlength="48" value="Workshop prototype" aria-label="Device name">
          <select class="assembly-inventory" aria-label="Recovered component"></select>
          <button class="assembly-add" type="button">Add component</button>
        </div>
        <div class="assembly-controls">
          <select class="assembly-left" aria-label="First component"></select>
          <select class="assembly-right" aria-label="Second component"></select>
          <select class="assembly-interface" aria-label="Compatible interface"></select>
          <button class="assembly-connect" type="button">Connect</button>
        </div>
        <div class="assembly-status" aria-live="polite"></div>
        <div class="assembly-parts"></div>
        <button class="assembly-diagnose" type="button">Run component diagnostics</button>
        <button class="assembly-bench-test" type="button">Run structural bench tests</button>
        <button class="assembly-validate" type="button">Validate assembly</button>
        <button class="assembly-regional-check" type="button">Check reconstruction controller</button>
        <div class="assembly-regional-results" aria-live="polite"></div>
        <section class="regional-machine-operation">
          <h3>Field terrain reconstruction</h3>
          <p class="menu-subtitle">Deploys the validated controller as a prototype field operation at your current position. The yard generator must be running. Only terrain explicitly marked as generated can be replaced.</p>
          <label>Terrain profile
            <select class="regional-profile">
              <option value="moorland">Moorland</option>
              <option value="scrub">Scrub</option>
              <option value="industrial">Industrial</option>
            </select>
          </label>
          <label>Operating radius · metres
            <input class="regional-radius" type="number" min="3" max="12" step="1" value="8">
          </label>
          <button class="regional-preview" type="button">Preview field operation</button>
          <button class="regional-execute" type="button" disabled>Execute reconstruction</button>
          <div class="regional-operation-status" aria-live="polite">Run a preview to check the controller, generator and material requirements.</div>
        </section>
        <div class="assembly-tests" aria-live="polite"></div>
        <div class="assembly-diagnostics" aria-live="polite"></div>
        <section class="radio-test">
          <h3>Portable radio · live receiver test</h3>
          <p class="menu-subtitle">Uses a 12 V workshop test supply. This validates the assembled receiver against seeded world stations; it does not yet drain a fitted battery or produce audio.</p>
          <label>FM tuning <output class="radio-frequency-value">99.5 MHz</output>
            <input class="radio-frequency" type="range" min="87.5" max="108" step="0.1" value="99.5">
          </label>
          <label>Volume <output class="radio-volume-value">65%</output>
            <input class="radio-volume" type="range" min="0" max="100" step="1" value="65">
          </label>
          <div class="radio-result" aria-live="polite">Add and connect a complete radio assembly to begin testing.</div>
          <button class="radio-deploy" type="button">Deploy assembled radio into world</button>
          <p class="menu-subtitle">Deployment consumes one recovered car/truck battery. The radio becomes a physical world object, can be switched on/off with Interact, and drains charge using in-game time.</p>
        </section>
        <button class="assembly-reset" type="button">Clear draft</button>
      </section>
      <section class="mod-library">
        <h3>Local mod library</h3>
        <p class="menu-subtitle">Import validated JSON content packs. The enabled library is local to this browser. New worlds spawn up to 12 mod-defined salvage objects and record their pack IDs. Existing worlds can record dependencies, but do not gain new objects yet.</p>
        <div class="mod-import-tools"><button class="mod-import" type="button">Import mod pack</button><input class="mod-import-file" type="file" accept=".json,application/json" hidden><span class="mod-library-status" aria-live="polite"></span></div>
        <div class="mod-world-tools"><button class="mod-apply-world" type="button">Set this world's mod list</button><span class="mod-world-status" aria-live="polite"></span></div>
        <div class="mod-library-list"></div>
      </section>
      <div class="save-slots"></div>
    </div>
    <div class="help panel walk-help">
      ${k('forward')}${k('left')}${k('back')}${k('right')} walk &nbsp; ${k('run')} run &nbsp;
      <kbd>V</kbd> survey area &nbsp; mouse or <kbd>←</kbd><kbd>→</kbd> look &nbsp; <kbd>Esc</kbd> world menu
    </div>
    <div class="help panel drive-help hidden">
      ${k('forward')} accelerate &nbsp; ${k('back')} brake / reverse &nbsp; ${k('left')}${k('right')} steer &nbsp;
      ${k('handbrake')} handbrake &nbsp; mouse to look back<br>Towing: get out, stand at the back of the van, ${k('tow')} hooks up the rope
    </div>
    <div class="prompt panel hidden"></div>
    <section class="station-panel panel hidden" aria-live="polite">
      <strong class="station-panel-title">WORKSTATION</strong>
      <div class="station-panel-status"></div>
      <div class="station-panel-actions"></div>
    </section>
    <div class="dash panel hidden">
      <div class="speed"><span class="mph"></span><span class="unit">mph</span></div>
      <div class="fuel"><span class="fuel-label">Fuel</span><div class="fuel-bar"><div class="fuel-fill"></div></div><span class="fuel-text"></span></div>
      <div class="warn hidden"></div>
      <div class="towing hidden">&#9650; Towing: max 27 mph, double fuel</div>
    </div>
    <div class="click-to-play panel">
      <h1>Make Do</h1>
      <p>Get it running &middot; an empty yard on the edge of Graft &middot; prototype 0.3 · workshop, salvage and device assembly sandbox</p>
      <div class="title-actions">
        <button class="title-continue" type="button">Continue</button>
        <button class="title-load" type="button">Load game</button>
        <button class="title-new" type="button">New game</button>
        <button class="title-mods" type="button">Mods &amp; content</button>
        <button class="title-settings" type="button">Settings</button>
      </div>
    </div>
  `;
  document.body.appendChild(hud);
  bootScreen?.classList.add('boot-complete');
  window.setTimeout(() => bootScreen?.remove(), 260);
  const q = (sel: string) => hud.querySelector(sel) as HTMLElement;
  const elDay = q('.day');
  const elTime = q('.time');
  const elMood = q('.mood');
  const elPlace = q('.place');
  const elInventory = q('.inventory-count');
  const elParts = q('.parts-count');
  const elSurvey = q('.survey-readout');
  const cameraFeedLabel = document.createElement('div');
  cameraFeedLabel.className = 'camera-feed panel hidden';
  Object.assign(cameraFeedLabel.style, { position:'fixed', top:'14px', left:'50%', transform:'translateX(-50%)', zIndex:'30', padding:'8px 12px', background:'rgba(18,24,28,.88)', color:'#fff', fontFamily:'monospace', pointerEvents:'none', maxWidth:'90vw', textAlign:'center' });
  hud.appendChild(cameraFeedLabel);
  const cameraHistoryPanel=document.createElement('div');
  cameraHistoryPanel.className='camera-feed-history panel hidden';
  Object.assign(cameraHistoryPanel.style,{position:'fixed',left:'14px',bottom:'88px',zIndex:'30',padding:'10px 12px',background:'rgba(18,24,28,.9)',color:'#fff',fontFamily:'monospace',fontSize:'12px',lineHeight:'1.5',pointerEvents:'none',maxWidth:'min(360px,85vw)',whiteSpace:'pre-line'});
  hud.appendChild(cameraHistoryPanel);
  const npcDialoguePanel=document.createElement('section');
  npcDialoguePanel.className='npc-dialogue panel hidden';
  npcDialoguePanel.setAttribute('role','status');
  npcDialoguePanel.setAttribute('aria-live','polite');
  const npcDialogueHeading=document.createElement('div');
  npcDialogueHeading.className='npc-dialogue-heading';
  const npcDialogueName=document.createElement('strong');
  const npcDialogueRole=document.createElement('span');
  npcDialogueHeading.append(npcDialogueName,npcDialogueRole);
  const npcDialogueText=document.createElement('p');
  const npcDialogueActions=document.createElement('div');
  npcDialogueActions.className='npc-dialogue-actions';
  const npcDialogueRecruit=document.createElement('button');
  npcDialogueRecruit.type='button';
  npcDialogueRecruit.className='npc-dialogue-recruit hidden';
  const npcDialogueJob=document.createElement('button');
  npcDialogueJob.type='button';
  npcDialogueJob.className='npc-dialogue-job hidden';
  const npcDialogueContinue=document.createElement('button');
  npcDialogueContinue.type='button';
  const npcDialogueClose=document.createElement('button');
  npcDialogueClose.type='button';
  npcDialogueClose.textContent='Close';
  npcDialogueActions.append(npcDialogueJob,npcDialogueRecruit,npcDialogueContinue,npcDialogueClose);
  npcDialoguePanel.append(npcDialogueHeading,npcDialogueText,npcDialogueActions);
  hud.appendChild(npcDialoguePanel);
  npcDialogueRecruit.addEventListener('click',()=>{
    const conversation=sim.getConversation();
    if(!conversation)return;
    const result=sim.recruitNpc(conversation.npcId);
    npcDialogueText.textContent=result.message;
    if(result.ok)lastDialogueSignature='';
  });
  npcDialogueContinue.addEventListener('click',()=>sim.send({type:'interact'}));
  npcDialogueJob.addEventListener('click',()=>{
    const conversation=sim.getConversation();
    const offer=conversation?sim.getJobOfferForNpc(conversation.npcId):undefined;
    if(offer)sim.acceptJob(offer.id);
  });
  npcDialogueClose.addEventListener('click',()=>sim.dismissConversation());
  const jobTrackerPanel=document.createElement('section');
  jobTrackerPanel.className='job-tracker panel hidden';
  const jobTrackerTitle=document.createElement('strong');
  const jobTrackerObjective=document.createElement('p');
  const jobTrackerReward=document.createElement('small');
  jobTrackerPanel.append(jobTrackerTitle,jobTrackerObjective,jobTrackerReward);
  hud.appendChild(jobTrackerPanel);
  let lastJobSignature='';
  let lastDialogueSignature='';
  let showCameraHistory=false;
  let lastSurveyId = '';
  const elMenuButton = q('.menu-button');
  const elConstructionPanel = q('.construction-panel');
  const elConstructionStatus = q('.construction-status');
  const elConstructionFeedback = q('.construction-feedback');
  const elWorldMenu = q('.world-menu');
  const elSaveSlots = q('.save-slots');
  const settlementNameInput = q('.settlement-name') as HTMLInputElement;
  const settlementList = q('.settlement-list');
  const settlementFeedback = q('.settlement-feedback');
  const settlementVisuals = new Map(view.settlements.map(({ settlement, object }) => [settlement.id, object]));
  let menuOpen = false;
  let gameStarted = false;
  let suppressExitSave = false;
  const elClick = q('.click-to-play');
  const elTouchControls = q('.touch-controls');
  const elTouchStick = q('.touch-stick');
  const elTouchKnob = q('.touch-stick-knob');
  const touchControlNames = ['interact', 'inspect', 'survey', 'cameraView', 'cameraHistory', 'cameraNext', 'radioTuneDown', 'radioTuneUp', 'radioVolumeDown', 'radioVolumeUp', 'handbrake', 'run', 'tow', 'buildMode', 'buildPlace', 'buildDismantle', 'buildPieceNext', 'buildRotateRight', 'buildPartNext', 'buildRepair', 'buildRepairPart', 'buildReplacePart'] as const;
  for (const control of touchControlNames) {
    const button = hud.querySelector(`[data-touch-control="${control}"]`);
    if (!button) continue;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      (button as HTMLElement).setPointerCapture?.((event as PointerEvent).pointerId);
      input.setTouchControl(control, true);
    });
    const release = () => input.setTouchControl(control, false);
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
  }
  let stickPointer: number | undefined;
  const updateStick = (event: PointerEvent) => {
    const rect = elTouchStick.getBoundingClientRect();
    const radius = Math.max(1, Math.min(rect.width, rect.height) * 0.36);
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const length = Math.hypot(dx, dy);
    const scale = length > radius ? radius / length : 1;
    const x = dx * scale;
    const y = dy * scale;
    elTouchKnob.style.transform = `translate(${x}px, ${y}px)`;
    input.setTouchAxes(x / radius, y / radius);
  };
  elTouchStick.addEventListener('pointerdown', (event) => {
    const pointer = event as PointerEvent;
    pointer.preventDefault();
    stickPointer = pointer.pointerId;
    elTouchStick.setPointerCapture(pointer.pointerId);
    updateStick(pointer);
  });
  elTouchStick.addEventListener('pointermove', (event) => {
    const pointer = event as PointerEvent;
    if (pointer.pointerId === stickPointer) updateStick(pointer);
  });
  const releaseStick = (event: PointerEvent) => {
    if (event.pointerId !== stickPointer) return;
    stickPointer = undefined;
    input.setTouchAxes(0, 0);
    elTouchKnob.style.transform = 'translate(0px, 0px)';
  };
  elTouchStick.addEventListener('pointerup', releaseStick);
  elTouchStick.addEventListener('pointercancel', releaseStick);
  elTouchStick.addEventListener('lostpointercapture', releaseStick);
  const startGame = (capturePointer = true) => {
    gameStarted = true;
    elClick.classList.add('hidden');
    // Title-screen actions that open a menu must not briefly capture the
    // pointer. Pointer lock is requested only when the player enters play.
    if (capturePointer && matchMedia('(pointer: fine)').matches) renderer.domElement.requestPointerLock?.();
  };
  q('.title-continue').addEventListener('click', () => startGame());
  q('.title-load').addEventListener('click', () => { startGame(false); openWorldMenu(); });
  const elWalkHelp = q('.walk-help');
  const elDriveHelp = q('.drive-help');
  const elPrompt = q('.prompt');
  const stationPanel = q('.station-panel');
  const stationPanelTitle = q('.station-panel-title');
  const stationPanelStatus = q('.station-panel-status');
  const stationPanelActions = q('.station-panel-actions');
  let lastStationPanel = '';
  const elDash = q('.dash');
  const elMph = q('.mph');
  const elFuelFill = q('.fuel-fill');
  const elFuelText = q('.fuel-text');
  const elTowing = q('.towing');
  const elWarn = q('.warn');
  function closeWorldMenu() {
    menuOpen = false;
    elWorldMenu.classList.add('hidden');
    newWorldPanel.classList.add('hidden');
    elMenuButton.textContent = 'MENU';
  }

  function refreshSaveSlots() {
    elSaveSlots.replaceChildren();
    let slots: ReturnType<typeof listSaveSlots>;
    try { slots = listSaveSlots(localStorage); }
    catch {
      const unavailable = document.createElement('p');
      unavailable.className = 'empty-slots';
      unavailable.textContent = 'Browser storage is unavailable; named saves cannot be managed in this session.';
      elSaveSlots.appendChild(unavailable);
      return;
    }
    if (!slots.length) {
      const empty = document.createElement('p');
      empty.className = 'empty-slots';
      empty.textContent = 'No named saves yet. Save this world to create your first slot.';
      elSaveSlots.appendChild(empty);
      return;
    }
    for (const slot of slots) {
      const row = document.createElement('div');
      row.className = 'save-slot';
      const details = document.createElement('div');
      details.className = 'save-slot-details';
      const title = document.createElement('strong');
      title.textContent = slot.name;
      const meta = document.createElement('small');
      meta.textContent = `${slot.worldName} · ${slot.mapId === 'moorland-depot' ? 'Moorland Service Depot' : 'Garage Street, Graft'} · Seed ${slot.seed} · Mods: ${slot.modIds.length ? slot.modIds.join(', ') : 'none'} · ${new Date(slot.savedAt).toLocaleString()}`;
      details.append(title, meta);
      const actions = document.createElement('div');
      actions.className = 'save-slot-actions';
      const makeButton = (label: string, action: () => void) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.addEventListener('click', action);
        return button;
      };
      actions.append(
        makeButton('Export', () => {
          const save = readSaveSlot(localStorage, slot.id);
          if (!save) { window.alert('This save could not be read.'); refreshSaveSlots(); return; }
          const blob = new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          const safeName = slot.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'world';
          link.href = url;
          link.download = `makedo-${safeName}-${slot.seed}.makedo.json`;
          document.body.appendChild(link);
          link.click();
          link.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        }),
        makeButton('Load', () => {
          const currentWorld = sim.state.world.name || 'the current world';
          if (!window.confirm(`Load “${slot.name}” (${slot.worldName}, seed ${slot.seed})? The current recovery world “${currentWorld}” will be replaced. Named save slots will remain unchanged.`)) return;
          const save = readSaveSlot(localStorage, slot.id);
          if (!save) { window.alert('This save could not be read.'); refreshSaveSlots(); return; }
          const requiredMods = slot.modIds ?? [];
          const library = readModLibrary(localStorage);
          if (!library.ok && requiredMods.length) {
            window.alert('This world needs mod packs, but the local mod library cannot be read: ' + library.error);
            return;
          }
          if (library.ok) {
            const resolved = resolveModLoadOrder(library.entries.map((entry) => entry.pack), requiredMods);
            if (!resolved.ok) {
              window.alert('This world cannot be loaded with its required mod set. Install the missing or compatible packs first. ' + resolved.error);
              return;
            }
            const targetIds = resolved.packs.map((pack) => pack.manifest.id);
            const currentIds = library.enabledIds;
            if (JSON.stringify(targetIds) !== JSON.stringify(currentIds) &&
                !window.confirm('This world requires: ' + (targetIds.join(', ') || 'no mods') + '. Switch the browser mod set to match this save?')) return;
            const applied = setEnabledModSet(localStorage, targetIds);
            if (!applied.ok) { window.alert('Could not restore this world\'s mod set: ' + applied.error); return; }
          }
          try {
            suppressExitSave = true;
            localStorage.setItem(SAVE_KEY, JSON.stringify(save));
            window.location.reload();
          } catch {
            suppressExitSave = false;
            window.alert('The selected save could not be written to the automatic recovery slot.');
          }
        }),
        makeButton('Duplicate', () => {
          const save = readSaveSlot(localStorage, slot.id);
          if (!save) { window.alert('This save could not be read.'); refreshSaveSlots(); return; }
          const name = window.prompt('Name the duplicate', `${slot.name} copy`);
          if (name === null) return;
          try { writeSaveSlot(localStorage, `slot-${Date.now()}`, name, save); refreshSaveSlots(); }
          catch (error) { window.alert(error instanceof Error ? error.message : 'Could not duplicate save.'); }
        }),
        makeButton('Rename', () => {
          const name = window.prompt('New save name', slot.name);
          if (name === null) return;
          try { renameSaveSlot(localStorage, slot.id, name); refreshSaveSlots(); }
          catch (error) { window.alert(error instanceof Error ? error.message : 'Could not rename save.'); }
        }),
        makeButton('Delete', () => {
          if (!window.confirm(`Delete saved world “${slot.name}”? This cannot be undone.`)) return;
          deleteSaveSlot(localStorage, slot.id);
          refreshSaveSlots();
        }),
      );
      row.append(details, actions);
      elSaveSlots.appendChild(row);
    }
  }

  const networkDeviceA = q('.network-device-a') as HTMLSelectElement;
  const networkDeviceB = q('.network-device-b') as HTMLSelectElement;
  const networkPortA = q('.network-port-a') as HTMLSelectElement;
  const networkPortB = q('.network-port-b') as HTMLSelectElement;
  const networkStatus = q('.network-status');
  const networkLinksList = q('.network-links');
  const networkPortCount = (deviceId:string) => {
    const device=sim.state.world.objects.find(object=>object.id===deviceId);
    return device?.deployedSwitch?.portCount??(device?.deployedCamera||device?.deployedRecorder?1:0);
  };
  const refreshNetworkPorts = (deviceSelect:HTMLSelectElement,portSelect:HTMLSelectElement) => {
    const count=networkPortCount(deviceSelect.value),previous=Number(portSelect.value)||1,deviceId=deviceSelect.value;
    const links=sim.state.world.networkLinks??[];
    const occupied=(port:number)=>links.some(link=>(link.a.deviceId===deviceId&&link.a.port===port)||(link.b.deviceId===deviceId&&link.b.port===port));
    portSelect.replaceChildren();
    for(let port=1;port<=count;port++){const used=occupied(port),option=document.createElement('option');option.value=String(port);option.textContent='Port '+port+(used?' · CONNECTED':' · FREE');option.disabled=used;portSelect.appendChild(option);}
    const preferred=!occupied(previous)?previous:Array.from({length:count},(_,index)=>index+1).find(port=>!occupied(port));
    if(preferred)portSelect.value=String(preferred);
    portSelect.disabled=count===0||!Array.from({length:count},(_,index)=>index+1).some(port=>!occupied(port));
  };
  function refreshNetworkManagement(message='') {
    const devices=sim.state.world.objects.filter(object=>!object.dismantled&&(object.deployedSwitch||object.deployedRecorder||object.deployedCamera));
    const populate=(select:HTMLSelectElement,preferred:string)=>{
      const current=select.value||preferred;select.replaceChildren();
      for(const device of devices){const option=document.createElement('option');option.value=device.id;option.textContent=device.name+' · '+device.id;select.appendChild(option);}
      if(devices.some(device=>device.id===current))select.value=current;
    };
    populate(networkDeviceA,networkDeviceA.value||devices[0]?.id||'');
    populate(networkDeviceB,networkDeviceB.value||devices.find(device=>device.id!==networkDeviceA.value)?.id||'');
    refreshNetworkPorts(networkDeviceA,networkPortA);refreshNetworkPorts(networkDeviceB,networkPortB);
    networkStatus.textContent=message||('Recovered Ethernet leads: '+sim.state.player.inventory.cables+'. Maximum cable run: 25 m.');
    networkLinksList.replaceChildren();
    for(const link of sim.state.world.networkLinks??[]){
      const row=document.createElement('div');row.className='network-link-row';
      const a=sim.state.world.objects.find(object=>object.id===link.a.deviceId),b=sim.state.world.objects.find(object=>object.id===link.b.deviceId);
      const label=document.createElement('span');label.textContent=(a?.name??link.a.deviceId)+' P'+link.a.port+' ↔ '+(b?.name??link.b.deviceId)+' P'+link.b.port+' · '+link.lengthMetres+' m · '+(link.condition<0.2?'LINK FAULT':Math.round(link.condition*100)+'% HEALTHY');
      const remove=document.createElement('button');remove.type='button';remove.textContent='Unplug';
      remove.addEventListener('click',()=>{const ok=sim.disconnectNetworkCable(link.id);refreshNetworkCableVisuals();refreshNetworkManagement(ok?'Patch lead recovered.':'Could not unplug this lead.');});
      row.append(label,remove);networkLinksList.appendChild(row);
    }
    if(!devices.length){networkStatus.textContent='No network-capable devices are deployed in this world yet.';}
  }
  networkDeviceA.addEventListener('change',()=>refreshNetworkPorts(networkDeviceA,networkPortA));
  networkDeviceB.addEventListener('change',()=>refreshNetworkPorts(networkDeviceB,networkPortB));
  q('.network-cable-connect').addEventListener('click',()=>{
    const result=sim.connectNetworkCable(networkDeviceA.value,Number(networkPortA.value),networkDeviceB.value,Number(networkPortB.value));
    refreshNetworkCableVisuals();refreshNetworkManagement(result.message);
  });
  function refreshSettlementPanel() {
    settlementList.replaceChildren();
    for (const settlement of sim.state.world.settlements ?? []) {
      const row = document.createElement('section'); row.className = 'settlement-row';
      const heading = document.createElement('strong'); heading.textContent = settlement.name + ' · CAMP';
      const status = document.createElement('p'); status.textContent = (settlement.shelterBuilt ? 'Shelter built' : 'No shelter') + ' · Residents ' + settlement.residentIds.length + '/' + settlement.shelterCapacity;
      const stores = document.createElement('small');
      stores.textContent = 'Stockpile (' + Object.values(settlement.stores).reduce((sum, amount) => sum + amount, 0) + '/' + settlement.storageCapacity + '): ' + Object.entries(settlement.stores).filter(([, amount]) => amount > 0).map(([kind, amount]) => kind + ' ' + amount).join(' · ');
      row.append(heading, status, stores);
      const stockActions = document.createElement('div'); stockActions.className = 'settlement-stock-actions';
      const deposit = document.createElement('button'); deposit.type = 'button'; deposit.textContent = 'Store carried resources';
      deposit.addEventListener('click', () => { const result = sim.transferSettlementSupplies(settlement.id, 'deposit'); settlementFeedback.textContent = result.message; refreshSettlementPanel(); });
      const withdraw = document.createElement('button'); withdraw.type = 'button'; withdraw.textContent = 'Withdraw stockpile';
      withdraw.disabled = Object.values(settlement.stores).every((amount) => amount === 0);
      withdraw.addEventListener('click', () => { const result = sim.transferSettlementSupplies(settlement.id, 'withdraw'); settlementFeedback.textContent = result.message; refreshSettlementPanel(); });
      stockActions.append(deposit, withdraw); row.append(stockActions);
      if (!settlement.shelterBuilt) {
        const shelter = document.createElement('button'); shelter.type = 'button'; shelter.textContent = 'Build basic shelter · 5 timber + 2 scrap';
        shelter.addEventListener('click', () => {
          const result = sim.buildSettlementShelter(settlement.id); settlementFeedback.textContent = result.message;
          if (result.ok) { const previous = settlementVisuals.get(settlement.id); if (previous) view.root.remove(previous); const visual = settlementObject(settlement); view.root.add(visual); settlementVisuals.set(settlement.id, visual); }
          refreshSettlementPanel();
        });
        row.append(shelter);
      } else if (settlement.residentIds.length < settlement.shelterCapacity) {
        const select = document.createElement('select'); select.setAttribute('aria-label', 'Choose travelling survivor for ' + settlement.name);
        const recruits = sim.state.world.npcs.filter((npc) => npc.populationOrigin === 'generated' && npc.recruitmentStatus === 'recruited');
        for (const npc of recruits) { const option = document.createElement('option'); option.value = npc.id; option.textContent = npc.name + ' · ' + npc.role; select.append(option); }
        if (recruits.length) {
          const assign = document.createElement('button'); assign.type = 'button'; assign.textContent = 'Assign survivor';
          assign.addEventListener('click', () => { if (!select.value) return; const result = sim.assignSurvivorToSettlement(settlement.id, select.value); settlementFeedback.textContent = result.message; refreshSettlementPanel(); });
          row.append(select, assign);
        } else { const empty = document.createElement('small'); empty.textContent = 'No travelling survivors available to assign.'; row.append(empty); }
      }
      if (settlement.residentIds.length) {
        const residentHeading = document.createElement('strong'); residentHeading.textContent = 'Resident duties'; row.append(residentHeading);
        for (const residentId of settlement.residentIds) {
          const resident = sim.state.world.npcs.find((npc) => npc.id === residentId);
          if (!resident) continue;
          const residentRow = document.createElement('div'); residentRow.className = 'settlement-resident-row';
          const residentName = document.createElement('span'); residentName.textContent = resident.name + ' · ' + resident.role;
          const duty = document.createElement('select'); duty.setAttribute('aria-label', resident.name + ' camp duty');
          for (const [value, label] of [['idle', 'Idle'], ['mechanic', 'Mechanic'], ['builder', 'Builder']] as const) { const option = document.createElement('option'); option.value = value; option.textContent = label; duty.append(option); }
          duty.value = resident.settlementDuty ?? 'idle';
          duty.addEventListener('change', () => { const result = sim.setSettlementResidentDuty(settlement.id, resident.id, duty.value as 'idle' | 'mechanic' | 'builder'); settlementFeedback.textContent = result.message; refreshSettlementPanel(); });
          residentRow.append(residentName, duty); row.append(residentRow);
        }
      }
      if (settlement.workOrder) {
        const progress = document.createElement('p');
        const duration = settlement.workOrder.kind === 'fabricate_components' ? 4 : 6;
        progress.textContent = settlement.workOrder.kind === 'fabricate_components' && settlement.workOrder.progressHours >= duration ? 'Component fabrication · ready, waiting for 3 scrap and stockpile space' : (settlement.workOrder.kind === 'fabricate_components' ? 'Component fabrication' : 'Storage expansion') + ' · ' + Math.min(100, Math.floor(settlement.workOrder.progressHours / duration * 100)) + '% complete';
        row.append(progress);
      } else {
        const mechanic = settlement.residentIds.some((id) => sim.state.world.npcs.find((npc) => npc.id === id)?.settlementDuty === 'mechanic');
        const builder = settlement.residentIds.some((id) => sim.state.world.npcs.find((npc) => npc.id === id)?.settlementDuty === 'builder');
        if (mechanic) { const fabricate = document.createElement('button'); fabricate.type = 'button'; fabricate.textContent = 'Fabricate component · 3 scrap / 4 in-game hours'; fabricate.addEventListener('click', () => { const result = sim.startSettlementWorkOrder(settlement.id, 'fabricate_components'); settlementFeedback.textContent = result.message; refreshSettlementPanel(); }); row.append(fabricate); }
        if (builder && settlement.storageCapacity < 120) { const expand = document.createElement('button'); expand.type = 'button'; expand.textContent = 'Expand stockpile · 8 timber + 4 scrap / 6 in-game hours'; expand.addEventListener('click', () => { const result = sim.startSettlementWorkOrder(settlement.id, 'expand_storage'); settlementFeedback.textContent = result.message; refreshSettlementPanel(); }); row.append(expand); }
      }
      settlementList.append(row);
    }
    if (!(sim.state.world.settlements ?? []).length) { const empty = document.createElement('p'); empty.textContent = 'No settlements founded yet.'; settlementList.append(empty); }
  }

  q('.settlement-found').addEventListener('click', () => {
    const result = sim.foundSettlement(settlementNameInput.value); settlementFeedback.textContent = result.message;
    if (result.ok) { const visual = settlementObject(result.settlement); view.root.add(visual); settlementVisuals.set(result.settlement.id, visual); settlementNameInput.value = 'New Camp'; }
    refreshSettlementPanel();
  });

  function openWorldMenu() {
    input.clearTouch();
    menuOpen = true;
    elWorldMenu.classList.remove('hidden');
    elMenuButton.textContent = 'CLOSE';
    refreshSaveSlots();
    refreshSettlementPanel();
    refreshNetworkManagement();
    refreshNetworkCableVisuals();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  elMenuButton.addEventListener('click', () => menuOpen ? closeWorldMenu() : openWorldMenu());

  // Escape is the consistent pause/resume control on keyboard. The world menu
  // pauses simulation time, so residents, machines and vehicles cannot advance
  // while the player is managing saves or settings.
  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.repeat || !gameStarted) return;
    event.preventDefault();
    if (menuOpen) closeWorldMenu();
    else openWorldMenu();
  });

  const saveImportButton = q('.save-import');
  const saveImportFile = q('.save-import-file') as HTMLInputElement;
  saveImportButton.addEventListener('click', () => saveImportFile.click());
  saveImportFile.addEventListener('change', async () => {
    const file = saveImportFile.files?.[0];
    saveImportFile.value = '';
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      window.alert('Save files must be smaller than 25 MB.');
      return;
    }
    try {
      const imported = parseSave(await file.text());
      if (!imported) {
        window.alert('This file is not a valid MakeDo save or uses an unsupported format.');
        return;
      }
      const suggestedName = imported.state.world.name || file.name.replace(/\.makedo\.json$/i, '').replace(/\.json$/i, '');
      const name = window.prompt('Name the imported world', suggestedName);
      if (name === null) return;
      const id = `slot-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
      writeSaveSlot(localStorage, id, name, imported);
      refreshSaveSlots();
      window.alert('Save imported. Select Load beside it when you want to play.');
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Could not import this save file.');
    }
  });

  const modImportButton = q('.mod-import');
  const modImportFile = q('.mod-import-file') as HTMLInputElement;
  const modLibraryList = q('.mod-library-list');
  const modLibraryStatus = q('.mod-library-status');
  const modWorldStatus = q('.mod-world-status');
  const applyModsToWorld = q('.mod-apply-world') as HTMLButtonElement;
  function refreshModLibrary(message = '') {
    modLibraryList.replaceChildren();
    modLibraryStatus.textContent = message;
    const library = readModLibrary(localStorage);
    if (!library.ok) { modLibraryStatus.textContent = library.error ?? 'Could not read the local mod library.'; return; }
    const loadOrder = getEnabledModLoadOrder(localStorage);
    if (!loadOrder.ok) modLibraryStatus.textContent = loadOrder.error;
    else if (loadOrder.packs.length) modLibraryStatus.textContent = 'Enabled load order: ' + loadOrder.packs.map((pack) => pack.manifest.id).join(' → ') + '.';
    else if (!message) modLibraryStatus.textContent = 'No mods enabled in this browser.';
    const worldModIds = sim.state.world.modIds ?? [];
    const installedIds = new Set(library.entries!.map((entry) => entry.pack.manifest.id));
    const missingWorldMods = worldModIds.filter((id) => !installedIds.has(id));
    const disabledWorldMods = worldModIds.filter((id) => installedIds.has(id) && !library.enabledIds!.includes(id));
    modWorldStatus.textContent = worldModIds.length
      ? 'This world records: ' + worldModIds.join(', ') + (missingWorldMods.length ? '. Missing packs: ' + missingWorldMods.join(', ') : '') + (disabledWorldMods.length ? '. Installed but disabled: ' + disabledWorldMods.join(', ') : '')
      : 'This world has no recorded mod dependencies.';
    applyModsToWorld.disabled = !loadOrder.ok;
    if (!library.entries!.length) { const empty = document.createElement('p'); empty.className = 'empty-slots'; empty.textContent = 'No mod packs installed.'; modLibraryList.appendChild(empty); return; }
    for (const entry of library.entries!) {
      const pack = entry.pack, id = pack.manifest.id;
      const row = document.createElement('div'); row.className = 'mod-entry';
      const details = document.createElement('div'); details.className = 'mod-entry-details';
      const title = document.createElement('strong'); title.textContent = pack.manifest.name + ' · ' + id;
      const meta = document.createElement('small'); meta.textContent = 'By ' + pack.manifest.author + ' · v' + pack.manifest.version + ' · ' + pack.content.worldObjects.length + ' world-object definitions';
      const description = document.createElement('span'); description.textContent = pack.manifest.description;
      details.append(title, meta, description);
      const actions = document.createElement('div'); actions.className = 'mod-entry-actions';
      const toggle = document.createElement('input'); toggle.type = 'checkbox'; toggle.checked = library.enabledIds!.includes(id); toggle.setAttribute('aria-label', 'Enable ' + pack.manifest.name);
      toggle.addEventListener('change', () => { const result = setModEnabled(localStorage, id, toggle.checked); if (!result.ok) window.alert(result.error ?? 'Could not change mod state.'); refreshModLibrary(); });
      const toggleLabel = document.createElement('label'); toggleLabel.append(toggle, document.createTextNode(' Enabled'));
      const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Uninstall';
      remove.addEventListener('click', () => { if ((sim.state.world.modIds ?? []).includes(id)) { window.alert('This world records ' + id + ' as a dependency. Update this world\'s mod list before uninstalling the pack.'); return; } if (!window.confirm('Uninstall ' + pack.manifest.name + '?')) return; const result = removeModPack(localStorage, id); if (!result.ok) window.alert(result.error ?? 'Could not uninstall mod.'); refreshModLibrary(); });
      actions.append(toggleLabel, remove); row.append(details, actions); modLibraryList.appendChild(row);
    }
  }
  applyModsToWorld.addEventListener('click', () => {
    const loadOrder = getEnabledModLoadOrder(localStorage);
    if (!loadOrder.ok) { window.alert(loadOrder.error); return; }
    const nextIds = loadOrder.packs.map((pack) => pack.manifest.id);
    if (!window.confirm('Set this world\'s mod dependency list to: ' + (nextIds.join(', ') || 'no mods') + '?')) return;
    sim.state.world.modIds = nextIds;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(createSave(sim.state)));
      refreshModLibrary('World mod dependency list updated and recovery save written.');
    } catch {
      window.alert('The world list changed in memory, but the recovery save could not be written. Use Save current world to preserve it.');
      refreshModLibrary();
    }
  });
  modImportButton.addEventListener('click', () => modImportFile.click());
  modImportFile.addEventListener('change', async () => {
    const file = modImportFile.files?.[0]; modImportFile.value = ''; if (!file) return;
    if (file.size > 2 * 1024 * 1024) { window.alert('Mod packs must be smaller than 2 MB.'); return; }
    try {
      const raw = await file.text();
      const result = installModPack(localStorage, raw);
      if (!result.ok && result.error?.includes('already installed')) {
        const replace = window.confirm(result.error + '\nReplace the installed version? This is blocked if it breaks enabled dependencies.');
        if (replace) { const updated = installModPack(localStorage, raw, true); if (!updated.ok) window.alert(updated.error ?? 'Could not replace mod pack.'); refreshModLibrary(updated.ok ? 'Mod pack updated.' : ''); return; }
      } else if (!result.ok) window.alert(result.error ?? 'Could not install mod pack.');
      refreshModLibrary(result.ok ? 'Mod pack installed.' : '');
    } catch { window.alert('Could not read this mod file.'); }
  });
  refreshModLibrary();
  q('.menu-resume').addEventListener('click', closeWorldMenu);
  q('.menu-save').addEventListener('click', () => {
    const name = window.prompt('Name this save', sim.state.world.name || 'My world');
    if (name === null) return;
    const id = `slot-${Date.now()}`;
    try { writeSaveSlot(localStorage, id, name, createSave(sim.state)); refreshSaveSlots(); }
    catch (error) { window.alert(error instanceof Error ? error.message : 'Could not save this world.'); }
  });
  const newWorldPanel = q('.new-world-panel');
  const newWorldMap = q('.new-world-map') as HTMLSelectElement;
  const newWorldSeed = q('.new-world-seed') as HTMLInputElement;
  const newWorldStart = q('.new-world-start') as HTMLSelectElement;
  const newWorldStartPreview = q('.new-world-start-preview');
  const refreshStartOptions = () => {
    const mapId: WorldMapId = newWorldMap.value === 'moorland-depot' ? 'moorland-depot' : 'graft';
    const previous = newWorldStart.value || 'generator';
    newWorldStart.replaceChildren(new Option('Balanced start (all factors)', 'generator'));
    newWorldStart.add(new Option('Prioritise resources', 'prefer-resources'));
    newWorldStart.add(new Option('Prioritise shelter', 'prefer-shelter'));
    newWorldStart.add(new Option('Prioritise road access', 'prefer-roads'));
    newWorldStart.add(new Option('Prioritise infrastructure', 'prefer-infrastructure'));
    newWorldStart.add(new Option('Prioritise nearby people', 'prefer-people'));
    newWorldStart.add(new Option('— Specific location —', '', true, false));
    for (const site of getStartingLocations(mapId)) newWorldStart.add(new Option(site.name, site.id));
    newWorldStart.value = [...newWorldStart.options].some(option => option.value === previous) ? previous : 'generator';
    const selected = getStartingLocations(mapId).find(site => site.id === newWorldStart.value);
    const preferenceLabels: Record<string, string> = {
      'prefer-resources': 'resource availability', 'prefer-shelter': 'shelter and protection',
      'prefer-roads': 'road access', 'prefer-infrastructure': 'existing infrastructure',
      'prefer-people': 'nearby people and potential recruits',
    };
    newWorldStartPreview.textContent = selected
      ? `${selected.description}. Resources ${selected.factors.resources}/5 · shelter ${selected.factors.shelter}/5 · roads ${selected.factors.roads}/5 · infrastructure ${selected.factors.infrastructure}/5 · nearby people ${selected.factors.people}/5.`
      : preferenceLabels[newWorldStart.value]
        ? `The generator will favour ${preferenceLabels[newWorldStart.value]} while retaining the world seed's deterministic selection.`
        : 'The generator will select a balanced starting site deterministically from this world seed.';
  };
  newWorldMap.addEventListener('change', refreshStartOptions);
  newWorldStart.addEventListener('change', refreshStartOptions);
  refreshStartOptions();
  const seedLibrarySelect = q('.world-seed-library') as HTMLSelectElement;
  const seedLibraryStatus = q('.seed-library-status');
  const seedImportFile = q('.seed-import-file') as HTMLInputElement;
  const makeSeedId = () => 'seed-' + (crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2));
  function refreshSeedLibrary(message = '') {
    const configs = readWorldSeedLibrary(localStorage);
    seedLibrarySelect.replaceChildren(new Option('Select a saved configuration', ''));
    for (const config of configs) seedLibrarySelect.add(new Option(config.name + ' · ' + config.mapId + ' · ' + config.seed, config.id));
    seedLibraryStatus.textContent = message || (configs.length ? configs.length + ' saved seed configuration(s).' : 'No saved seed configurations in this browser yet.');
  }
  function selectedSeedConfig(): WorldSeedConfig | undefined {
    return readWorldSeedLibrary(localStorage).find(config => config.id === seedLibrarySelect.value);
  }
  q('.seed-save').addEventListener('click', () => {
    const seed = newWorldSeed.value.trim() ? Number(newWorldSeed.value) : NaN;
    const mapId = newWorldMap.value === 'moorland-depot' ? 'moorland-depot' : newWorldMap.value === 'graft' ? 'graft' : undefined;
    if (!mapId || !Number.isInteger(seed) || seed < 1 || seed > 2_147_483_647) {
      seedLibraryStatus.textContent = 'Enter a valid whole-number seed before saving this setup.';
      return;
    }
    const name = window.prompt('Name this seed configuration', mapId === 'graft' ? 'Graft seed' : 'Moorland seed');
    if (name === null) return;
    const config: WorldSeedConfig = { version: 1, id: makeSeedId(), name: name.trim().slice(0, 48), seed, mapId, startLocationId: newWorldStart.value || 'generator', createdAt: new Date().toISOString() };
    const result = saveWorldSeedConfig(localStorage, config);
    refreshSeedLibrary(result.ok ? 'Seed configuration saved.' : result.error);
    if (result.ok) seedLibrarySelect.value = config.id;
  });
  q('.seed-load').addEventListener('click', () => {
    const config = selectedSeedConfig();
    if (!config) { seedLibraryStatus.textContent = 'Select a saved configuration first.'; return; }
    newWorldMap.value = config.mapId;
    refreshStartOptions();
    newWorldStart.value = config.startLocationId;
    refreshStartOptions();
    newWorldSeed.value = String(config.seed);
    seedLibraryStatus.textContent = 'Loaded ' + config.name + '. Generate the world when ready.';
  });
  q('.seed-delete').addEventListener('click', () => {
    const config = selectedSeedConfig();
    if (!config) { seedLibraryStatus.textContent = 'Select a saved configuration first.'; return; }
    if (!window.confirm('Delete seed configuration "' + config.name + '"? This does not delete any saved worlds.')) return;
    const result = deleteWorldSeedConfig(localStorage, config.id);
    refreshSeedLibrary(result.ok ? 'Seed configuration deleted.' : result.error);
  });
  q('.seed-export').addEventListener('click', () => {
    const config = selectedSeedConfig();
    if (!config) { seedLibraryStatus.textContent = 'Select a saved configuration first.'; return; }
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = config.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.makedo-seed.json';
    anchor.click(); URL.revokeObjectURL(url);
    seedLibraryStatus.textContent = 'Exported ' + config.name + '.';
  });
  q('.seed-import').addEventListener('click', () => seedImportFile.click());
  seedImportFile.addEventListener('change', async () => {
    const file = seedImportFile.files?.[0]; seedImportFile.value = '';
    if (!file) return;
    if (file.size > 64 * 1024) { seedLibraryStatus.textContent = 'Seed files must be smaller than 64 KB.'; return; }
    const imported = parseWorldSeedConfig(await file.text());
    if (!imported) { seedLibraryStatus.textContent = 'This is not a valid MakeDo seed configuration.'; return; }
    const config = { ...imported, id: makeSeedId(), createdAt: new Date().toISOString() };
    const result = saveWorldSeedConfig(localStorage, config);
    refreshSeedLibrary(result.ok ? 'Imported ' + imported.name + ' as a new library entry.' : result.error);
    if (result.ok) seedLibrarySelect.value = config.id;
  });
  refreshSeedLibrary();
  const newWorldStatus = q('.new-world-status');
  q('.menu-new').addEventListener('click', () => {
    if (!menuOpen) openWorldMenu();
    newWorldPanel.classList.remove('hidden');
    newWorldSeed.value = '';
    newWorldStatus.textContent = 'Select a preset and seed, then generate the world.';
    newWorldSeed.focus();
  });
  q('.new-world-random').addEventListener('click', () => {
    newWorldSeed.value = String(Math.floor(Math.random() * 2_000_000_000) + 1);
    newWorldStatus.textContent = 'A new seed has been selected. You can still edit it before generation.';
  });
  q('.new-world-cancel').addEventListener('click', () => newWorldPanel.classList.add('hidden'));
  q('.new-world-generate').addEventListener('click', () => {
    const mapId = newWorldMap.value === 'moorland-depot' ? 'moorland-depot' : newWorldMap.value === 'graft' ? 'graft' : undefined;
    const seed = newWorldSeed.value.trim() ? Number(newWorldSeed.value) : Math.floor(Math.random() * 2_000_000_000) + 1;
    const startId = newWorldStart.value || 'generator';
    if (!mapId || !Number.isInteger(seed) || seed < 1 || seed > 2_147_483_647) {
      newWorldStatus.textContent = 'Enter a whole-number seed between 1 and 2147483647, or leave it blank for a random seed.';
      return;
    }
    if (!window.confirm('Generate a new world? Named save slots will be kept; the automatic recovery world will be replaced.')) return;
    try {
      // Write the complete request before publishing the action flag. Startup only
      // treats the request as intentional once every parameter has been stored.
      localStorage.setItem('makedo.pending-world-seed', String(seed));
      localStorage.setItem('makedo.pending-world-map', mapId);
      localStorage.setItem('makedo.pending-world-start', startId);
      localStorage.setItem('makedo.pending-world-action', 'new');
      suppressExitSave = true;
      localStorage.removeItem(SAVE_KEY);
      for (const key of LEGACY_SAVE_KEYS) localStorage.removeItem(key);
      window.location.reload();
    } catch {
      suppressExitSave = false;
      try {
        localStorage.removeItem('makedo.pending-world-action');
        localStorage.removeItem('makedo.pending-world-seed');
        localStorage.removeItem('makedo.pending-world-map');
        localStorage.removeItem('makedo.pending-world-start');
      } catch { /* Storage may remain unavailable; do not mask the original failure. */ }
      newWorldStatus.textContent = 'Browser storage is unavailable; the new world could not be started.';
    }
  });
  q('.title-new').addEventListener('click', () => { startGame(false); (q('.menu-new') as HTMLButtonElement).click(); });
  q('.title-mods').addEventListener('click', () => { startGame(false); openWorldMenu(); });
  const settingsPanel = q('.menu-settings');
  const settingsToggle = q('.menu-settings-toggle') as HTMLButtonElement;
  const settingsTextScale = q('.setting-text-scale') as HTMLSelectElement;
  const settingsRenderQuality = q('.setting-render-quality') as HTMLSelectElement;
  const settingsStatus = q('.settings-status');
  settingsTextScale.value = clientSettings.textScale;
  settingsRenderQuality.value = clientSettings.renderQuality;
  const applyClientSettings = () => {
    clientSettings = { textScale: settingsTextScale.value as ClientSettings['textScale'], renderQuality: settingsRenderQuality.value as ClientSettings['renderQuality'] };
    document.documentElement.style.setProperty('--text-scale', clientSettings.textScale);
    renderer.setPixelRatio(renderPixelRatio());
    renderer.setSize(window.innerWidth, window.innerHeight);
    try {
      localStorage.setItem(CLIENT_SETTINGS_KEY, JSON.stringify(clientSettings));
      settingsStatus.textContent = 'Settings saved.';
    } catch {
      settingsStatus.textContent = 'Applied for this session; browser storage is unavailable, so settings will not persist.';
    }
  };
  const keybindingList = q('.keybinding-list');
  const keybindingStatus = q('.keybinding-status');
  const controlNames: Record<Control, string> = {
    forward: 'Move forward', back: 'Move backward', left: 'Move left', right: 'Move right',
    run: 'Run', handbrake: 'Handbrake', turnLeft: 'Look left', turnRight: 'Look right',
    interact: 'Interact', inspect: 'Inspect', survey: 'Survey', notebook: 'Notebook',
    inventory: 'Inventory', tow: 'Tow vehicle', menu: 'Pause menu',
    circuitSource: 'Circuit source', circuitTarget: 'Circuit target', circuitConnect: 'Connect circuit',
    radioTuneDown: 'Radio tune down', radioTuneUp: 'Radio tune up',
    radioVolumeDown: 'Radio volume down', radioVolumeUp: 'Radio volume up',
    cameraView: 'Camera view', cameraHistory: 'Camera history', cameraNext: 'Next camera',
    buildMode: 'Construction mode', buildPlace: 'Place construction', buildDismantle: 'Dismantle',
    buildRepair: 'Repair construction', buildPartNext: 'Next part', buildPartPrevious: 'Previous part',
    buildRepairPart: 'Repair part', buildRemovePart: 'Remove part', buildReplacePart: 'Replace part',
    buildRotateLeft: 'Rotate left', buildRotateRight: 'Rotate right',
    buildPiece1: 'Select piece 1', buildPiece2: 'Select piece 2',
    buildPiece3: 'Select piece 3', buildPiece4: 'Select piece 4', buildPieceNext: 'Next piece',
  };
  const keyName = (code: string) => code.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Arrow/, '').replace(/^Bracket/, '').replace(/Left$/, ' (left)').replace(/Right$/, ' (right)').replace(/^Page/, 'Page ');
  const refreshKeybindings = () => {
    keybindingList.replaceChildren();
    for (const control of Object.keys(DEFAULT_KEYMAP) as Control[]) {
      const row = document.createElement('div');
      row.className = 'keybinding-row';
      const name = document.createElement('span');
      name.textContent = controlNames[control];
      const key = document.createElement('kbd');
      key.textContent = input.keymap[control].map(keyName).join(' / ');
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Change';
      button.setAttribute('aria-label', 'Change ' + controlNames[control] + ' binding');
      button.addEventListener('click', () => {
        button.textContent = 'Press a key…';
        keybindingStatus.textContent = 'Press a key for ' + controlNames[control] + '. Press Escape to cancel.';
        input.captureBinding(control, (_success, message) => {
          keybindingStatus.textContent = message;
          refreshKeybindings();
        });
      });
      row.append(name, key, button);
      keybindingList.append(row);
    }
  };
  refreshKeybindings();
  q('.keybinding-reset').addEventListener('click', () => {
    keybindingStatus.textContent = input.resetKeymap();
    refreshKeybindings();
  });
  settingsTextScale.addEventListener('change', applyClientSettings);
  settingsRenderQuality.addEventListener('change', applyClientSettings);
  settingsToggle.addEventListener('click', () => {
    const opening = settingsPanel.classList.contains('hidden');
    settingsPanel.classList.toggle('hidden', !opening);
    settingsToggle.setAttribute('aria-expanded', String(opening));
    settingsToggle.textContent = opening ? 'Hide settings' : 'Settings';
  });
  q('.title-settings').addEventListener('click', () => {
    startGame(false);
    openWorldMenu();
    settingsPanel.classList.remove('hidden');
    settingsToggle.setAttribute('aria-expanded', 'true');
    settingsToggle.textContent = 'Hide settings';
  });


  // ── Recovered-component workbench (first playable slice) ──
  let deviceAssembly: DeviceAssembly = sim.state.deviceAssemblies[0] ?? createDeviceAssembly('workbench-draft', 'Workshop prototype');
  if (!sim.state.deviceAssemblies.length) sim.state.deviceAssemblies.push(deviceAssembly);
  const persistDeviceAssembly = () => {
    deviceAssembly.name = elAssemblyName.value.trim() || 'Workshop prototype';
    const index = sim.state.deviceAssemblies.findIndex((item) => item.id === deviceAssembly.id);
    if (index >= 0) sim.state.deviceAssemblies[index] = structuredClone(deviceAssembly);
    else sim.state.deviceAssemblies.push(structuredClone(deviceAssembly));
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(createSave(sim.state)));
    } catch {
      // Keep the live draft; the next manual save can retry if browser storage is full.
    }
  };
  const elWorkbench = q('.assembly-workbench');
  const elAssemblyStatus = q('.assembly-status');
  const elAssemblyProject = q('.assembly-project') as HTMLSelectElement;
  const elAssemblyParts = q('.assembly-parts');
  const elAssemblyInventory = q('.assembly-inventory') as HTMLSelectElement;
  const elAssemblyLeft = q('.assembly-left') as HTMLSelectElement;
  const elAssemblyRight = q('.assembly-right') as HTMLSelectElement;
  const elAssemblyInterface = q('.assembly-interface') as HTMLSelectElement;
  const elAssemblyName = q('.assembly-name') as HTMLInputElement;
  elAssemblyName.value = deviceAssembly.name;
  const makeOption = (label: string, value: string) => {
    const option = document.createElement('option');
    option.textContent = label;
    option.value = value;
    return option;
  };
  function refreshAssemblyControls() {
    const activeId = deviceAssembly.id;
    elAssemblyProject.replaceChildren(...sim.state.deviceAssemblies.map((assembly) => makeOption(assembly.name, assembly.id)));
    elAssemblyProject.value = activeId;
    const inventory = sim.state.player.inventory.recoveredComponents;
    elAssemblyInventory.replaceChildren();
    for (const component of inventory) {
      const used = deviceAssembly.components.some((item) => item.id === component.id);
      elAssemblyInventory.appendChild(makeOption(
        component.name + (used ? ' · added' : '') + ' · ' + Math.round(component.condition * 100) + '%',
        component.id,
      ));
      if (used) elAssemblyInventory.lastElementChild?.setAttribute('disabled', 'true');
    }
    elAssemblyInventory.disabled = inventory.every((component) => deviceAssembly.components.some((item) => item.id === component.id));
    const selected = deviceAssembly.components;
    for (const [index, select] of [elAssemblyLeft, elAssemblyRight].entries()) {
      const previous = select.value;
      select.replaceChildren(...selected.map((component) => makeOption(component.name, component.id)));
      if (selected.some((component) => component.id === previous)) select.value = previous;
      else if (index === 1 && selected.length > 1) select.value = selected[1].id;
    }
    elAssemblyInterface.replaceChildren();
    const left = selected.find((component) => component.id === elAssemblyLeft.value);
    const right = selected.find((component) => component.id === elAssemblyRight.value);
    const pairs = left && right && left.id !== right.id ? compatibleInterfacePairs(left.interfaces, right.interfaces) : [];
    for (const pair of pairs) {
      elAssemblyInterface.appendChild(makeOption(pair.label, pair.aInterface + '::' + pair.bInterface));
    }
    elAssemblyInterface.disabled = pairs.length === 0;
    elWorkbench.querySelector('.assembly-connect')!.toggleAttribute('disabled', pairs.length === 0);
    elAssemblyParts.replaceChildren();
    for (const component of selected) {
      const row = document.createElement('div');
      row.className = 'assembly-part';
      const description = document.createElement('span');
      description.textContent = component.name + ' · ' + component.material + ' · ' + Math.round(component.condition * 100) + '% condition · ' + component.interfaces.join(', ') + (component.faults.length ? ' · faults: ' + component.faults.join(', ') : '');
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Return to inventory';
      remove.addEventListener('click', () => {
        const result = returnAssemblyComponent(deviceAssembly, sim.state.player.inventory.recoveredComponents, component.id);
        if (result.issues.length) { elAssemblyStatus.textContent = result.issues.join(' '); return; }
        deviceAssembly = result.assembly;
        sim.state.player.inventory.recoveredComponents = result.inventory;
        persistDeviceAssembly();
        refreshAssemblyControls();
      });
      row.append(description, remove);
      elAssemblyParts.appendChild(row);
    }
    if (!selected.length) {
      const empty = document.createElement('p');
      empty.textContent = 'No components installed in this draft. Recover parts from the portable radio, drill, computer or security camera first.';
      elAssemblyParts.appendChild(empty);
    }
    elAssemblyStatus.textContent = selected.length + ' component(s) · ' + deviceAssembly.connections.length + ' connection(s) · ' + validateDeviceAssembly(deviceAssembly).length + ' structural issue(s)';
  }
  elAssemblyName.addEventListener('change', persistDeviceAssembly);
  elAssemblyProject.addEventListener('change', () => {
    persistDeviceAssembly();
    const selected = sim.state.deviceAssemblies.find((item) => item.id === elAssemblyProject.value);
    if (!selected) return;
    deviceAssembly = structuredClone(selected);
    elAssemblyName.value = deviceAssembly.name;
    q('.assembly-diagnostics').replaceChildren();
    refreshAssemblyControls();
  });
  q('.assembly-new').addEventListener('click', () => {
    if (sim.state.deviceAssemblies.length >= 100) {
      elAssemblyStatus.textContent = 'The save already contains the maximum of 100 assembly projects.';
      return;
    }
    persistDeviceAssembly();
    const id = 'assembly-' + crypto.randomUUID();
    deviceAssembly = createDeviceAssembly(id, 'New device ' + (sim.state.deviceAssemblies.length + 1));
    sim.state.deviceAssemblies.push(structuredClone(deviceAssembly));
    elAssemblyName.value = deviceAssembly.name;
    persistDeviceAssembly();
    q('.assembly-diagnostics').replaceChildren();
    refreshAssemblyControls();
  });
  q('.assembly-delete').addEventListener('click', () => {
    if (!window.confirm('Delete this assembly draft and return all of its components to loose inventory?')) return;
    for (const component of deviceAssembly.components) {
      if (!sim.state.player.inventory.recoveredComponents.some((item) => item.id === component.id)) {
        sim.state.player.inventory.recoveredComponents.push(structuredClone(component));
      }
    }
    sim.state.deviceAssemblies = sim.state.deviceAssemblies.filter((item) => item.id !== deviceAssembly.id);
    if (!sim.state.deviceAssemblies.length) {
      deviceAssembly = createDeviceAssembly('workbench-draft', 'Workshop prototype');
      sim.state.deviceAssemblies.push(deviceAssembly);
    } else {
      deviceAssembly = structuredClone(sim.state.deviceAssemblies[0]);
    }
    elAssemblyName.value = deviceAssembly.name;
    persistDeviceAssembly();
    q('.assembly-diagnostics').replaceChildren();
    refreshAssemblyControls();
  });
  q('.menu-workbench').addEventListener('click', () => {
    const opening = elWorkbench.classList.contains('hidden');
    if (opening && !menuOpen) openWorldMenu();
    elWorkbench.classList.toggle('hidden', !opening);
    q('.menu-workbench').textContent = opening ? 'Hide workbench' : 'Open workbench';
    if (opening) refreshAssemblyControls();
  });
  q('.assembly-add').addEventListener('click', () => {
    const result = installRecoveredComponent(deviceAssembly, sim.state.player.inventory.recoveredComponents, elAssemblyInventory.value);
    if (result.issues.length) { elAssemblyStatus.textContent = result.issues.join(' '); return; }
    deviceAssembly = result.assembly;
    sim.state.player.inventory.recoveredComponents = result.inventory;
    persistDeviceAssembly();
    refreshAssemblyControls();
  });
  const refreshInterfaceOptions = () => refreshAssemblyControls();
  elAssemblyLeft.addEventListener('change', refreshInterfaceOptions);
  elAssemblyRight.addEventListener('change', refreshInterfaceOptions);
  q('.assembly-connect').addEventListener('click', () => {
    const [leftInterface, rightInterface] = elAssemblyInterface.value.split('::');
    if (!leftInterface || !rightInterface) { elAssemblyStatus.textContent = 'Select a compatible interface pair first.'; return; }
    const result = connectAssemblyComponents(deviceAssembly,
      { componentId: elAssemblyLeft.value, interfaceId: leftInterface },
      { componentId: elAssemblyRight.value, interfaceId: rightInterface });
    if (result.issues.length) { elAssemblyStatus.textContent = result.issues.join(' '); return; }
    deviceAssembly = result.assembly;
    persistDeviceAssembly();
    refreshAssemblyControls();
  });
  q('.assembly-diagnose').addEventListener('click', () => {
    const output = q('.assembly-diagnostics');
    output.replaceChildren();
    const reports = diagnoseAssembly(deviceAssembly.components);
    if (!reports.length) {
      output.textContent = 'No components to diagnose. Add recovered components to the draft first.';
      return;
    }
    for (const report of reports) {
      const card = document.createElement('article');
      card.className = 'assembly-diagnostic';
      const heading = document.createElement('strong');
      heading.textContent = report.componentName + ' · ' + report.health.toUpperCase() + ' · ' + Math.round(report.condition * 100) + '%';
      const summary = document.createElement('p');
      summary.textContent = report.summary;
      card.append(heading, summary);
      for (const finding of report.findings) {
        const item = document.createElement('div');
        item.className = 'assembly-finding';
        item.textContent = finding.severity.toUpperCase() + ' · ' + finding.category + ' · ' + finding.fault + ' — ' + finding.suggestedChecks.join('; ');
        card.appendChild(item);
      }
      const bench = document.createElement('small');
      bench.textContent = report.repairableAtBench
        ? 'Potential bench-service candidate; confirm the fault and required tools before repair.'
        : 'Do not assume a routine bench repair will resolve this fault.';
      card.appendChild(bench);
      const installed = deviceAssembly.components.find((component) => component.id === report.componentId);
      if (installed && report.repairableAtBench) {
        const service = document.createElement('button');
        service.type = 'button';
        service.textContent = 'Service one fault · 1 stock unit (available: ' + sim.state.player.inventory.components + ')';
        service.disabled = sim.state.player.inventory.components < 1;
        service.addEventListener('click', () => {
          const index = deviceAssembly.components.findIndex((component) => component.id === report.componentId);
          if (index < 0) return;
          const result = repairComponent(deviceAssembly.components[index], sim.state.player.inventory.components);
          if (result.issues.length) {
            elAssemblyStatus.textContent = result.issues.join(' ');
            return;
          }
          deviceAssembly.components[index] = result.component;
          deviceAssembly.tests = [];
          sim.state.player.inventory.components = result.componentsRemaining;
          persistDeviceAssembly();
          elAssemblyStatus.textContent = 'Serviced ' + result.component.name + ': resolved "' + result.repairedFault + '", condition +' + Math.round(result.conditionGain * 100) + '%. Remaining workshop stock: ' + result.componentsRemaining + '.';
          q('.assembly-diagnose').click();
          refreshAssemblyControls();
        });
        card.appendChild(service);
      }
      output.appendChild(card);
    }
  });
  q('.assembly-bench-test').addEventListener('click', () => {
    deviceAssembly.tests = runAssemblyBenchTests(deviceAssembly);
    persistDeviceAssembly();
    const output = q('.assembly-tests');
    output.replaceChildren();
    const notice = document.createElement('p');
    notice.textContent = 'Structural and continuity checks only. These results do not simulate voltage, current, RF reception, audio output or mechanical load.';
    output.appendChild(notice);
    for (const test of deviceAssembly.tests) {
      const row = document.createElement('article');
      row.className = 'assembly-bench-result';
      const heading = document.createElement('strong');
      heading.textContent = (test.passed ? 'PASS · ' : 'FAIL · ') + test.label;
      const detail = document.createElement('p');
      detail.textContent = test.detail ?? test.description;
      row.append(heading, detail);
      output.appendChild(row);
    }
    const passed = deviceAssembly.tests.filter((test) => test.passed).length;
    elAssemblyStatus.textContent = 'BENCH CHECKS · ' + passed + '/' + deviceAssembly.tests.length + ' passed. This is not an operational test.';
  });
  q('.assembly-validate').addEventListener('click', () => {
    persistDeviceAssembly();
    const structural = validateDeviceAssembly(deviceAssembly);
    const build = toBuildInstance(deviceAssembly);
    const unavailable = build.capabilities.filter((capability) => !capability.available);
    const lines = structural.concat(unavailable.map((capability) => capability.capability + ' is unavailable because its component is faulty or below the condition threshold.'));
    elAssemblyStatus.textContent = lines.length ? 'NOT READY · ' + lines.join(' ') : 'STRUCTURALLY VALID · All installed components are recovered, connected and free of reported faults. Operating tests are still required.';
  });
  q('.assembly-regional-check').addEventListener('click', () => {
    const report = validateRegionalMachineAssembly(deviceAssembly);
    const output = q('.assembly-regional-results');
    output.replaceChildren();
    const notice = document.createElement('p');
    notice.textContent = 'Prototype assembly validation only. This does not establish field power, operating radius, terrain control, material conversion or safe operation.';
    output.appendChild(notice);
    for (const check of report.checks) {
      const row = document.createElement('article');
      row.className = 'assembly-bench-result';
      const heading = document.createElement('strong');
      heading.textContent = (check.passed ? 'PASS · ' : 'NEEDS WORK · ') + check.label;
      const detail = document.createElement('p');
      detail.textContent = check.detail;
      row.append(heading, detail);
      output.appendChild(row);
    }
    elAssemblyStatus.textContent = report.readyForPrototype
      ? 'REGIONAL MACHINE · PROTOTYPE READY. Next: define and test the field assembly and its operating envelope.'
      : 'REGIONAL MACHINE · INCOMPLETE. ' + report.issues.join(' ');
  });

  let pendingRegionalOperation: RegionalTerrainRequest | null = null;
  const regionalStatus = q('.regional-operation-status');
  const regionalExecute = q('.regional-execute') as HTMLButtonElement;
  const makeRegionalRequest = (): RegionalTerrainRequest | null => {
    const radius = Number((q('.regional-radius') as HTMLInputElement).value);
    const profile = (q('.regional-profile') as HTMLSelectElement).value as RegionalTerrainRequest['profile'];
    if (!Number.isFinite(radius) || radius < 3 || radius > 12) {
      regionalStatus.textContent = 'Choose a radius between 3 and 12 metres.';
      return null;
    }
    const centre = { x: sim.state.player.x, z: sim.state.player.z };
    const cellX = Math.round(centre.x / 4), cellZ = Math.round(centre.z / 4);
    return {
      id: `field-${cellX}-${cellZ}`,
      centre,
      radius,
      profile,
      seed: sim.state.world.seed,
    };
  };
  q('.regional-preview').addEventListener('click', () => {
    persistDeviceAssembly();
    const operation = makeRegionalRequest();
    if (!operation) { pendingRegionalOperation = null; regionalExecute.disabled = true; return; }
    const preview = previewRegionalMachineOperation(sim.state, deviceAssembly.id, operation);
    pendingRegionalOperation = preview.feasible ? operation : null;
    regionalExecute.disabled = !preview.feasible;
    regionalStatus.replaceChildren();
    const summary = document.createElement('p');
    summary.textContent = preview.feasible
      ? `READY · ${preview.cellsToGenerate} new terrain cells · ${preview.cellsToReplace} generated cells replaced · ${preview.cost.scrap} scrap · ${preview.cost.components} components · ${preview.cost.generatorFuelHours.toFixed(2)} generator fuel hours.`
      : 'NOT READY · ' + preview.diagnostics.join(' ');
    regionalStatus.appendChild(summary);
    const protection = document.createElement('p');
    protection.textContent = 'Authored map ground, legacy scenery, player construction, buildings, stations, vehicles, salvage and world objects are preserved.';
    regionalStatus.appendChild(protection);
  });
  regionalExecute.addEventListener('click', () => {
    if (!pendingRegionalOperation) return;
    const result = executeRegionalMachineOperation(sim.state, deviceAssembly.id, pendingRegionalOperation);
    pendingRegionalOperation = null;
    regionalExecute.disabled = true;
    regionalStatus.textContent = result.message;
    if (!result.ok) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(createSave(sim.state)));
      window.alert(result.message + '\\nThe world will reload to rebuild the terrain visuals.');
      window.location.reload();
    } catch {
      regionalStatus.textContent = result.message + ' The terrain changed in memory, but the recovery save could not be written. Use Save current world before leaving.';
    }
  });
  q('.assembly-reset').addEventListener('click', () => {
    for (const component of deviceAssembly.components) {
      sim.state.player.inventory.recoveredComponents.push(structuredClone(component));
    }
    deviceAssembly = createDeviceAssembly(deviceAssembly.id, elAssemblyName.value.trim() || 'Workshop prototype');
    persistDeviceAssembly();
    q('.assembly-diagnostics').replaceChildren();
    refreshAssemblyControls();
  });
  const elRadioFrequency = q('.radio-frequency') as HTMLInputElement;
  const elRadioVolume = q('.radio-volume') as HTMLInputElement;
  const elRadioResult = q('.radio-result');
  const elRadioFrequencyValue = q('.radio-frequency-value');
  const elRadioVolumeValue = q('.radio-volume-value');
  let lastRadioReadout = '';
  function refreshRadioReadout() {
    const frequency = Number(elRadioFrequency.value);
    const volume = Number(elRadioVolume.value) / 100;
    elRadioFrequencyValue.textContent = frequency.toFixed(1) + ' MHz';
    elRadioVolumeValue.textContent = Math.round(volume * 100) + '%';
    const signal = radioSignalAt(sim.state.world, sim.state.player.x, sim.state.player.z, frequency);
    const result = simulateRadio(deviceAssembly, {
      tunedFrequencyMHz: frequency,
      volume,
      supplyVoltage: 12,
      signal,
    });
    const detail = [
      result.state.toUpperCase().replace('-', ' '),
      result.stationName ? result.stationName + ' · ' + result.frequencyMHz.toFixed(1) + ' MHz' : 'No station locked',
      'Signal ' + Math.round(result.signalQuality * 100) + '%',
      'Output ' + Math.round(result.audioLevel * 100) + '%',
      result.explanation,
      ...result.faults,
    ].join(' · ');
    if (detail !== lastRadioReadout) {
      elRadioResult.textContent = detail;
      elRadioResult.dataset.state = result.state;
      lastRadioReadout = detail;
    }
  }
  q('.radio-deploy').addEventListener('click', () => {
    persistDeviceAssembly();
    const result = sim.deployRadio(deviceAssembly.id);
    if (!result.ok) {
      elRadioResult.textContent = result.message;
      return;
    }
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(createSave(sim.state)));
      window.alert(result.message + '\\nThe world will reload to place the radio in the scene.');
      window.location.reload();
    } catch {
      elRadioResult.textContent = result.message + ' The radio exists in memory, but the recovery save could not be written. Save the world before leaving.';
    }
  });
  const recorderDeployButton=document.createElement('button');recorderDeployButton.type='button';recorderDeployButton.className='recorder-deploy';recorderDeployButton.textContent='Deploy network video recorder';recorderDeployButton.addEventListener('click',()=>{persistDeviceAssembly();const result=sim.deployNetworkRecorder(deviceAssembly.id);if(!result.ok){elRadioResult.textContent=result.message;return;}try{localStorage.setItem(SAVE_KEY,JSON.stringify(createSave(sim.state)));window.alert(result.message+'\\nThe world will reload to place the recorder in the scene.');window.location.reload();}catch{elRadioResult.textContent=result.message+' The recorder exists in memory, but the recovery save could not be written.';}});q('.radio-deploy').parentElement?.appendChild(recorderDeployButton);
  const cameraDeployButton=document.createElement('button');cameraDeployButton.type='button';cameraDeployButton.className='camera-deploy';cameraDeployButton.textContent='Deploy security camera';cameraDeployButton.addEventListener('click',()=>{persistDeviceAssembly();const result=sim.deploySecurityCamera(deviceAssembly.id);if(!result.ok){elRadioResult.textContent=result.message;return;}try{localStorage.setItem(SAVE_KEY,JSON.stringify(createSave(sim.state)));window.alert(result.message+'\\nThe world will reload to place the camera in the scene.');window.location.reload();}catch{elRadioResult.textContent=result.message+' The camera exists in memory, but the recovery save could not be written.';}});q('.radio-deploy').parentElement?.appendChild(cameraDeployButton);
  elRadioFrequency.addEventListener('input', refreshRadioReadout);
  elRadioVolume.addEventListener('input', refreshRadioReadout);
  refreshRadioReadout();
  refreshAssemblyControls();

  const constructionKinds = ['timber-wall', 'timber-floor', 'timber-post', 'scrap-panel'] as const;
  let constructionMode = false;
  let constructionSelection = 0;
  let constructionRotation = 0;
  let inspectedConstructionId: string | null = null;
  let inspectedConstructionComponents: { id: string; label: string; material: 'timber' | 'scrap'; condition: number; installed?: boolean }[] = [];
  let inspectedConstructionIndex = 0;
  function updateConstructionHighlight() {
    const visual = inspectedConstructionId ? constructionVisuals.get(inspectedConstructionId) : undefined;
    for (const [id, candidate] of constructionVisuals) {
      if (id !== inspectedConstructionId) highlightConstructionComponent(candidate);
    }
    const selected = inspectedConstructionComponents[inspectedConstructionIndex];
    if (visual) highlightConstructionComponent(visual, selected?.id);
  }
  function renderConstructionInspection(message?: string) {
    const selected = inspectedConstructionComponents[inspectedConstructionIndex];
    const selectionLine = selected
      ? '\nSelected: ' + selected.label + (selected.installed === false ? ' · REMOVED · press J to replace' : ' · ' + selected.condition + '% · repair: ' + selected.material)
      : '';
    elConstructionFeedback.textContent = (message ?? '') + selectionLine;
  }
  function inspectConstruction() {
    const result = sim.inspectNearestConstruction();
    elConstructionFeedback.textContent = result.message;
    if (!result.ok) {
      inspectedConstructionId = null;
      inspectedConstructionComponents = [];
      inspectedConstructionIndex = 0;
      updateConstructionHighlight();
      return;
    }
    inspectedConstructionId = result.blockId;
    inspectedConstructionComponents = result.components;
    inspectedConstructionIndex = Math.min(inspectedConstructionIndex, Math.max(0, inspectedConstructionComponents.length - 1));
    renderConstructionInspection(result.message);
    updateConstructionHighlight();
  }
  function moveConstructionPart(direction: number) {
    if (!inspectedConstructionId || inspectedConstructionComponents.length === 0) {
      elConstructionFeedback.textContent = 'Inspect a built piece with F before selecting its subcomponents.';
      return;
    }
    inspectedConstructionIndex = (inspectedConstructionIndex + direction + inspectedConstructionComponents.length) % inspectedConstructionComponents.length;
    renderConstructionInspection('Subcomponent selected');
    updateConstructionHighlight();
  }
  function refreshConstructionVisual(id: string) {
    const previous = constructionVisuals.get(id);
    if (previous) view.root.remove(previous);
    const block = sim.state.world.blocks.find((candidate) => candidate.id === id);
    if (!block) {
      constructionVisuals.delete(id);
      return;
    }
    const visual = buildBlockVisual(block);
    visual.userData.blockId = id;
    view.root.add(visual);
    constructionVisuals.set(id, visual);
    updateConstructionHighlight();
  }
  function removeSelectedConstructionPart() {
    const selected = inspectedConstructionComponents[inspectedConstructionIndex];
    if (!inspectedConstructionId || !selected) {
      elConstructionFeedback.textContent = 'Inspect a built piece with F and select a subcomponent first.';
      return;
    }
    const result = sim.removeConstructionSubcomponent(inspectedConstructionId, selected.id);
    if (!result.ok) {
      elConstructionFeedback.textContent = result.message;
      return;
    }
    refreshConstructionVisual(inspectedConstructionId);
    inspectConstruction();
    elConstructionFeedback.textContent = result.message + '\n' + elConstructionFeedback.textContent;
  }
  function replaceSelectedConstructionPart() {
    const selected = inspectedConstructionComponents[inspectedConstructionIndex];
    if (!inspectedConstructionId || !selected) {
      elConstructionFeedback.textContent = 'Inspect a built piece with F and select a subcomponent first.';
      return;
    }
    const result = sim.replaceConstructionSubcomponent(inspectedConstructionId, selected.id);
    if (!result.ok) {
      elConstructionFeedback.textContent = result.message;
      return;
    }
    refreshConstructionVisual(inspectedConstructionId);
    inspectConstruction();
    elConstructionFeedback.textContent = result.message + '\n' + elConstructionFeedback.textContent;
  }

  function repairSelectedConstructionPart() {
    const selected = inspectedConstructionComponents[inspectedConstructionIndex];
    if (!inspectedConstructionId || !selected) {
      elConstructionFeedback.textContent = 'Inspect a built piece with F and select a subcomponent first.';
      return;
    }
    const result = sim.repairConstructionSubcomponent(inspectedConstructionId, selected.id);
    if (!result.ok) {
      elConstructionFeedback.textContent = result.message;
      return;
    }
    inspectConstruction();
  }
  const constructionGhostMaterial = new THREE.MeshBasicMaterial({ color: 0x39a9b5, wireframe: true, transparent: true, opacity: 0.48 });
  let constructionGhost = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.4, 0.18), constructionGhostMaterial);
  constructionGhost.visible = false;
  scene.add(constructionGhost);
  function updateConstructionGhost() {
    const p = sim.state.player;
    const kind = constructionKinds[constructionSelection];
    const sizes = kind === 'timber-wall' ? [2.5, 2.4, 0.18] : kind === 'timber-floor' ? [2.5, 0.16, 2.5] : kind === 'timber-post' ? [0.18, 2.4, 0.18] : [2.5, 2.1, 0.12];
    const geometry = constructionGhost.geometry as THREE.BoxGeometry;
    const current = geometry.parameters;
    if (current.width !== sizes[0] || current.height !== sizes[1] || current.depth !== sizes[2]) {
      constructionGhost.geometry.dispose();
      constructionGhost.geometry = new THREE.BoxGeometry(sizes[0], sizes[1], sizes[2]);
    }
    const distance = 3;
    const x = Math.round((p.x + Math.sin(p.rot) * distance) * 2) / 2;
    const z = Math.round((p.z + Math.cos(p.rot) * distance) * 2) / 2;
    constructionGhost.position.set(x, sizes[1] / 2, z);
    constructionGhost.rotation.y = constructionRotation;
    constructionGhost.visible = constructionMode && !menuOpen && !p.inVehicle;
    elConstructionPanel.classList.toggle('hidden', !constructionMode || menuOpen || !!p.inVehicle);
    if (constructionMode) {
      const spec = CONSTRUCTION_PIECES[kind];
      const stock = sim.state.player.inventory[spec.material];
      const candidate = createConstructionBlock('preview', kind, x, z, constructionRotation);
      const placement = checkConstructionPlacement(sim.state.world, candidate, p);
      const valid = placement.ok && stock >= spec.cost;
      constructionGhostMaterial.color.set(valid ? 0x39a9b5 : 0xb76550);
      const issue = stock < spec.cost ? 'Need more ' + spec.material : placement.reason ?? '';
      elConstructionStatus.textContent = spec.label + ' · cost ' + spec.cost + ' ' + spec.material + ' · carried ' + stock + ' · ' + (valid ? 'READY TO PLACE' : issue);
    }
  }
  function placeSelectedConstruction() {
    const p = sim.state.player;
    const x = Math.round((p.x + Math.sin(p.rot) * 3) * 2) / 2;
    const z = Math.round((p.z + Math.cos(p.rot) * 3) * 2) / 2;
    const result = sim.placeConstruction(constructionKinds[constructionSelection], x, z, constructionRotation);
    elConstructionFeedback.textContent = result.message;
    if (result.ok && result.block) {
      const visual = buildBlockVisual(result.block);
      visual.userData.blockId = result.block.id;
      view.root.add(visual);
      constructionVisuals.set(result.block.id, visual);
    }
  }
  function repairNearestConstruction() {
    const result = sim.repairNearestConstruction();
    elConstructionFeedback.textContent = result.message;
  }
  function dismantleNearestConstruction() {
    const result = sim.dismantleNearestConstruction();
    elConstructionFeedback.textContent = result.message;
    if (result.ok && result.block) {
      const visual = constructionVisuals.get(result.block.id);
      if (visual) view.root.remove(visual);
      constructionVisuals.delete(result.block.id);
      if (inspectedConstructionId === result.block.id) {
        inspectedConstructionId = null;
        inspectedConstructionComponents = [];
        inspectedConstructionIndex = 0;
        updateConstructionHighlight();
      }
    }
  }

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
  let camYaw = sim.state.player.rot; // camera sits behind the player to start
  let camPitch = 0.32;
  let camDist = 6;
  let zoomDistance = 6;
  // Mouse wheel provides a deliberate inspection zoom without changing movement speed.
  renderer.domElement.addEventListener('wheel', (event) => {
    event.preventDefault();
    if(monitoredCameraId)sim.adjustCameraFov(monitoredCameraId,Math.sign(event.deltaY)*4);
    else zoomDistance = THREE.MathUtils.clamp(zoomDistance + Math.sign(event.deltaY) * 0.8, 1.15, 14);
  }, { passive: false });
  let lastMouseLook = -1e9; // when the player last looked around with the mouse
  const MOUSE_SENS = 0.0028;
  const raycaster = new THREE.Raycaster();

  // ── Main loop ─────────────────────────────────────────────
  let last = performance.now();
  let lastSave = last;
  let lastRadioRefresh = last;
  let acc = 0;
  let lastPlace = '';
  let lastPrompt = '';
  const target = new THREE.Vector3();
  const wanted = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  function frame(now: number) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const p = sim.state.player;
    if (input.pressed('menu')) {
      if (menuOpen) closeWorldMenu();
      else openWorldMenu();
    }
    if (!gameStarted || menuOpen) {
      cameraFeedLabel.classList.add('hidden');
      cameraHistoryPanel.classList.add('hidden');
      input.endFrame();
      renderer.render(scene, camera);
      requestAnimationFrame(frame);
      return;
    }
    const driving = p.inVehicle ? sim.vehicle(p.inVehicle) : undefined;
    if(input.pressed('cameraHistory')&&monitoredCameraId)showCameraHistory=!showCameraHistory;
    if(input.pressed('cameraView')){
      if(monitoredCameraId){monitoredCameraId=null;monitoredRecorderId=null;showCameraHistory=false;}
      else {
        const nearest=sim.state.world.objects.filter(o=>o.deployedCamera?.powered&&o.deployedCamera.state==='online')
          .map(o=>({object:o,distance:Math.hypot(p.x-o.x,p.z-o.z)})).filter(v=>v.distance<=2.4).sort((a,b)=>a.distance-b.distance)[0]?.object;
        if(nearest){monitoredCameraId=nearest.id;monitoredRecorderId=null;}
        else {
          const recorder=sim.state.world.objects.filter(o=>o.deployedRecorder?.powered&&o.deployedRecorder.state==='online')
            .map(o=>({object:o,distance:Math.hypot(p.x-o.x,p.z-o.z)})).filter(v=>v.distance<=2.4).sort((a,b)=>a.distance-b.distance)[0]?.object;
          const cameras=recorder?sim.recorderCameras(recorder.id):[];
          if(recorder&&cameras.length){monitoredRecorderId=recorder.id;monitoredCameraId=cameras[0].id;showCameraHistory=false;}
          else cameraFeedLabel.textContent='NO ONLINE CAMERA OR RECORDER WITHIN REACH';
        }
      }
    }
    if(input.pressed('cameraNext')&&monitoredRecorderId&&monitoredCameraId){
      const cameras=sim.recorderCameras(monitoredRecorderId),index=cameras.findIndex(o=>o.id===monitoredCameraId);
      if(cameras.length)monitoredCameraId=cameras[(index+1+cameras.length)%cameras.length].id;
    }
    elTouchControls.querySelectorAll<HTMLElement>('[data-touch-group]').forEach((button) => {
      const group = button.dataset.touchGroup;
      const hidden = group === 'driving' ? !driving
        : group === 'walking' ? !!driving
          : group === 'build' ? !constructionMode : false;
      button.classList.toggle('hidden', hidden || ((button.dataset.touchControl==='cameraHistory'||button.dataset.touchControl==='cameraNext')&&!monitoredCameraId) || (button.dataset.touchControl==='cameraNext'&&!monitoredRecorderId));
    });
    if (now - lastRadioRefresh >= 250) { refreshRadioReadout(); lastRadioRefresh = now; }

    // Look around.
    const m = input.takeMouse();
    if (m.dx !== 0 || m.dy !== 0) lastMouseLook = now;
    if(monitoredCameraId){
      const yawDelta=-m.dx*MOUSE_SENS+(input.held('turnLeft')?2.2*dt:0)-(input.held('turnRight')?2.2*dt:0);
      sim.adjustCameraAim(monitoredCameraId,yawDelta,-m.dy*MOUSE_SENS);
    }else{
      camYaw -= m.dx * MOUSE_SENS;
      camPitch = Math.max(-0.15, Math.min(1.2, camPitch + m.dy * MOUSE_SENS));
      if (input.held('turnLeft')) camYaw += 2.2 * dt;
      if (input.held('turnRight')) camYaw -= 2.2 * dt;
    }

    // Controls: walking moves relative to the camera; driving uses the pedals and wheel.
    const ax = (input.held('right') ? 1 : 0) - (input.held('left') ? 1 : 0);
    const az = (input.held('forward') ? 1 : 0) - (input.held('back') ? 1 : 0);
    if(monitoredCameraId){
      sim.send({type:'move',dirX:0,dirZ:0,run:false});
      sim.send({type:'drive',throttle:0,steer:0,handbrake:false});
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
    if (input.pressed('interact')) sim.send({ type: 'interact' });
    if (input.pressed('inspect')) {
      if (constructionMode && !driving) {
        inspectConstruction();
      } else {
        sim.send({ type: 'inspect' });
      }
    }
    if (input.pressed('survey')) sim.send({ type: 'survey' });
    if (input.pressed('tow')) sim.send({ type: 'tow' });
    if (input.pressed('circuitSource')) sim.send({ type: 'circuitSource' });
    if (input.pressed('circuitTarget')) sim.send({ type: 'circuitTarget' });
    if (input.pressed('circuitConnect')) sim.send({ type: 'circuitConnect' });
    if (input.pressed('radioTuneDown')) sim.send({ type: 'radioTune', direction: -1 });
    if (input.pressed('radioTuneUp')) sim.send({ type: 'radioTune', direction: 1 });
    if (input.pressed('radioVolumeDown')) sim.send({ type: 'radioVolume', direction: -1 });
    if (input.pressed('radioVolumeUp')) sim.send({ type: 'radioVolume', direction: 1 });
    if (input.pressed('buildMode') && !driving) {
      constructionMode = !constructionMode;
      if (!constructionMode) constructionGhost.visible = false;
    }
    if (constructionMode && !driving) {
      if (input.pressed('buildPiece1')) constructionSelection = 0;
      if (input.pressed('buildPiece2')) constructionSelection = 1;
      if (input.pressed('buildPiece3')) constructionSelection = 2;
      if (input.pressed('buildPiece4')) constructionSelection = 3;
      if (input.pressed('buildPieceNext')) constructionSelection = (constructionSelection + 1) % 4;
      if (input.pressed('buildRotateLeft')) constructionRotation -= Math.PI / 4;
      if (input.pressed('buildRotateRight')) constructionRotation += Math.PI / 4;
      if (input.pressed('buildPlace')) placeSelectedConstruction();
      if (input.pressed('buildDismantle')) dismantleNearestConstruction();
      if (input.pressed('buildRepair')) repairNearestConstruction();
      if (input.pressed('buildPartNext')) moveConstructionPart(1);
      if (input.pressed('buildPartPrevious')) moveConstructionPart(-1);
      if (input.pressed('buildRepairPart')) repairSelectedConstructionPart();
      if (input.pressed('buildRemovePart')) removeSelectedConstructionPart();
      if (input.pressed('buildReplacePart')) replaceSelectedConstructionPart();
    }
    input.endFrame();

    // Run the sim in fixed steps so it behaves the same on any machine.
    acc += dt;
    while (acc >= RULES.dt && !menuOpen) {
      sim.step();
      for (const collapsedId of sim.consumeConstructionCollapseEvents()) {
        refreshConstructionVisual(collapsedId);
        if (inspectedConstructionId === collapsedId) {
          elConstructionFeedback.textContent = 'STRUCTURE COLLAPSED · dismantle the rubble to recover remaining materials.';
          updateConstructionHighlight();
        }
      }
      if (sim.consumeAssemblyWorkbenchRequest()) {
        if (!menuOpen) openWorldMenu();
        if (elWorkbench.classList.contains('hidden')) q('.menu-workbench').click();
      }
      acc -= RULES.dt;
    }
    if (menuOpen) acc = 0;
    if (sim.state.generator.running !== generatorRunningVisual) {
      generatorLampMaterial.color.set(sim.state.generator.running ? 0x39a9b5 : 0x96533f);
      generatorLampMaterial.emissive.set(sim.state.generator.running ? 0x39a9b5 : 0x301b1a);
      generatorRunningVisual = sim.state.generator.running;
    }
    const nextCircuitSignature = circuitVisualSignature(sim.state.circuit);
    if (nextCircuitSignature !== circuitSignature) {
      scene.remove(circuitView);
      disposeCircuitView(circuitView);
      circuitView = buildCircuitView(sim.state.circuit);
      scene.add(circuitView);
      circuitSignature = nextCircuitSignature;
    }

    // Save the complete simulation snapshot periodically. A page-hide save
    // below catches the final few seconds when the player closes the tab.
    if (now - lastSave >= 10_000) {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(createSave(sim.state)));
        lastSave = now;
      } catch {
        // A full or unavailable storage area must never stop the game loop.
      }
    }

    const surveys = sim.state.surveys;
    const latestSurvey = surveys[surveys.length - 1];
    if (latestSurvey && latestSurvey.id !== lastSurveyId) {
      lastSurveyId = latestSurvey.id;
      const counts = latestSurvey.findings.reduce<Record<string, number>>((acc, finding) => {
        acc[finding.kind] = (acc[finding.kind] ?? 0) + 1;
        return acc;
      }, {});
      const summary = Object.entries(counts).map(([kind, count]) => `${count} ${kind}`).join(' · ');
      const details = latestSurvey.findings.slice(0, 3).map((finding) => {
        const materials = finding.materials.length ? ` · ${finding.materials.slice(0, 2).join(', ')}` : '';
        return `${finding.label} · ${Math.round(finding.confidence * 100)}%${materials}`;
      }).join('\n');
      elSurvey.textContent = `SURVEY COMPLETE · ${latestSurvey.findings.length} RETURNS\n${summary || 'No detectable signatures in range'}${details ? `\n${details}` : ''}`;
      elSurvey.classList.remove('hidden');
    }
    // Salvageable props disappear only after every component has been recovered.
    for (const item of view.worldObjects) {
      item.object.visible = !item.instance.dismantled;
      const coverage = item.object.children.find((child) => child.userData.cameraCoverage);
      if (coverage && item.instance.deployedCamera) {
        const device=item.instance.deployedCamera;
        if(coverage.userData.coverageFov!==device.fieldOfViewDegrees){
          const half=device.fieldOfViewDegrees*Math.PI/360,shape=new THREE.Shape();
          shape.moveTo(0,0);shape.absarc(0,0,device.rangeMetres,Math.PI/2-half,Math.PI/2+half,false);shape.lineTo(0,0);
          const mesh=coverage as THREE.Mesh;mesh.geometry.dispose();mesh.geometry=new THREE.ShapeGeometry(shape,32);
          coverage.userData.coverageFov=device.fieldOfViewDegrees;
        }
        coverage.visible = device.powered && Math.hypot(p.x - item.instance.x, p.z - item.instance.z) <= device.rangeMetres + 4;
      }
    }

    // Collected piles disappear from the world but remain in the save state.
    for (const item of view.salvage) item.object.visible = !item.pile.depleted;

    // Vehicles.
    for (const vv of view.vehicles) {
      const v = vv.vehicle;
      if (vv.rev !== v.rev) {
        // A part or module was swapped: redraw this rig from its new parts.
        view.root.remove(vv.object);
        Object.assign(vv, buildRig(v));
        view.root.add(vv.object);
      }
      vv.object.position.set(v.x, 0, v.z);
      vv.object.rotation.y = v.rot;
      const lock = -(v.steer ?? 0) * rigStats(v).maxSteer;
      for (const w of vv.frontWheels) w.rotation.y = lock;
    }
    rope.update(sim);

    // Player figure, with a little walking bob. Hidden while driving.
    const inCab = !!p.inVehicle;
    playerObj.visible = !inCab;
    playerObj.position.set(p.x, Math.abs(Math.sin(now / 140)) * Math.min(1, p.speed / 4) * 0.06, p.z);
    playerObj.rotation.y = p.rot;

    // Camera. Driving: further back, and swings in behind the vehicle
    // unless you've just looked around with the mouse.
    const camMax = inCab ? 9.5 : zoomDistance;
    if (driving && now - lastMouseLook > 1200) {
      const behind = (driving.speed ?? 0) < -0.5 ? driving.rot + Math.PI : driving.rot;
      const diff = Math.atan2(Math.sin(behind - camYaw), Math.cos(behind - camYaw));
      camYaw += diff * Math.min(1, 2.2 * dt);
      camPitch += (0.3 - camPitch) * Math.min(1, 1.5 * dt);
    }
    target.set(p.x, inCab ? 2.0 : 1.55, p.z);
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
    camera.position.y = Math.max(0.3, camera.position.y);
    camera.lookAt(target);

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

    // HUD.
    elDay.textContent = `Day ${clock.day}`;
    elTime.textContent = clock.text;
    elMood.textContent = light.name;
    const bag = p.inventory;
    elInventory.textContent = `Scrap ${bag.scrap} · Timber ${bag.timber} · Components ${bag.components} · Fuel ${bag.fuel} · Ethernet leads ${bag.cables}`;
    const partNames = bag.parts.slice(0, 2).map((part) => PARTS[part.def].name).join(', ');
    const moduleNames = bag.modules.slice(0, 2).map((item) => MODULES[item.ref.def].name).join(', ');
    const recovered = [
      bag.parts.length ? `Parts: ${partNames}${bag.parts.length > 2 ? ` +${bag.parts.length - 2}` : ''}` : '',
      bag.modules.length ? `Modules: ${moduleNames}${bag.modules.length > 2 ? ` +${bag.modules.length - 2}` : ''}` : '',
      bag.recoveredComponents.length ? `Recovered components: ${bag.recoveredComponents.length}` : '',
    ].filter(Boolean);
    elParts.textContent = recovered.length ? ` · ${recovered.join(' · ')}` : '';
    const placeName = sim.placeAtPlayer()?.name ?? 'Outskirts of Graft';
    if (placeName !== lastPlace) {
      elPlace.textContent = placeName;
      lastPlace = placeName;
    }
    if (input.locked) gameStarted = true;
    elClick.classList.toggle('hidden', gameStarted);
    elMenuButton.classList.toggle('hidden', !gameStarted || menuOpen);
    elTouchControls.classList.toggle('hidden', !gameStarted || !matchMedia('(pointer: coarse)').matches || menuOpen);
    elWalkHelp.classList.toggle('hidden', inCab);
    elDriveHelp.classList.toggle('hidden', !inCab);

    const conversation=sim.getConversation();
    const dialogueSignature=conversation?conversation.npcId+':'+conversation.lineIndex+':'+conversation.text:'';
    npcDialoguePanel.classList.toggle('hidden',!conversation);
    const jobOffer=conversation?sim.getJobOfferForNpc(conversation.npcId):undefined;
    const recruitment=conversation?sim.getRecruitmentInfo(conversation.npcId):undefined;
    npcDialogueRecruit.classList.toggle('hidden',!recruitment?.eligible);
    if(recruitment?.eligible)npcDialogueRecruit.textContent='Recruit · '+recruitment.recruitedCount+'/'+recruitment.capacity;
    npcDialogueJob.classList.toggle('hidden',!jobOffer);
    if(jobOffer)npcDialogueJob.textContent='Accept job · '+jobOffer.title;
    if(conversation&&dialogueSignature!==lastDialogueSignature){
      npcDialogueName.textContent=conversation.name;
      npcDialogueRole.textContent=conversation.role;
      npcDialogueText.textContent=conversation.text;
      npcDialogueContinue.textContent=conversation.lineIndex+1>=conversation.total?'Finish':'Continue';
      lastDialogueSignature=dialogueSignature;
    }else if(!conversation)lastDialogueSignature='';
    const job=sim.getJobTracker();
    const jobSignature=job?job.status+':'+job.title+':'+job.objective:'';
    jobTrackerPanel.classList.toggle('hidden',!job);
    if(job&&jobSignature!==lastJobSignature){
      jobTrackerTitle.textContent=(job.status==='completed'?'COMPLETE · ':'ACTIVE JOB · ')+job.title;
      jobTrackerObjective.textContent=job.objective;
      jobTrackerReward.textContent=job.reward;
      lastJobSignature=jobSignature;
    }else if(!job)lastJobSignature='';
    const hints = sim.hints();
    const stationCandidateHints = hints.filter((hint) => ['interact', 'inspect', 'circuitSource', 'circuitTarget', 'circuitConnect'].includes(hint.control));
    const hasStationContext = stationCandidateHints.some((hint) => hint.control.startsWith('circuit') ||
      /generator|workbench|assembly bench|electronics bench/i.test(hint.text));
    const stationHints = hasStationContext ? stationCandidateHints : [];
    const stationContext = hasStationContext && !conversation && !driving;
    const stationTitle = stationHints.some((hint) => /generator/i.test(hint.text)) ? 'GENERATOR'
      : stationHints.some((hint) => hint.control.startsWith('circuit') || /electronics bench|circuit/i.test(hint.text)) ? 'ELECTRONICS BENCH'
      : stationHints.some((hint) => /workbench/i.test(hint.text)) ? 'VEHICLE WORKBENCH'
      : 'DEVICE ASSEMBLY';
    const stationSignature = stationContext ? stationTitle + '|' + stationHints.map((hint) => hint.control + ':' + hint.text).join('|') : '';
    stationPanel.classList.toggle('hidden', !stationContext);
    if (stationContext && stationSignature !== lastStationPanel) {
      stationPanelTitle.textContent = stationTitle;
      stationPanelStatus.textContent = stationHints.find((hint) => hint.control === 'interact')?.text ?? 'Select an operation.';
      stationPanelActions.replaceChildren();
      const actionFor = (control: string) => {
        if (control === 'interact') return { type: 'interact' } as const;
        if (control === 'inspect') return { type: 'inspect' } as const;
        if (control === 'circuitSource') return { type: 'circuitSource' } as const;
        if (control === 'circuitTarget') return { type: 'circuitTarget' } as const;
        if (control === 'circuitConnect') return { type: 'circuitConnect' } as const;
        return undefined;
      };
      for (const hint of stationHints) {
        const action = actionFor(hint.control);
        if (!action) continue;
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = hint.control === 'interact' ? 'Use station' : hint.control === 'inspect' ? 'Test / inspect' :
          hint.control === 'circuitSource' ? 'Select source' : hint.control === 'circuitTarget' ? 'Select target' : 'Connect / disconnect';
        button.addEventListener('click', () => sim.send(action));
        stationPanelActions.appendChild(button);
      }
      lastStationPanel = stationSignature;
    } else if (!stationContext) {
      lastStationPanel = '';
    }
    const promptHtml = conversation ? '' : hints.map((h) => `<div><kbd>${input.label(h.control)}</kbd> ${h.text}</div>`).join('');
    if (promptHtml !== lastPrompt) {
      elPrompt.innerHTML = promptHtml;
      elPrompt.classList.toggle('hidden', hints.length === 0);
      lastPrompt = promptHtml;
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
    view.npcs.forEach(({ npc, object }, i) => {
      object.position.set(npc.x, 0, npc.z);
      object.rotation.y = npc.rot;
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

    updateConstructionGhost();
    let activeCamera: THREE.Camera = camera;
    if(monitoredCameraId){
      const source=sim.state.world.objects.find(o=>o.id===monitoredCameraId),device=source?.deployedCamera;
      const recorderValid=!monitoredRecorderId||sim.recorderCameras(monitoredRecorderId).some(o=>o.id===monitoredCameraId);
      if(!source||!device||!device.powered||device.state!=='online'||!recorderValid){monitoredCameraId=null;monitoredRecorderId=null;showCameraHistory=false;}
      else{
        feedCamera.position.set(source.x,source.y,source.z);
        const pitch=device.pitch??-0.08,horizontal=12*Math.cos(pitch);feedCamera.fov=device.fieldOfViewDegrees;feedCamera.updateProjectionMatrix();feedCamera.lookAt(source.x+Math.sin(device.yaw)*horizontal,source.y+Math.sin(pitch)*12,source.z+Math.cos(device.yaw)*horizontal);
        activeCamera=feedCamera;
        const detections=device.detectedTargets.length?device.detectedTargets.join(', '):'NO MOTION IN VIEW';
        const remote=monitoredRecorderId?sim.state.world.objects.find(o=>o.id===monitoredRecorderId):undefined;
        const meshCameras=remote?sim.recorderCameras(remote.id):[];
        const relayed=!!remote&&Math.hypot(source.x-remote.x,source.z-remote.z)>(remote.deployedRecorder?.networkRangeMetres??0);
        const eventHistory=remote?.deployedRecorder?.recordings?.filter(event=>event.cameraId===source.id)??device.recordings??[];
        const recordingCount=remote?.deployedRecorder?.recordings?.length??device.recordings?.length??0;
        const meshStatus=remote?' · MESH '+meshCameras.length+' NODES · '+(relayed?'RELAYED LINK':'DIRECT LINK'):'';
        cameraFeedLabel.textContent=(remote?'REMOTE CCTV · '+remote.name+' → ':'LIVE CCTV · ')+source.name+meshStatus+' · '+Math.round(device.fieldOfViewDegrees)+'° · REC '+recordingCount+' · '+detections+' · DRAG PAN/TILT · SCROLL ZOOM · Y HISTORY · '+(remote?'PAGEDOWN NEXT · ':'')+'O EXIT';
        const history=eventHistory.slice(-6).reverse();
        cameraHistoryPanel.textContent='RECENT MOTION EVENTS\\n'+(history.length?history.map(event=>{const day=Math.floor(event.timeHours/24)+1,hour=Math.floor(event.timeHours%24),minute=Math.floor((event.timeHours%1)*60);return 'D'+day+' '+String(hour).padStart(2,'0')+':'+String(minute).padStart(2,'0')+'  '+event.targets.join(', ');}).join('\\n'):'No events recorded');
      }
    }
    cameraFeedLabel.classList.toggle('hidden',!monitoredCameraId);
    cameraHistoryPanel.classList.toggle('hidden',!monitoredCameraId||!showCameraHistory);
    renderer.render(scene, activeCamera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  const saveOnExit = () => {
    if (suppressExitSave) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(createSave(sim.state)));
    } catch {
      // Ignore storage failures during shutdown.
    }
  };
  window.addEventListener('pagehide', saveOnExit);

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
