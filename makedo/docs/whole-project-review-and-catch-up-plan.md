# MakeDo — Whole-project review and catch-up plan

**Review target:** `feature/makedo-settlement-catchup`  
**Purpose:** Establish what the current prototype actually does, identify where older systems fall behind the newer engineering/device work, and define the work required before the next major playtest.

This is a source-and-documentation review, not a claim that every feature has been verified in a live browser session. “Implemented” means there is a corresponding simulation/client implementation and/or regression coverage. The next review pass must exercise the game in a running browser, including touch.

## Executive finding

MakeDo has a substantial engineering sandbox foundation: vehicle assembly and driving, salvage, construction, electronics, recovered-component assembly, device deployment, surveying, regional reconstruction planning, seeded map presets, save slots, mod data, and a hybrid wired/wireless CCTV network.

However, the overall game is not yet at the level implied by its wider design. The newer engineering/device systems have grown faster than the world, character, economy, NPC, mission and progression layers around them. The prototype currently feels like a collection of increasingly capable workshop systems placed inside a small authored test area, rather than a complete survival-crafting town/business sandbox.

**Recommendation: do not call the next major playtest ready yet. Run a catch-up milestone that upgrades the older gameplay foundations and makes the different systems work together.**

## 1. Current implementation map

| Area | Verified implementation | Current boundary / gap |
|---|---|---|
| Core simulation | Deterministic action-driven simulation, fixed-step updates, physics/collision, persistent world state | No full character needs/condition model; no broad world event simulation |
| Vehicles | Modular frames, engines, drivetrains, body, wheels, service parts, condition/faults, driving and towing | Garage/customer/job economy is not implemented as the design describes; vehicle ownership/business loop is thin |
| Salvage | Persistent salvage piles, componentised world objects, recovered identities, condition and faults | World loot and scavenging routes are sparse; no broad risk/reward ecosystem |
| Workshop | Vehicle service bench, device workbench, electronics bench, diagnostics, component repair and assembly drafts | Workflows are split across several interfaces; generic tools/workpiece operations and tactile repair depth are incomplete |
| Construction | Place/rotate/dismantle, componentised pieces, condition, joints, abstract load/support and collapse | No full base-building progression, building services, furnishing, doors/interiors or settlement management loop |
| Electronics | Circuit components, wiring, continuity/fault tests, generator fuel and charging | Simplified circuit model; not a general schematic/pin-level solver |
| Functional devices | Radio receiver simulation, physical radio deployment, security camera, event history, recorder and remote CCTV | Radio is not audible; CCTV stores metadata, not footage; only a small device catalogue |
| Networking | Camera repeaters, powered switch bridge, physical Ethernet links, port occupancy, cable persistence and routing | No routers, cable wear/repair, network diagnostics or broad networked-device ecosystem |
| Survey | Local scan of terrain, structures, stations, objects, vehicles and salvage; persistent scan records | Not a full map/intelligence interface, sensor network or mission clue system |
| World generation | Two authored presets: Garage Street/Graft and Moorland Service Depot; deterministic seed variation | Seeds vary dressing/condition/variants, not complete terrain, towns, roads, buildings or interiors |
| World management | Title/loading flow, shared menu, named save slots, import/export, new-world seed/preset, mod library | Needs end-to-end UX validation, clearer settings/accessibility, stronger save failure handling and mobile testing |
| Mods | Validated data-only content packs and enabled load order | Small supported content surface; existing-world placement/update and richer content types remain limited |
| NPCs and settlements | Named NPCs on both presets have proximity-based conversations; survivors are dispersed across four generated camp groups per map, can be recruited into a travelling group, and can be assigned to player-founded camps with shelter, stockpiles and resident work orders | No general NPC navigation/pathfinding, autonomous scavenging, broad schedules, relationships or full settlement tiers; resident work is limited to current specialist duties |
| Economy/business | Salvage/material inventory plus a persistent first recovery contract offered by Nell; settlement stockpiles and resident work orders support limited shared resource production/storage | No quotation, general customer diagnosis/repair workflow, pricing, wages, upkeep, reputation, phone ordering or functioning rival garage loop |
| Missions/progression | Technical capability progression is emerging through tools and devices | No robust objective/quest framework, character creation/backgrounds, skill progression or onboarding campaign |
| Survival/risk | Environmental world setting and engineering failure concepts | Health, hunger, thirst, fatigue, temperature, weather exposure, combat and hostile-group loops are not established as a coherent playable system |
| Audio/presentation | Three.js world, procedural models, HUD, loading/title UI and touch controls | No actual radio audio; broader ambient sound, music, animation, settings and accessibility polish require work |
| Multiplayer | Simulation architecture keeps game rules separate from rendering | No networking/session/authority/replication implementation; multiplayer remains a future goal |

