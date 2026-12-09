# World Management, Regional Reconstruction and Player-Programmed Technology

## Design intent

MakeDo needs a world-management layer and a long-term engineering progression in which player-built technology can alter the environment at meaningful scale.

The central loop is:

1. Create or load a persistent world.
2. Explore, salvage, learn and build.
3. Design a machine or system that performs a useful operation.
4. Configure and test it against measurable requirements.
5. Deploy it into the world.
6. Observe its effects, limitations and failures.
7. Improve the design and expand its operating scale.

The same capability-based engineering rules should support ordinary tools, workshop machinery, vehicles, infrastructure and speculative regional technology. Avoid separate magic systems or fixed recipe trees.

## 1. World and save management

A front-end menu should eventually provide:

- **Continue:** load the most recently played world.
- **New World:** create a world from a seed and generation profile.
- **Load World:** browse named save slots, preview their world metadata and resume one.
- **Save / Save As:** save to a chosen slot, with clear overwrite confirmation.
- **World Settings:** inspect seed, generation version, world size, enabled content and difficulty/environment settings.
- **Rename / Duplicate / Delete:** manage save slots without silently destroying progress.
- **Return to Menu:** pause the simulation and return safely to world selection.

A save slot is a container for a persistent world, not just a player snapshot. It should preserve:
- World seed and generation version.
- Generator settings and world identity.
- Player position, inventory, equipment and builds.
- Generated and authored world changes.
- Recovered, moved, repaired, damaged or destroyed objects.
- Regional reconstruction jobs and their outcomes.
- Discovered technologies, research notes and machine configurations.
- Simulation state that must survive a reload.

### Save architecture

Keep save data independent of browser storage. The existing versioned snapshot parser remains the validation boundary; a future storage adapter can provide browser-local slots first and desktop/cloud storage later.

Recommended conceptual records:

- `WorldDescriptor`: stable world ID, display name, seed, generator version and settings.
- `SaveSlotMetadata`: slot ID, title, timestamps, play time and preview information.
- `WorldSnapshot`: authoritative simulation state and persistent world deltas.
- `GenerationProfile`: region scale, biome/district weights, settlement density and content toggles.

Do not make a seed the save identity. Two worlds can intentionally use the same seed with different settings or independent player histories.

### Generation reproducibility

Use deterministic sub-seeds for regions, districts, buildings, interiors and object populations. Store the generation version and persistent changes separately from generated baseline data. This makes it possible to regenerate an untouched region consistently without overwriting player activity elsewhere.

## 2. Regional reconstruction: technology that changes the map

A late-game machine or coordinated system could reconstruct a selected area within a configurable radius. The player might program the desired result and physically build the equipment that performs the work.

This is not a free map reroll. It is a simulated industrial process.

### Player workflow

1. Survey an area and establish its boundaries.
2. Place or deploy a reconstruction anchor.
3. Select a radius and an operating mode.
4. Program a target profile or provide a saved/design blueprint.
5. Run a feasibility analysis.
6. Supply energy, materials, data and any specialist components.
7. Execute the operation in stages.
8. Inspect the result and resolve faults or incomplete work.

The system should show a preview and a clear impact report before committing an operation.

### Possible operating modes

- **Survey:** scan and classify terrain, structures, materials, utilities and objects without changing them.
- **Restore:** repair an area towards a selected recorded or generated baseline, while respecting protected player changes.
- **Reconstruct:** generate new terrain/buildings/infrastructure from a programmed district profile.
- **Repurpose:** transform a selected area into a different functional district, such as residential to industrial.
- **Clear and reclaim:** remove selected structures or debris and recover eligible materials. This must distinguish recoverable resources from destroyed or contaminated material.
- **Terraform:** alter terrain shape, drainage, soil or other supported environmental properties.

These are capability profiles, not arbitrary menu powers. A machine only exposes modes its installed hardware, software and energy systems can actually support.

### Radius and scale

Range should be a measurable operating envelope rather than a simple unlock. It can depend on:
- Emitter/actuator capability and geometry.
- Available power and energy storage.
- Signal/control stability and synchronisation.
- Survey resolution and positioning accuracy.
- Material throughput and fabrication capacity.
- Environmental interference and obstructions.
- Number and placement of supporting anchors.

A small prototype might only affect a workshop-sized radius. Larger areas could require distributed anchors, relay infrastructure, multiple machines and a coordinated control network.

### Constraints and consequences

Regional reconstruction should have real engineering trade-offs:
- High energy draw, heat and cooling requirements.
- Material requirements, including rare or locally unavailable resources.
- Accuracy limits and boundary errors.
- Structural instability during work.
- Incomplete reconstruction when interrupted.
- Damage to nearby systems if the operation is poorly configured.
- Interference, drift or unstable output at larger radii.
- Environmental effects such as dust, noise, heat, runoff or contamination.
- Long execution times for large or complex regions.

The player should be able to inspect why an operation failed and improve the design. Do not hide failure behind a random percentage.

