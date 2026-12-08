# Make Do: what happens next

Updated 8 Dec 2026, during the freeform-building vertical slice. The freeform-building implementation brief is in `docs/freeform-building.md`. After the design session that settled the junkland start, DIY sandbox building, community mods, and mobile- and multiplayer-ready rules. Read `CLAUDE.md`, `ARCHITECTURE.md`, `NEXT.md` and `docs/priority-roadmap.md` first. `design-doc.md` is an early historical design reference; current rules in the brief and architecture override it. Concept drawings are in `docs/concepts/`.


## Master project priority flow

Use [`docs/priority-roadmap.md`](docs/priority-roadmap.md) as the top-level delivery order. It reviews the whole project, separates implemented foundations from unbuilt systems, defines phase gates and shows the dependency flow. The immediate sequence is: **P0 baseline build and phone QA → P1 device save/load → P2 playable freeform building → P3 connected resource/power/repair loop → P4 Mags barter and Tomasz job → P5 complete and validate 0.1 → P6 first local-world and settler slice → P7 prove real networked multiplayer → P8 expand settlements and the wider simulation.** Detailed system briefs remain subordinate to this order; do not build long-term systems ahead of their gates.

## Hosted test build

The existing GitHub Pages build is available for manual testing:
- **Example content pack:** https://agaveglow.github.io/ForgeTools/?packs=example
- The `example` pack is present under `public/packs/example/`. It is loaded by the URL query parameter; it is not enabled for every player in `public/packs/index.json`.
- The Pages workflow publishes from `main`, not this feature branch. Changes made on `feature/makedo-freeform-building` will not appear on the hosted link until they are approved and merged to `main`.
- Use the hosted build for checking the currently published game on desktop and real phones. For feature-branch changes, use the branch build locally or through a dedicated preview; do not merge or deploy just to test.

## Development foundations added

The first architecture/quality groundwork is now committed:
- `ARCHITECTURE.md` defines the simulation/client boundary, command validation, stable identity, persistence contract, content-pack rules, reusable system order, mobile/rendering constraints and quality gates.
- `.github/workflows/makedo-validation.yml` runs dependency installation, TypeScript checks, unit tests and a production build on MakeDo branch pushes and pull requests.
- `tests/building.test.mjs` contains 39 construction tests; `tests/fuel.test.mjs` adds 9 fuel-transfer and inventory-validation tests.
- `CLAUDE.md` has been aligned with the current game direction. It explicitly removes the old currency/scrip/value-based trade model and makes the no-money economy authoritative.
- Removed legacy fixed `value` fields from item, part and vehicle-module schemas and base/example content. Carryable items now expose only gameplay properties such as kind, name, weight and notes; no hidden barter conversion remains.

These are guardrails, not proof that the underlying systems are complete. The latest feature-branch run passed dependency installation, TypeScript checking, all 48 unit tests and the production build. Device persistence, responsive layouts and hands-on construction still need real-browser and phone QA. Invalid saved construction data is rejected without silently overwriting the previous snapshot; a fresh session starts with autosave blocked until the player explicitly saves.

## Persistence milestone — implemented, awaiting device QA

- Added `src/platform/saveStore.ts`: an IndexedDB adapter outside the simulation, with one atomic world/profile snapshot. An interrupted transaction leaves the previous valid snapshot intact.
- The client now restores the last world on startup, autosaves every 30 seconds, saves when the page is hidden or closed, and exposes **Save now** in the pause menu.
- The HUD reports load/save status. Storage errors are surfaced rather than silently claiming a save succeeded.
- The world/profile save format remains version 1; no existing save fields were changed.
- Added [`docs/persistence-testing.md`](docs/persistence-testing.md) with repeatable desktop, phone, content-pack and failure-path checks.
- **Verified in GitHub Actions:** dependency installation, TypeScript check and production build passed on commit `daaf535` after strengthening save validation and read-transaction handling.
- **Not yet verified:** browser IndexedDB behaviour, real phone background/close behaviour, reload restoration, quota/private-mode errors, and actual portrait/landscape usability across phone/tablet sizes and low-spec hardware. CI confirms the responsive code type-checks and builds, not that it has been physically tested.

## Where 0.1 is up to (from the README)

Built: the junkland hollow on a heightmap (Hob Tor, the beck and ford, drystone walls, mist, the old moor road); walking, bag and weight, job notebook and inspect mode; the modular dead box-van and wrecks; Mags and Tomasz; Salvage, Grab, Siphon, Weld and Bolt; driving and towing; hands-on repair of the van (battery, wheel, brakes, exhaust and fuel faults), vehicle refuelling from fuel cans with partial-can retention and timed siphoning from wrecks into reusable cans; the fine voxel look; loose-piece bounce, stacking and shoving; mobile controls with orientation-aware responsive layout, dynamic visual-viewport resize handling and safe-area spacing; pause/graphics settings; player IDs and sim actions; content packs; split profile/world save data; local IndexedDB save/load implementation with autosave, manual save and startup restore. Local persistence still needs real-browser and phone QA; follow `docs/persistence-testing.md`.