## 2. The older foundations that need catching up

### A. The world itself

The two maps are authored starter locations, not a generated region. The Graft layout is the primary content-rich map; Moorland is a smaller, separate depot scenario and has fewer world systems populated. Seeds currently vary dressing and component/object condition, not the overall geography.

Catch-up work:
- Increase the amount and variety of explorable space in both presets.
- Add connected destinations and meaningful routes between them: market/trading area, residential streets, workshops, salvage yards, industrial/service areas and restricted/damaged locations.
- Add interiors or enterable building spaces with useful salvage, workstations, clues and environmental storytelling.
- Populate both maps consistently with the same baseline gameplay opportunities, while preserving their different identities.
- Make salvage, workstations, devices, vehicles and NPCs feel deliberately placed and discoverable rather than isolated test fixtures.
- Add landmarks and navigation support to the survey/map UI.
- Improve seeded variation without breaking landmark identity or save reproducibility.

### B. Player and survival loop

The player state is currently mostly position, facing, speed, inventory and vehicle occupancy. There is no complete character model or survival loop.

Catch-up work:
- Establish character condition with health, stamina, fatigue and a restrained needs model where it improves play.
- Add consequences and recovery sources: rest, food/water, first aid, shelter and safe locations.
- Add readable feedback and avoid punitive decay while the player is engaged in engineering menus.
- Add a basic equipment/tool belt and meaningful carry/weight limits only when item handling supports them.
- Ensure player condition is saved, migrated and tested.

### C. NPCs, jobs and the business core

The design describes a garage business where customers bring faults, negotiate, source parts, receive repairs and affect reputation. The first conversation layer is implemented on both maps, and Nell offers a persistent Tomasz recovery contract that completes when his cab is physically towed into the player's yard. Generated survivors are dispersed across the maps, can be recruited, and can populate player-founded camps with limited shelter, stockpile and work-order systems. General NPC navigation, autonomous scavenging and customer transactions remain unfinished.

Catch-up work:
- Build an NPC schedule/state model before adding large numbers of characters.
- Add navigation and reliable interaction ranges.
- Give named NPCs roles, dialogue topics, needs/availability and persistent state.
- Expand the new recovery contract into the first full customer/job lifecycle: discover job → inspect/diagnose → quote → source part → repair → test → hand over → payment/reputation.
- Add a simple economy ledger, goods/material pricing and stock.
- Make the market, parts supplier and rival garage actual places with interactions.
- Keep the first version small and testable: one or two customer jobs before a town-wide economy.

### D. Vehicles and workshop progression

The vehicle engineering model is one of the project's strongest existing foundations, but the original garage loop around it is underdeveloped.

Catch-up work:
- Reconcile the current modular vehicle model with the intended step-by-step repair experience.
- Add clearer diagnosis evidence, tool requirements, service actions and test outcomes.
- Add customer-owned vehicles and repeatable faults to make repairs matter beyond the player's own van.
- Expand vehicle use into recovery, transport, hauling and trade.
- Improve the visual state of damaged/missing components and ensure every important repair result is visible.
- Keep vehicle simulation deterministic and regression-tested.

### E. Crafting, construction and engineering

The game has a useful first-person engineering direction and a broad catalogue in design documents, but the current implementation is still a set of focused slices.