## 3. Protecting world state

A regional operation must not silently delete meaningful player progress.

Every world element should have provenance and protection semantics, for example:
- Generated baseline content.
- Player-built or player-modified content.
- Authored mission/story content.
- Protected infrastructure or designated exclusion zones.
- Movable objects and recoverable resources.

Before an operation, calculate a change set. Let the player inspect what will be preserved, moved, modified, replaced or removed. Support explicit exclusions and protected zones.

For a restore operation, distinguish between:
- Restoring to the original generated baseline.
- Restoring to a player-created snapshot.
- Restoring selected systems only, such as roads, buildings or utilities.

The world should keep an operation history so changes can be inspected and, where technically possible, reversed. Reversal must not conjure consumed resources or erase subsequent player activity.

## 4. The same technology should power other systems

Regional reconstruction is one expression of a wider player-programmed technology framework. The same principles can create other systems:

- **Survey and mapping arrays:** reveal terrain, building layouts, utilities, materials and hidden faults.
- **Automated fabrication cells:** manufacture parts from supplied materials and validated designs.
- **Repair and maintenance drones:** inspect, diagnose and repair machines or infrastructure within their tool and material limits.
- **Resource processing plants:** separate, refine and transform recovered materials.
- **Power networks:** distribute energy between generators, storage, machines and remote sites.
- **Environmental control systems:** manage temperature, air, water, filtration and contamination.
- **Logistics networks:** move materials and components between workshops, depots and construction sites.
- **Research instruments:** measure unknown phenomena and produce reproducible experimental evidence.
- **Construction systems:** assemble buildings, bridges, roads and utility networks from modular elements.
- **Defence and safety systems:** detect hazards, isolate failures and protect valuable installations.

Each system should use the same engineering loop: define required capabilities, assemble compatible components, configure control logic, test under load, observe measured performance and improve.

## 5. Programming and configuration

Programming should be an actual engineering activity, not a single upgrade button.

A machine's control system can eventually support:
- Inputs from sensors and survey instruments.
- Conditions, thresholds and decision branches.
- Sequenced operations and timed stages.
- Resource and energy budgets.
- Safety interlocks and emergency shutdown.
- Feedback loops that adjust output based on measurements.
- Error handling, logging and recovery procedures.
- Saved programs that can be copied, modified and shared between machines.

A regional reconstruction program might specify:
- Target area and radius.
- Desired district or terrain profile.
- Structures and utilities to include.
- Materials available and substitutions allowed.
- Preservation and exclusion rules.
- Accuracy and quality targets.
- Maximum power draw and heat limits.
- Operation order and shutdown conditions.

The program should be checked against the machine's actual capabilities before execution. Missing sensors, inadequate actuators, incompatible interfaces or insufficient power should produce actionable diagnostics.

## 6. Technical architecture direction

Keep generation, simulation and presentation separate.

- **World generator:** creates deterministic baseline regions and content from seed, profile and generator version.
- **World delta store:** records changes made after generation, keyed by stable region and entity IDs.
- **World manager:** creates, lists, loads, duplicates, renames and deletes save slots through a storage adapter.
- **Region service:** identifies affected chunks/regions, calculates operation boundaries and prepares change sets.
- **Technology runtime:** evaluates machine capabilities, control programs, operating limits and process stages.
- **Job simulation:** advances long-running operations over simulation time, with progress, resource consumption, heat, faults and interruption handling.
- **Client UI:** presents menus, previews, diagnostics and progress; it must not authoritatively mutate world state.

Regional operations should be deterministic from their input configuration and recorded execution state where practical. Persist the operation seed, program version, machine configuration, inputs and resulting world delta.

## 7. Suggested implementation sequence

### WM0 — Save-slot foundation
Create a storage-agnostic save-slot manager, metadata and tests. Keep the current single-save flow working during migration.

### WM1 — Main menu
Add Continue, New World, Load World and Settings screens. New World should expose seed and a small number of meaningful generation options. Do not pretend generation options work until implemented.

### WM2 — Seeded world variation
Make the world generator respond to seed and generation profile while retaining Garage Street as a known authored/test location.

### WM3 — Region/chunk identity
Introduce stable region coordinates and deterministic generation boundaries. Persist changed regions separately from their baseline.

### WM4 — Survey technology
Build a first deployable survey device that identifies local terrain, structures and objects and records a map result.

### WM5 — Programmed machine jobs
Add a generic job model with inputs, capabilities, stages, resource use, operating limits, progress, faults and save/load support.

### WM6 — Small-radius reconstruction prototype
Use a deliberately small test area. Support preview, protected zones, a change set, staged execution and persistent results.

### WM7 — Scale and specialisation
Expand radius through distributed anchors, improved survey accuracy, energy infrastructure and specialised modules. Add restore, repurpose, clear/reclaim and terraform only when their underlying simulation is ready.

## 8. First proof of concept

The first complete regional-technology test should be a small, isolated test plot rather than the whole town.