Not built yet: operational use of recognised workbench/jack/generator assemblies, generator power and battery charging, crafting the tow rope, Mags's barter screen, Tomasz's job and favour ledger. Freeform building now has a first playable interaction layer (connect, carry, extend, unbolt, dismantle and recognise basic functions), but still needs hands-on validation and deeper gameplay integration. Local save/load is implemented but not yet device-tested.

## Do these next, in order

Follow the master priority flow above. The older detailed sequence has been reordered to protect the foundations:

1. [x] **P0 — Baseline validation:** branch-level GitHub Actions now installs dependencies, type-checks and builds the production client. The latest feature-branch validation passed TypeScript checking, 48 unit tests and the production build (commit `49e4d0f`). Real desktop and phone playtesting remains outstanding.
2. [x] **P1 — Local persistence implementation:** IndexedDB world/profile snapshot, startup restore, 30-second autosave, page-hidden save and manual Save now control are implemented. Next acceptance gate is real-browser and phone QA, including reload restoration and interrupted/background behaviour.
3. **P2 — Freeform building vertical slice (in progress; hierarchy specification now takes precedence):** Bolt/Weld now connect a deliberate nearby cluster; assemblies render their component models and visible joints. Grab carries a player-owned assembly as one object; Bolt/Weld can add a loose part while carrying it; Bolt can undo mechanical joints and split disconnected groups; Salvage dismantles an assembly while preserving each component's world position and orientation; splitting a bolted group also returns detached parts in place. The simulation recognises basic workbench, trolley-jack and generator-frame arrangements. Engine and alternator salvage has been added to wrecks to support the generator frame. Thirty-nine pure tests cover assembly creation, nested transforms, save validation, connection topology, component removal, recognition and generator condition assessment. The hierarchical object/section/component model is now implemented with backward-compatible flat-assembly loading. Generator assemblies are automatically grouped into Power Unit, Engine, Alternator and Mounting Frame sections. Inspection now drills into sections and components with camera focus and keyboard/touch navigation, displays structural condition, allows owned components to be removed back into the world, exposes bolt undo and weld cutting (selected welder + scrap), supports welder-and-scrap repairs to damaged components and sections, and allows compatible loose components to replace fitted parts using the selected bolt tool and a socket set; existing bolted joints are retained, while welded/service connections must be disconnected first. Removal refuses to silently split a remaining assembly; undoing a bolt creates separate assemblies or loose parts. Component removal preserves world placement, and new parts attach to the nearest fitted component rather than the first item in the array. Save validation rejects corrupt hierarchy references while older flat saves are normalised on load. Still required: real-browser/phone playtesting, save/reload verification on device, connection/service repair and operational generator fuel/electrical systems. Do not treat structural assessment as proof the generator can run. Brief: `docs/freeform-building.md`.
4. **P3 — Connected resource and repair loop:** storage, tow-rope crafting, generator operation (fuel recovery and vehicle refuelling are implemented), charging and the first usable workshop functions. Make each resource physically present and persistent.
5. **P4 — Social exchange and first job:** Mags gets a contextual barter-offer interface for goods, services and favours (no prices or balance meter); complete Tomasz's discovery, tow and repair job with a reciprocal commitment.
6. **P5 — Finish 0.1:** onboarding, feedback, desktop/mobile regression checks, save/load checks and a complete playable start-to-finish loop.
7. **P6 — First local-world and settler slice:** one discoverable site, one survivor with a practical problem, trust-building, invitation, role and persistent state.
8. **P7 — Multiplayer proof:** two real clients in one authoritative world, including ownership, command validation, reconnect and persistence.
9. **P8 — Expand the world:** more locations, residents, settlement systems, infrastructure restoration and regional simulation.

Progressive micro-detail, full settlement simulation, faction systems, community invention at scale and large world expansion stay behind these gates. Do not jump ahead because a design document exists.

