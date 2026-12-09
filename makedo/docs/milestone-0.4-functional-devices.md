# MakeDo 0.4 — Functional Devices & Physical Deployment

> **Current status: catch-up milestone in progress.** Functional devices and network infrastructure have expanded, but the project is not yet declared ready for its next major playtest. The authoritative gap analysis and priorities are in [the whole-project review](whole-project-review-and-catch-up-plan.md). The playtest checklist is a test plan, not a completion certificate.


## Goal

Move recovered-component assemblies from saved workshop drafts into working, deployable world objects. Preserve the simulation/rendering boundary: device behaviour belongs in `src/sim/`; the client presents controls, feedback and world interaction.

## First vertical slice: portable radio

The radio is the first complete device because its component graph already has explicit power, RF, audio and control interfaces.

### Simulation contract

`src/sim/deviceOperation.ts` introduces a deterministic radio operation function. It evaluates the actual assembly graph and receives the environment as input; it does not invent stations, battery charge or world state.

Inputs:
- Assembled component graph and explicit connections.
- Supply voltage supplied by the world power/battery system.
- Tuning frequency (87.5–108 MHz).
- Volume control (0–1).
- Current signal sample (station identity, frequency and signal strength), or no signal.

Outputs:
- Powered / incomplete / searching / weak-signal / receiving state.
- Station identity only when the tuned signal is usable.
- Signal quality, audio level and estimated power draw.
- Explicit faults and a player-readable explanation.

The function now drives a live receiver test in the recovered-component workbench. The client supplies the player's current position and a seeded signal sample from `src/sim/radioEnvironment.ts`; tuning and volume update the receiver result. The workbench still uses a clearly labelled 12 V test supply. A complete radio can now be deployed into the world by consuming a recovered car/truck battery; the deployed object retains its component identities and wiring, can be switched on/off with Interact, tuned in 0.1 MHz steps and adjusted in 5% volume steps (keyboard and touch), receives seeded local stations and drains its battery on a fixed simulation-time cadence. Audio remains represented as a signal/output level rather than audible playback.

### Required component paths

| Function | Assembly connection |
|---|---|
| Power | Receiver `power.dc` ↔ battery contacts `power.input` |
| RF reception | Receiver `signal.receive` ↔ aerial `rf.receive` |
| Audio | Receiver `audio.output` ↔ speaker `audio.input` |
| Tuning | Receiver `input.analog` ↔ controls `input.analog` |

A missing or faulty path must prevent the corresponding behaviour. A connected but damaged component must not be treated as healthy. A powered but incomplete radio may report standby power, but must not claim reception or audio output.

## Implementation sequence

1. **Simulation foundation** — radio operation contract, deterministic reception/tuning model, fault gating and regression tests. (Started.)
2. **World power integration** — battery charge and consumption over simulation time. (Deployed-radio battery consumption and charging from the existing yard generator implemented; the radio must be switched off and within 3 m of the generator.)
3. **Signal environment** — seeded radio stations/transmitters with range, obstruction and signal strength; no global always-on reception. (Implemented as a deterministic world query and connected to the workbench receiver test.)
4. **Player interaction** — recoverable radio can be reassembled, deployed and switched on/off in the world. (Deployment, power toggle and in-world tuning/volume controls implemented for keyboard and touch.)
5. **Feedback** — readable state, station, signal quality, power draw and faults; audio presentation can follow later without coupling audio playback to simulation rules.
6. **Deployment lifecycle** — place, pick up, move, save/load and repair deployed devices without duplicating component ownership.
7. **Second device** — apply the same contract to a security camera (sensor → processor → network/power) after radio deployment is stable.

## Acceptance criteria

- A complete healthy radio receives a station only when the tuning frequency is within the defined capture range. (Workbench receiver test implemented.)
- An off-frequency radio does not report a station or produce audio output.
- Signal strength affects reception quality and audio level. (Seeded distance and obstruction model implemented; audio is represented as a level, not played.)
- Volume affects audio output and power draw.
- Missing power prevents operation.
- Missing, damaged or faulty aerial, receiver, controls or speaker prevents full reception/audio behaviour.
- A powered but incomplete device reports its faults and never claims to be receiving.
- Device state is deterministic for identical assembly and environment inputs.
- Battery consumption and generator charging are driven by simulation time, not UI frame rate.
- Deploying and saving a device preserves component identity and ownership. (Inspect picks up the device and returns the exact components and remaining battery charge; moving/repositioning remains outstanding.)
- Existing vehicle, salvage, electronics, survey, save-slot and workbench regression tests remain green.

## Design constraints

- Do not put game rules in `src/client/`.
- Do not use `Math.random()` for world-shaping or seeded signal placement.
- Do not make a workbench validation result imply operational success.
- Do not create free devices from the deployment action; installed components must leave loose inventory.
- Do not silently repair electrical or unknown faults.
- Keep device definitions data-driven so future gadgets and machinery can share the same systems.
- Physical placement and deployment should eventually use the existing world-object ownership/save model rather than a parallel inventory.