- Generate a modest test area from a known seed.
- Place a survey instrument and a reconstruction prototype.
- Scan the area and create a baseline snapshot.
- Build a simple program that requests a small workshop structure and access path.
- Check material, power, range and placement constraints.
- Preview the proposed changes.
- Execute the job in stages.
- Save, reload and verify that the reconstructed area remains intact.
- Change one parameter and run a second operation without disturbing protected player-built objects.

This proves the architecture before attempting large-scale terrain or settlement transformation.

## Current implementation boundary

The current prototype has two authored map presets (Garage Street/Graft and Moorland Service Depot), reproducible seed variation for district dressing and object/component condition, named local save slots, title/loading flow, shared pause/world menu, import/export, data-only mods and local survey. It also has a non-mutating regional reconstruction planner and a growing set of physical devices. It does not yet have full procedural regional geography, chunk/delta persistence, a deployed survey array, staged reconstruction execution or player-programmed machine jobs. The broader game/world catch-up is in progress; see [the whole-project review](whole-project-review-and-catch-up-plan.md).


## Implemented planning foundation

The first pure simulation-side planning module now exists at `src/sim/regionalReconstruction.ts`.

It currently provides:
- Typed regional modes: survey, restore, reconstruct, repurpose, clear and terraform.
- A machine capability profile with maximum radius, power capacity, survey resolution and control stability.
- A program definition with centre, radius, target profile, preservation rules, requested resolution and available resources.
- A deterministic preview of in-radius entities and proposed preserve/modify/remove actions.
- Estimated power, material and work-unit costs.
- Feasibility diagnostics for unsupported modes, range, accuracy, power, materials, missing target profiles and low stability.
- Explicit preservation of protected entities, with configurable protection for player-built and authored content.

The planner is deliberately non-mutating. It does not yet execute jobs, alter terrain or structures, consume inventory, or connect to an in-world machine. Those remain later integration stages. Regression tests cover the preview and safety rules in `scripts/test-regional-reconstruction.mjs` and CI runs them through `test:regional-reconstruction`.


## Current implementation status (catch-up review)

| Workstream | Current status | Current boundary |
|---|---|---|
| WM0 — Save-slot foundation | Implemented | Named local slots, load/duplicate/rename/delete, JSON import/export and v11 migration; storage remains browser/device-local |
| WM1 — Main menu | First pass implemented | Branded loading/title flow and shared world-management/pause menu; settings and full accessibility pass remain |
| WM2 — Seeded world variation | Partial | Two authored map presets with deterministic dressing and object/component variation; seeds do not generate new regional geography |
| WM3 — Region/chunk identity | Not implemented | No chunk identity/delta persistence or independent local regeneration store |
| WM4 — Survey technology | First playable slice | 24 m local scan of terrain, structures, stations, objects, vehicles and salvage; persistent scan records, but no full map overlay or deployed sensor array |
| WM5 — Programmed machine jobs | Not implemented | No general staged job runtime or player-programmed device behaviour |
| WM6 — Small-radius reconstruction | Planning foundation | Deterministic preview and feasibility checks exist; planner does not yet execute operations or mutate the world |
| WM7 — Scale and specialisation | Not implemented | No distributed anchors or large-scale regional operations |

### Current world and survey data

The starter yard now contains individually instantiated radio, cordless drill, desktop computer and security camera objects. Each instance has its own component identities, materials, condition and faults. The first-pass world view renders distinct props, and inspection prompts expose component material, condition, faults and functional interfaces before recovery.

Survey targets are projected from the current world snapshot: terrain patches, solid blocks, workshop stations, componentised objects, vehicles and available salvage. Findings include a readable label, detail notes, material families, confidence and distance. Survey history is part of the current save format (v11); legacy save versions v3–v10 migrate through the current validator.

### Playtest reference

The historical 0.2 route is retained as an archive. Current project gaps and catch-up priorities are in [the whole-project review](whole-project-review-and-catch-up-plan.md); the current test route is in [the 0.4 major playtest checklist](playtest-0.4.md).


### Player start selection and portable seed configurations

World generation, start-site selection and save identity are separate decisions. New-world setup should offer authored/generated start candidates or automatic selection, with a preview of nearby resources, salvage, shelter, structures, roads, water, infrastructure, NPC/group presence, environmental difficulty and points-of-interest distance. Players can tune start preferences or use generation presets/defaults. The generator should avoid making every start a pre-built town: remote camps, isolated properties, depots, wilderness sites and small settlements are valid starts.

Seeds identify reproducible underlying world generation, not the player's spawn. The same seed plus generation version/settings should reproduce the same region while allowing different start locations and playthroughs. Support direct seed entry, random seeds, a saved seed library, and validated import/export/share of seed configurations. Keep seed files distinct from full save exports: a seed recreates a world baseline; a save carries the player's persistent world and progression.

The current prototype does not yet implement procedural start-site discovery or seed-configuration files; this section records the target behaviour.