**Hands-on repair milestone (7 Dec):** every fault on the van can be swapped or patched with parts from the wrecks: the front-left wheel (Brennan pickup wreck), brake pads and a good caliper (same wreck), an exhaust (same wreck, or weld a patch with scrap), and a battery (the Halden's is part-charged; charging comes with the generator, step 5). Holding Salvage undoes a part's fixings one after another ("2 of 4 wheel nuts out"). Bolting a part on puts it on hand-tight; then each fixing gets a **torque moment**: hold Use, the marker climbs, let go in the green. Too early leaves it loose, too late strips the thread (go again). Loose fixings show up on the test drive: a loose wheel shakes the steering and the dash says so; once you've felt it, Bolt offers "Go round the wheel nuts again". Fixings and torque numbers are data (`packs/base/jobs.json`). Cutting a wreck's body now comes after the parts near you.
- Still to do here: a functional jack before a wheel comes off; cleaning a seized caliper at the workbench; a "relaxed torque" setting (wider green, already in the data) in the pause menu; a parts tray.

**Found while checking (add to the list):**
- [x] Touch controls and adaptive portrait/landscape layout foundations: one input layer for keys, mouse and touch; thumb-stick; Use/Look/Tow/Run/Brake buttons; orientation-aware toolbar/panels; dynamic visual viewport resize handling; safe-area support. Still requires real-device checks across compact phones/tablets and low-spec devices.
- [x] Published to a web link, rebuilt on every push to main: https://agaveglow.github.io/ForgeTools/ (`.github/workflows/makedo-pages.yml`).
- [x] Inspect mode on touch: drag to turn round the part, pinch (or mouse wheel) to zoom, tap the arrows and checks; compact panel on phones (7 Dec).
- [x] Add to Home Screen: app name, icon, opens full screen (7 Dec).
- [x] Pause menu and graphics setting (7 Dec): Esc (or ☰ on a phone) pauses the game and shows the menu; Graphics Low / Medium / High changes sharpness, view distance, a 30 fps cap on Low, and hides the mist on Low. Phones start on Medium; the choice is remembered (`src/client/quality.ts`). Later: bigger cubes on Low, text size and key remapping in the same menu.
- [x] Player IDs (7 Dec): the world holds a list of players (`state.players`), each with an id (`p1` is you) and their own bag, tool and notebook. Every action is sent with the id of who sent it (`sim.send(action, playerId)`), and the sim runs each player's keys, tools and walking in turn. Owners are player ids too (your van and patch belong to `p1`), so another player can't drive your van. Tested with a second player walking and salvaging alongside the first. Later: a second player on screen (the shared-world test after 0.2).
- [x] Content packs (7 Dec): items, rig modules, parts, mods, stations, salvage/bolt/weld jobs, junk heaps and piece sizes now live in `packs/base/*.json`; the code only gives them their shape. Mod packs go in `public/packs/<name>/`, switch on with `?packs=<name>` or `public/packs/index.json`, and can add new things or replace base ones (`src/sim/content.ts`, guide in `packs/README.md`). Each world records which packs it was made with. Try `?packs=example`. Still in code, to move later: the rigs and wrecks in the hollow (`world/rigs.ts`), the inspect checks and faults (`inspect.ts`), and the tuning numbers (`RULES`).
- [x] Saves split (7 Dec): `sim.saveProfile(id)` gives who you are (name; skills, blueprints and favours to come) and `sim.saveWorld()` gives one world: its seed, packs, clock, the tow rope and everything that changes (rigs, loose pieces, heaps, stations, plots), plus each player's spot, bag, tool and notebook in it. `Sim.load(save)` rebuilds the land from the seed and puts the changes back (`src/sim/save.ts`). Tested: save, load and save again gives exactly the same save (about 5 KB). Local IndexedDB storage is now wired into the client; see the persistence milestone above for behaviour and outstanding device QA.

**Look test: "3D pixel art" (Teardown / Shadows of Doubt), 7 Dec.** Add `?look=voxel` to the address to see the same game drawn in little cubes (`src/client/voxel.ts`): rigs, people and parts in cubes, the fixed world in slightly bigger cubes, the ground in columns of cubes (smaller near the junkland). Sun-and-shadow shading plus corner shading; no rules changed. Director's verdict (7 Dec): the look works, but finer. Done: every cube is now half the size (rigs and people 6.25 cm, the world 12.5 cm, ground 0.25 m near the junkland), and the rig you're inspecting switches to cubes 3× finer still (about 2 cm) so its parts show in detail. To keep phones smooth, flat runs of same-coloured cubes are drawn as one face and the colour wobble is worked out on the graphics card. Next, if it stays a yes:
- [x] The voxel look is the default (7 Dec); `?look=clear` shows the old look. Art direction updated in CLAUDE.md.
- [x] Director's note: the ground must not look like Minecraft. Ground is smooth rolling hills again, with soft colour patches and blemishes; only things are cubes.
- [x] Cutting wrecks removes real cubes: each Salvage hold by a wreck's body cuts a round hole (dark inside) in the panel nearest you and a scrap bundle tumbles out; the third cut takes the last of the shell. Holes are saved on the rig (`cuts`). Later: cut any shape, and cut pieces that fall off whole.
- [x] Physics on loose pieces, first pass (7 Dec): anything salvaged, pulled off a heap or put down pops off, falls, bounces, tumbles and settles flat. Worked out in the sim (`piecesStep`), the same for every player.
- [x] Physics, second pass (7 Dec): pieces stack (land on top of each other; pull the bottom one out and the rest drop), knock into each other, and you shove anything up to 16 kg along by walking into it. Sizes are data (`src/sim/data/sizes.ts`).
- [ ] Physics, later: pieces bump into rigs and walls; throw things; a rig driving into a pile scatters it.
- [ ] Phones: check load time and frame rate on a real phone; a quality setting with bigger cubes for slower phones.
- [ ] Later, maybe PC-only at first: small-block destruction everywhere.

0.1 is done when the van runs, at least three things have been built with the DIY tools, and Tomasz's job is complete. Then move on to 0.2 (see CLAUDE.md).

## Master prompt (paste into a new Claude Code session)

> This repo has two folders. Work only in `makedo/` (Make Do, my game); leave `forgetools/` alone. Read `makedo/CLAUDE.md`, `makedo/ARCHITECTURE.md`, `makedo/NEXT.md` and `makedo/docs/priority-roadmap.md` before changing anything. Treat `makedo/design-doc.md` as historical where it conflicts with current rules.
>
> Then:
> 1. Tell me in plain words where 0.1 "Get it running in the junkland" is up to, and anything in the current build that goes against the latest direction: a barren, natural moor with very few buildings and only Mags and Tomasz; freeform DIY building like Garry's Mod; content as data packs; multiplayer-ready (player IDs, actions as messages to the sim); and mobile-ready (one input layer, responsive UI, split saves).
> 2. Work through the "Do these next" list in NEXT.md in order, in small steps. After each step, tell me what changed and how to try it.
> 3. Keep NEXT.md up to date as you go: tick off what's done and add anything new.
> 4. Commit changes only to `feature/makedo-freeform-building`. Never merge to `main` or deploy without explicit approval.
>
> I'm not an experienced coder, so keep explanations simple and tell me exactly how to run and test each change.


## Expanded restoration, engineering and manufacturing direction

**Design agreed; staged implementation.** Found technology should be useful, not decorative. Players can diagnose, repair, restore, dismantle, recycle, reverse-engineer and reproduce scrap machinery. Repair rewards include goods, components, favours, reputation, skill and technical knowledge. Blueprints can be found, pieced together, reverse-engineered or created from scratch; they describe designs but never grant free materials or finished objects. Manufacturing follows real input chains and requires appropriate stations, power, tools, skills and maintenance. Larger restoration projects can bring infrastructure and services back to whole settlements. Keep this as a connected progression, not a giant recipe menu. Full design and staged acceptance criteria: `docs/restoration-engineering-manufacturing.md`.



## Settlers and population

**Design agreed; implementation queued.** Population grows through discovery, practical recovery and voluntary recruitment. Residents bring skills, knowledge, relationships and their own goals; households, trust, housing and services shape whether they stay. Captivity and prisoner encounters are separate from recruitment, with rescue, negotiation, release and consequential long-term choices. The first playable slice is one survivor who needs help, can be invited to join, takes a useful role and persists through save/load. Full design: `docs/settlers-and-population.md`.

## Whole-world systems expansion

**Design direction agreed; implementation remains staged.** MakeDo is being developed as a connected post-war reconstruction life simulation, not a set of unrelated features. Settlements now have a deeper simulation brief covering households, resident routines and needs, food and farming, water, sanitation, power, roads and logistics, businesses, governance, resilience and visible growth. The wider world brief connects exploration, geography, weather, ecology, vehicles, character progression, NPC relationships, regional trade, contracts, combat and danger, social play, everyday life, animation, physics and multiplayer.

Read `docs/living-world-systems.md` for the overarching system map and cross-system design tests, and `docs/settlements.md` for the detailed settlement simulation. These are design documents, not claims that the systems are already implemented. Keep the current playable slice focused and add each system through a testable vertical slice.


 
**Economy correction — definitive design rule:** MakeDo has no money, currency, scrip, prices, cash balances, wages, rent or taxes. The entire economy is item/resource exchange, services and skill, favours/obligations, and status/reputation. Trades are contextual and negotiated; there are no fixed universal exchange rates. Replace the old Mags balance meter and fuel-can conversion with a clear barter-offer comparison and favour ledger. Businesses and settlements track actual stock, work, commitments, access and reputation, never monetary accounts. See the no-money economy section in `docs/living-world-systems.md`.

