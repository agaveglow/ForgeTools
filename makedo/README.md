# MakeDo — development prototype (0.4 engineering and functional devices)

MakeDo is a first-person survival-crafting and engineering sandbox built around vehicle repair, salvage, construction, electronics, improvised devices and eventually running a workshop business. The current prototype has a playable authored Graft yard/street and a separate Moorland Service Depot preset. It includes modular vehicle repair and driving, physical salvage, construction, electronics and generator simulation, recovered-component assembly, deployable radios and security devices, CCTV networking, surveying, regional reconstruction planning, interactive NPC conversations, save slots and data-only mods.

**Development status:** the engineering/device layer has advanced faster than the surrounding world, NPC services, economy, missions and survival progression. NPCs now have short contextual conversations on both maps, and Nell offers a persistent first recovery contract. The wider customer-service and garage economy remains unfinished. Both presets now place four dispersed survivor groups at separate camp landmarks. Generated survivors can be recruited nearby into a four-person travelling group and follow the player; player-founded camps now have persistent claims, a buildable two-person shelter and resident assignment; camp stockpiles now store and retrieve shared resources; resident mechanics can fabricate components and builders can expand storage over in-game time. Wider settlement tiers, more specialist roles and residents now follow daytime work and night-rest positions, with work orders pausing outside the 08:00–18:00 shift. Broader NPC schedules and autonomous scavenging remain unfinished. The next milestone is a whole-project catch-up pass, not a declared playtest-ready release. See the [whole-project review and catch-up plan](docs/whole-project-review-and-catch-up-plan.md) before treating any historical milestone checklist as current.

## Run it

You need Node.js (already installed). In this folder:

```cmd
npm ci
npm run dev
```

Then open http://localhost:5173 in your browser. Click the page to start; use MENU or Escape while playing to open world management. The automatic recovery save is separate from named save slots.

- **W A S D** walk, **Shift** run, **mouse** or **← →** look, **V** survey the local area, **Esc** opens world management (or frees the mouse when the menu is closed).
- **E** opens/closes nearby componentised objects, collects one unit from a salvage pile, talks to nearby NPCs, gets you in or out of the van, or uses a workshop station. Open an object, then press **F** to recover one component at a time. Inspection prompts reveal material, condition, faults and functional interfaces. The yard contains a portable radio, cordless drill, desktop computer and security camera. At the mechanical workbench, recovered vehicle parts and modules can be fitted or swapped. Driving: **W** accelerate, **S** brake then reverse, **A D** steer, **Space** handbrake.
- Towing: back the van up to the front of a stranded rig (within 4.5 m), get out, stand by the van's back or the rig's front and press **R** to hook up the rope. **R** again unhooks it. Towing caps you at 27 mph and doubles fuel use.
- `npm.cmd run check` checks the code for type errors; regression commands include `test:input`, `test:electronics`, `test:item-creator`, `test:world-objects`, `test:save-slots`, `test:regional-reconstruction`, `test:device-assembly`, `test:device-operation`, `test:assembly-bench`, `test:component-diagnostics`, `test:component-repair`, `test:survey` and `test:construction`; `npm.cmd run build` creates the production bundle.
- GitHub Actions runs both checks on pushes to the development branch and pull requests to `main`.
- Saves use browser local storage on this device and browser. Clearing site data removes automatic and named saves; saves do not yet sync between devices. Save format v11 stores salvage, recovered components, survey history, electronics, generator state, device assemblies, deployed-device state and physical network cable links; legacy v3–v10 saves migrate automatically.

## First customer recovery job

Talk to Nell in Graft and accept the Tomasz recovery contract. Repair and drive your van to the stranded lorry cab, attach the tow rope, and bring the cab through the gate into your yard. The job completes only when the correct cab is physically inside your plot while attached to your van; the reward is 4 scrap and 2 components. Job status and completion time persist in save format v11. This is the first job-system slice, not yet a full customer/garage economy.

## Current project review

- [Whole-project review and catch-up plan](docs/whole-project-review-and-catch-up-plan.md) — authoritative assessment of implemented systems, limitations and priorities before the next major playtest.
- [0.4 major playtest checklist](docs/playtest-0.4.md) — a test route, not a declaration that the project is ready for release or playtesting.

## Developer testing shortcut

For quick driving tests without completing the repair loop, use the browser console (F12):
`__makedo.sim.debugRepair('van')`

## Where things are

- `src/sim/`: the game rules (no drawing). `world/garageStreet.ts` is the hand-built map, `world/rigs.ts` the starting van and wrecks, `rig.ts` works out how a rig drives from its parts, `data/modules.ts` lists frames, engines, bodies, wheels, parts and mods.
- `src/client/`: the 3D view, controls and HUD. `rigView.ts` draws a rig from its parts; `palette.ts` holds the Clear Line colours and time of day.

For testing in the browser console: `__makedo.sim.state` shows the game state, `__makedo.look(yaw, pitch)` turns the camera.



Named worlds can also be exported as portable JSON save files and imported into another browser/device. Import validates the save format before creating a separate named slot; it does not overwrite the current recovery save. Browser storage remains local until a file is exported manually.

### Mobile browser playtest

The client now includes a touch-first control layer on coarse-pointer devices: a virtual movement joystick, drag-to-look camera input, and buttons for interaction, inspection, survey, running, towing, handbrake, radio tuning/volume, CCTV history/camera cycling and construction (piece cycling, rotation, placement, repair, part selection and dismantling). The same simulation action map is used by keyboard and touch. The existing MENU button opens the pause/world-management panel; the simulation stops while that panel is open. This is an early mobile control pass and still needs testing on a physical phone, especially vehicle steering, touch layout and smaller screens. It is not yet an installable PWA and saves remain local to the browser/device.