Catch-up work:
- Make the crafting/workshop UI one coherent contextual workspace, not disconnected feature panels.
- Add tool ownership, tool condition and operation-specific requirements where supported by the simulation.
- Make build plans, device assemblies, construction and repair share clear component/material ownership rules.
- Add doors, access, interior spaces, storage, shelter and practical workshop upgrades.
- Connect structural failure, power and network systems to actual player-built infrastructure.
- Add machine configuration and programmable behaviour as the bridge between construction and experimental technology.
- Keep speculative devices possible through capability-based requirements, not hard-coded recipe-only gates.

### F. Progression and objectives

There is not yet a strong onboarding or long-term progression path that explains why the player moves from a broken van to advanced electronics and network infrastructure.

Catch-up work:
- Add a lightweight objective/task framework with optional objectives.
- Introduce tools and systems through practical jobs and discoveries.
- Track player knowledge/blueprints and workshop capability without arbitrary level locks.
- Give the player short, medium and long-term goals: restore transport, establish a functioning workshop, serve customers, secure the yard, extend power/network coverage, and explore new areas.
- Ensure experimental technology has costs, risks and visible benefits.

### G. Presentation, UI and input

The client has a title/loading flow, shared world menu, touch controls and multiple specialist panels. These have evolved incrementally and need a consistency pass.

Catch-up work:
- Audit every screen and interaction for visual hierarchy, consistent wording, clear back/close behaviour and safe destructive actions.
- Create a central screen/modal state model so menu, pause, workbench, construction, CCTV and device panels cannot conflict.
- Add a proper settings panel: audio, look sensitivity, control remapping, UI scale and touch layout.
- Check mobile layout on actual Android and iOS browsers; ensure controls do not overlap, stick or steal camera input.
- Add keyboard-only menu navigation and focus states.
- Add ambient world audio and feedback for tools, vehicles, devices and machines; implement radio playback as a separate, safe audio milestone.


### World-generation direction: dispersed population and player-chosen starts

The long-term world model must not assume a pre-built town with most NPCs gathered around the player. Generated regions should distribute people and groups across the landscape: isolated survivors, roadside camps, abandoned properties, remote workshops, small settlements and travelling groups. NPC discovery, trust and recruitment should be part of exploration. Recruits can later be brought to player-created settlements, assigned roles and supported with shelter, facilities, resources and infrastructure. Existing authored places such as Graft remain useful legacy/special locations, not the mandatory template for every generated region.

New-world creation must also separate **world identity**, **generation settings** and **player starting location**. The player should be able to:
- Choose a generated or discovered starting site, or ask the generator to choose one.
- Compare starting-site factors such as nearby resources, salvage, shelter, structures, roads, water, infrastructure, NPC presence, environmental difficulty and distance from points of interest.
- Configure preferred start conditions and challenge, or use balanced/default settings.
- Choose a generation preset or customise world-generation parameters.
- Preview the generated region and starting conditions before creating the save.
- Enter a seed, roll a random seed, retain a seed library, and import/export/share seed configurations.

A seed must not encode the player's start choice. The same seed and generation version should reproduce the same underlying world; different starting locations and player-start preferences should allow distinct playthroughs in that world. Store the seed, generation version, full generation settings and selected start descriptor in the world/save metadata. Imported seed configurations should be validated and versioned; importing a seed is distinct from importing a complete save.

This is a planned architecture, not a claim that the current two authored presets already support these options.

## 3. Highest-priority catch-up milestones

### C0 — Audit, stability and coherent foundation
- [ ] Run the complete regression suite and production build from the current branch head.
- [ ] Run the game in browser and test title → new/load → play → pause → save → reload.
- [ ] Audit every UI panel for overlapping state and stale controls.
- [ ] Reconcile save-format references across README, old playtest docs and engineering notes.
- [ ] Add a single current feature/status index so old milestone documents are clearly historical rather than misleading.
- [ ] Check deterministic generation, world bounds, object placement, collision and save migration in both presets.