## Next major playtest

The next major playtest should happen after the radio can be assembled, powered, deployed, tuned, heard/observed, picked up and saved in the world. The 0.3 candidate remains a separate baseline and should still be playtested before merging its PR.


## Second vertical slice: security camera

A recovered camera assembly can be deployed as a persistent world device. Deployment requires all six component slots, healthy parts, the housing/mount, optical, image-data, Ethernet and PoE connection paths, and a recovered battery. The battery acts as the local PoE source and is consumed from inventory.

The camera faces the direction the player is looking at placement, and its translucent coverage sector appears nearby while powered. In the live feed, mouse/touch drag or the left/right keys pan the camera; vertical drag tilts it, and the mouse wheel zoom changes its field of view. Detection and the visible coverage sector update with the zoom. The saved coverage sector follows the adjusted angle. Its coverage model uses an 18 m range and 90° field of view by default. On the fixed device tick it checks player and NPC positions, respects solid wall/building occlusion, reports detected labels, records newly detected targets with in-game timestamps (up to 32 events), and consumes battery charge. Open the recent event history from the live feed with Y / HISTORY. These are detection records, not video files. A switched-off camera can be recharged beside the yard generator, using the same fixed-rate charging rule as the portable radio. The live feed can be opened beside an online camera with O on keyboard or CCTV on touch controls; movement is paused while monitoring. Interact switches it on/off; Inspect retrieves the exact component identities and remaining battery charge. Facing, power, coverage settings and detection results survive save/load.

| Function | Assembly connection |
|---|---|
| Mount | Housing `mounting.surface` ↔ mount `mounting.bracket` |
| Optics | Lens `optical.input` ↔ sensor `optical.input` |
| Image data | Sensor `data.image` ↔ processor `data.image` |
| Network data | Processor `data.network` ↔ Ethernet interface `data.ethernet` |
| PoE power | Processor `power.dc` ↔ Ethernet interface `power.poe` |

The network recorder provides an experimental wireless yard mesh. Cameras within the recorder's configured range join directly; an online camera can relay the mesh to other online cameras within 24 metres. This allows multi-hop coverage without requiring every camera to sit inside the recorder's direct radius. A relay going offline disconnects cameras that depend on it. Physical patch leads now connect recorder, switch and camera ports, while the experimental wireless bridge provides an alternate path. Routers, detailed port faults, cable wear/repair tools and multi-site access remain outstanding. Event history is metadata, not replayable video footage.


## 0.4 playtest checklist

1. Recover the radio and camera components from world objects; check that missing or faulty parts prevent deployment.
2. Assemble and deploy the radio, tune it, change volume, switch it off, charge it beside the generator, pick it up and confirm charge is retained.
3. Assemble all six camera components and connect the housing/mount, optics, image data, Ethernet and PoE paths. Deploy with a recovered battery.
4. Check the visible 18 m coverage sector, move a target through the 90° field of view, and confirm a solid wall blocks detection.
5. Open the live feed beside the camera with O / CCTV. Pan, tilt and zoom; check the detection labels and coverage sector follow the saved camera settings.
6. Switch the camera off, recharge it beside the generator, pick it up and verify that all six component identities and battery charge return to inventory.
7. Save and reload with deployed devices present. Also load a camera save made before pan/tilt support to confirm the default tilt migration.
8. Recover the six network-recorder components, connect storage, Ethernet/PoE, display and controls, then deploy it with a battery.
9. Stand beside the recorder and open its remote CCTV console. Check the yard camera appears in the feed list; use Page Down / NEXT CAM when multiple cameras are connected.
10. Switch the recorder off, charge it beside the generator, recover it and confirm the six components and remaining battery charge are returned.
11. Repeat camera feed access and touch controls on a mobile-sized viewport.
12. Recover Ethernet patch leads, connect recorder → switch → camera using free ports in MENU → Physical network, and verify the visible cable runs and remote CCTV path. Unplug one lead and confirm the downstream camera disconnects.

Known limits for this playtest: the recorder uses a hybrid topology of explicit Ethernet patch leads and wireless camera/switch relays. Each camera relay hop has a 24 m range; the switch bridge has an 18 m range. Event history is metadata rather than video footage. Radio output is still represented by reception/output levels rather than audible station playback.


### Camera event history

The camera stores up to 32 motion/detection events. Each entry contains the in-game time and newly detected target labels. The latest six entries can be reviewed while monitoring the camera (Y on keyboard, HISTORY on touch). This is a lightweight event log, not captured or replayable video.


### Network video recorder

The starter yard now contains a salvageable network video recorder. Its six recovered components must be assembled and connected:

| Function | Assembly connection |
|---|---|
| Storage | Processor `data.storage` ↔ drive `data.storage` |
| Ethernet | Processor `data.network` ↔ network interface `data.ethernet` |
| Interface power | Processor `power.dc` ↔ network interface `power.poe` |
| Display | Processor `video.output` ↔ display `video.input` |
| Controls | Processor `input.control` ↔ controls `input.control` |

Deploy it with a recovered battery. The recorder consumes power while online, mirrors camera event metadata into its own 128-event storage history, and can be switched off, recharged beside the generator and recovered. This is timestamped event metadata, not captured video. Approach it and use O / CCTV to open remote monitoring of online cameras within 30 metres. Page Down / NEXT CAM cycles cameras. Camera event history remains stored on each camera and is mirrored to the recorder while online; remote feed history is read from the recorder's copy.


### Experimental camera mesh relaying

Online, powered security cameras now act as improvised wireless repeaters for the yard recorder. The recorder's configured network range is the first-hop radius; each joined camera can extend the mesh by a further 24 metres. Reachability is resolved by the reusable deterministic graph resolver in `src/sim/networkTopology.ts`. It supports mixed relay nodes (camera repeaters and powered network-switch bridges), stable ordering, duplicate paths and offline-node failure. Chained cameras can carry the link beyond direct recorder range, while a failed or switched-off relay disconnects downstream cameras unless another path exists. The recorder mirrors event metadata from every reachable camera. The starter yard now includes a physical eight-port switch with an experimental 18 m wireless bridge. It can be switched off/on, opened for component recovery, and used as a live relay. Each port can be patched to another device with a recovered 25 m lead. Cable links are saved and visibly rendered; cable condition below 20% disconnects the link. Automated cable wear, deliberate damage controls, port diagnostics and routers remain outstanding. Camera capture range remains separate from network relay range.

Playtest: place or simulate one camera within the recorder's range and a second camera just outside it but within 24 metres of the first. Confirm both appear in remote CCTV. Switch off the first camera and confirm the second drops out; restore it and confirm the mesh reconnects.


### Network topology foundation

The mesh traversal is now isolated from the recorder implementation. A source advertises its first-hop range; online relay nodes advertise their own forwarding range; endpoint nodes can participate without forwarding. The starter yard's eight-port switch is now a live relay node in that graph. It is a physical world object with a visible port bank and antenna; Interact toggles its bridge power, and a powered switch extends the recorder mesh by 18 metres. The switch now acts as both a physical Ethernet hub and an experimental wireless bridge. Patch leads create explicit port-to-port links; link condition gates connectivity. Deliberate link damage, automated wear and per-port diagnostics are the next infrastructure layer.


Switch playtest: approach the starter-yard switch and confirm the eight-port hardware and bridge antenna are visible. Interact once to power it down, then again to open its housing. Inspect recovers one component at a time; the bridge stays offline while open or incomplete. Interact again to close and test the switch. With a camera outside recorder range but within 18 m of the switch, verify that the remote recorder sees it only while the switch bridge is online. Save and reload to confirm the switch power state persists.


### Physical Ethernet patch leads

Both map presets now contain recoverable Ethernet cable coils. Each pickup adds one 25 m patch lead to the player's inventory. The shared world-management menu includes a physical network panel: select two deployed network devices, choose a free port on each, and install a cable. The simulation validates device types, port ranges, occupied ports and cable length. Unplugging a lead returns it to inventory. Cable runs are rendered between their endpoint devices and persist in save version 11.

The recorder's network graph now combines wireless reachability with explicit cable adjacency. A powered switch can forward traffic between wired ports and its experimental wireless bridge; cameras can be wired directly to a switch or recorder. A cable with condition below 20% is treated as disconnected by the topology resolver. The current UI supports installation and removal; automated wear, deliberate cable damage and repair tools remain future work.

Playtest: collect Ethernet coils near the starter-yard switch, open MENU → Physical network, and connect the recorder to the switch and a remote camera to a second switch port. Check that the selected ports become occupied, the cable appears in the world, and remote CCTV can reach the camera even when the recorder and camera are outside direct wireless range. Unplug the camera lead and confirm the feed disappears; reconnect it and confirm the route returns. Save and reload to verify the cable topology and remaining lead count persist.

### Shared world menu and new-world flow

The title screen and in-game pause menu use the same world-management panel. It contains named save slots, import/export, the local JSON mod library and the network manager. The title screen retains Continue, Load game and New game entry points; Escape opens the same panel during play. The boot screen remains the initial loading state.

New world creation now uses an in-menu generator panel rather than sequential browser prompts. Choose Garage Street or Moorland Service Depot, enter a reproducible seed or randomise one, and confirm generation. Named save slots remain intact while the automatic recovery world is replaced. Existing touch controls and their action mappings are retained; no duplicate mobile control layer was added.