### Electronics bench

Collect loose electronic components and fuel cans, then use the electronics bench and generator in the yard:

- **E** fits the next component: 12 V battery, toggle switch, 50 mA fuse, 470 Ω resistor and indicator LED. Each costs one recovered component from the salvage stock.
- **Q** selects the source component; **G** selects the target component.
- **H** connects the first free terminals on the selected pair. Press **H** again on the same pair to remove that wire.
- **E** toggles the selected switch, changes the selected resistor between 47 Ω, 470 Ω and 1 kΩ, or replaces a blown fuse (one spare component required).
- **F** tests continuity, switch state, LED polarity, battery charge, current limiting and fuse protection.

A complete working circuit is a closed loop from battery positive, through the switch, fuse, resistor and LED, back to battery negative. The circuit and its wiring persist in the current world save.

### Generator and battery charging

- Collect the two fuel cans beside the salvaged generator.
- Press **E** at the generator to start or stop it. Each can provides two in-game hours of runtime.
- While running, the generator charges the electronics-board battery. A circuit left powered slowly drains its battery; the generator can replenish it.
- The generator stops automatically when its fuel is exhausted or the board battery is full.

See [the electronics and generator playtest checklist](docs/electronics-playtest-checklist.md) for the full build, wiring, fault and charging sequence.

### Recovered-component workbench

Use the dedicated physical device assembly workbench in the yard (press **E** nearby), or open it from the menu, to create multiple named device assembly drafts. Move recovered parts from inventory into a build, connect compatible interfaces, run component diagnostics, return parts to inventory, and validate structural readiness. Assembly drafts are included in automatic and named saves. The starter radio components support a complete connected structural assembly. The workbench includes a live receiver test with FM tuning and volume controls, using seeded transmitters, distance-based signal strength and building attenuation. A validated assembly can be deployed as a physical battery-powered radio; its operating state, tuning and remaining charge persist. Audible playback remains outstanding.

See [the 0.4 functional devices milestone](docs/milestone-0.4-functional-devices.md) for the implementation sequence and acceptance criteria.

### Player construction (first playable slice)

Press **B** on foot to enter build mode. Select a piece with **1–4** or cycle with the touch PIECE control, rotate with **Z/C** (touch ROTATE), place with **P** (touch PLACE), and dismantle with **X** (touch REMOVE). Placement snaps to a half-metre grid with a teal/red wireframe preview and checks world bounds, rotated footprints, nearby structures, vehicles and player clearance. Built pieces persist with component condition, structural joints, support paths and a deterministic unsupported-collapse timer. In build mode, press **F** to inspect, **N/M** to select subcomponents, **L** to repair the selected part, **K** to remove it, **J** to replace it, and **U** to repair the whole piece. Walls, floors, posts and scrap panels render from separate visible members; installed structural members affect collision and support. This remains a simplified connectivity model, not a physical stress solver: member bending, load distribution and independent falling rigid bodies are not simulated.

- **1** Timber wall — 3 timber
- **2** Timber floor — 4 timber
- **3** Timber support post — 1 timber
- **4** Salvaged metal panel — 3 scrap

Collect timber and scrap from salvage piles before building. Dismantling returns 60% of the original cost (rounded down, with a minimum of one unit). Constructed pieces are saved as world blocks and have walking/vehicle collision where appropriate. This is the first construction slice: structural support rules, attachment points, freeform micro-parts, and visual snapping previews are still to come.

### Wreck salvage

Stand beside a wreck and press **F** to recover one component at a time. Available wheels, engines, gearboxes and body shells are recovered before small service parts. Wheel recovery retains the original corner position. Batteries, exhaust sections, brake pads and calipers keep their condition data. Stripped wrecks retain their missing-component state in the current v11 local save. At the workbench, fit or swap recovered modules and service parts onto your player-owned rig.

### World management and surveying

- Press **V** while on foot to scan a 24 m local radius. The HUD shows nearby terrain, structures, stations, objects, vehicles and salvage, including scan confidence and available component material families.
- The title screen provides **Continue**, **Load Game**, **New Game** and **Mods & content**. The shared in-game menu is also the single-player pause menu; it provides world management, save slots, the workbench, mod library and physical network management. Opening it pauses simulation updates.
- Use **MENU** to create a named save, load, duplicate, rename or delete a slot, or start a new seeded world. Loading another world now asks for confirmation before replacing the active automatic recovery world; named save slots are retained when starting a new world.
- New seeds currently vary district dressing, object condition and component variants. New worlds can select a fixed starting site, let the generator choose a deterministic balanced site, or choose a weighted preference for **resources**, **shelter**, **roads**, **infrastructure** or **people**. Each preset has several candidate sites with suitability factors; the selected site and its factors are saved separately from the seed. The New World flow stores its complete map, seed and starting-location request before triggering the reload that creates the world. The New World screen also has a local seed library with validated JSON import/export, separate from full save files. The two map presets are still authored layouts. Seeds vary district dressing and object/component condition; full procedural towns, road networks and interiors are not implemented yet.
- See [the 0.3 playtest route and acceptance checks](docs/playtest-milestone-0.3.md).

### Recovered-component workbench

Open **MENU → Open workbench** after recovering components. Add recovered parts to a named assembly draft, connect matching interface identifiers, run component diagnostics and validate structural readiness. Parts move out of loose inventory while installed in the draft; **Return to inventory** removes a part and its connections. Draft assemblies are part of the world save and persist in named save slots. Diagnostics are advisory. The live radio receiver test is available from the workbench, and a validated build can be deployed as a physical radio in the world.