### C1 — Bring the old world up to the current systems
- [x] Add a recoverable network recorder and powered eight-port switch to Moorland, alongside its existing camera and patch-lead salvage.
- [ ] Bring remaining salvage, service and exploration opportunities into closer parity between maps.
- [ ] Add a generation profile system for region scale, terrain/biome mix, roads, structures, resources, NPC/group density and settlement distribution.
- [x] Add player-selected or deterministic generator-selected starting locations with saved site metadata and suitability factors.
- [ ] Add an in-menu starting-site preview with custom weighted preferences and a fuller factor comparison.
- [ ] Add custom start preferences and balanced/challenge presets.
- [x] Add seed entry, random seed generation, saved seed library, and validated seed import/export, distinct from full save import/export.
- [ ] Add a more substantial explorable district to both presets.
- [ ] Add meaningful interior/exploration spaces and landmark navigation.
- [ ] Ensure salvage and component ecosystems support the full set of current devices.
- [ ] Make survey results useful for navigation and discovery.

### C2 — Make the workshop loop cohesive
- [ ] Unify vehicle, electronics, recovered-component, device and construction workflows.
- [ ] Add tool requirements/ownership and consistent repair feedback.
- [ ] Improve vehicle fault diagnosis and physical service steps.
- [ ] Connect construction, power and networking into a practical player workshop.
- [ ] Add a first configurable automation/device workflow.

### C3 — Give the world people and purpose

Detailed target architecture: [NPC discovery, recruitment and player-founded settlements](npc-recruitment-and-settlement-design.md). This is a design specification, not an implemented feature.
- [x] Add a small authored conversation layer to named NPCs on both starter maps.
- [x] Generate dispersed survivor groups and camp landmarks across both starter presets, with stable group and future recruitment metadata.
- [x] Implement nearby recruitment into a capped travelling group, persistent recruitment order and player-follow movement.
- [x] Add persistent player-founded camp claims, shelter capacity and assignment of recruited survivors to camp residents.
- [x] Add a shared camp stockpile with bounded capacity and deposit/withdraw controls.
- [x] Add persistent resident mechanic/builder duties, material-backed work orders and simulation-time progression for component fabrication and stockpile expansion.
- [x] Add resident day/night movement and limit camp work to the daytime shift.
- [ ] Expand settlements with additional shelter/building tiers, resident roles, schedules, autonomous movement and service interactions.
- [x] Add a persistent first recovery contract with an NPC offer, tow objective, destination validation and one-time material reward.
- [ ] Implement diagnosis, quotation, repair handover and a basic trade economy.
- [ ] Add a parts supplier/market interaction and a working rival/other workshop presence.
- [ ] Add a small objective/tutorial sequence that teaches the game's core loops.
- [ ] Add meaningful rewards and reputation/knowledge progression.

### C4 — Survival and world simulation
- [ ] Implement player condition and recovery systems.
- [ ] Add day/night consequences, weather and shelter only where they create useful gameplay.
- [ ] Add hostile hazards/encounters as a later controlled slice, not a disconnected combat feature.
- [ ] Connect survival needs to crafting, shelter, transport and settlement.

### C5 — Polish and major playtest readiness
- [ ] Audio and feedback pass.
- [ ] UI and accessibility pass.
- [ ] Desktop and real-device mobile playtests.
- [ ] Save migration and long-session soak tests.
- [ ] Performance checks with larger worlds and many objects/devices.
- [ ] Complete a guided playtest route with fresh and migrated saves.

## 4. Definition of ready for the next major playtest

The next major playtest should not be called ready just because the new network tests pass. It should demonstrate one coherent playable loop:

1. Start a new world or load a named save.
2. Explore a useful part of the district and identify salvage, people and services.
3. Recover and repair components with the correct tools/workstations.
4. Restore and use the player's vehicle.
5. Build and improve a functioning workshop.
6. Assemble, deploy, power and network a useful device.
7. Complete a meaningful objective or customer job that uses at least two of those systems.
8. Save, reload and continue without losing ownership, condition, connections or progression.
9. Repeat the core route using touch controls on a phone.
10. Encounter clear, understandable feedback when something fails.

## 5. Review rules going forward

- Do not mark a feature complete because a type, UI control or test exists; verify the full player workflow.
- Keep implemented, partial, planned and explicitly out-of-scope features separate.
- Update the current README and status index whenever a feature materially changes.
- Keep historical milestone documents, but label their status and point to the current implementation.
- Prefer improving an existing system over creating a parallel replacement.
- Add new systems only when they connect to the world, player progression or another established system.
- Group related work into larger commits and run the complete CI suite at coherent checkpoints.
