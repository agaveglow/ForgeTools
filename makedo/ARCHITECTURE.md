# MakeDo architecture and development contract

This document defines how MakeDo should be structured so new gameplay can be added without repeatedly rewriting existing systems. It is the technical source of truth for architecture. The current creative direction and non-negotiable game rules are in `CLAUDE.md`; delivery order is in `NEXT.md` and `docs/priority-roadmap.md`.

## 1. Product rules that architecture must protect

- MakeDo is a persistent, multiplayer life simulation about exploring, engineering, building, exchanging and rebuilding communities in a world recovering from a long war.
- No currency or monetary accounting exists. No cash, prices, balances, wages, rent, taxes, scrip, tokens or disguised universal exchange units. Exchange is contextual and based on goods, services, favours and status. Status is not spendable; favours are obligations, not tokens.
- PC and mobile share the same simulation and world rules. Mobile performance is a first-class constraint.
- The simulation is designed to become server-authoritative multiplayer, but single-player remains the first development and testing environment.
- Preserve the existing Three.js voxel renderer in `src/client/voxel.ts`. Improve it incrementally; do not replace it with a generic block-world renderer.
- The game is data-led and mod-friendly, but avoid building a speculative framework before a real gameplay slice needs it.

## 2. Runtime boundaries

```text
Platform adapters
  Browser / mobile input / rendering / audio / local storage
                 |
                 v
Client application (src/client/)
  UI, camera, controls, rendering, presentation and feedback
  Sends player commands; never decides game outcomes
                 |
                 v
Simulation boundary (src/sim/)
  Validates commands, applies rules, updates authoritative state
  No DOM, window, document, Three.js or platform storage
                 |
        +--------+---------+
        |                  |
        v                  v
Content definitions    Persistence data
packs + typed schemas  serialisable profile/world snapshots
```

Rules:
- `src/sim/` must remain platform-independent and must not import from `src/client/`.
- `src/client/` may read simulation state and submit commands; it must not directly mutate authoritative world state.
- Rendering objects, physics-engine handles, DOM nodes, timers and browser APIs must never be stored in save data.
- Platform-specific implementations sit behind small interfaces so browser storage can later be replaced by server/cloud storage.
- Keep the existing simulation as the single source of truth. Do not create parallel rule systems for building, settlements, vehicles or multiplayer.

## 3. Simulation contract

The simulation owns:
- World and player state.
- Entity identity, ownership and permissions.
- Validation of player commands.
- Interaction outcomes and gameplay rules.
- Deterministic world changes.
- Save snapshots and restore/migration logic.

Commands should be explicit data describing intent (for example, move, inspect, pick up, connect components, repair, offer exchange). Each command must identify its actor. The simulation checks actor identity, range, ownership, required tools/resources, current state and permissions before applying it.

Use stable IDs for saved entities and references. Avoid array positions as identity. New IDs must be generated through one simulation-owned ID strategy, not ad-hoc random calls in UI code.

Prefer small domain modules with clear inputs and outputs. A module should own one coherent area of rules and expose a narrow API. Do not create a generic entity-component-system, event bus, dependency-injection container or plugin runtime unless a demonstrated requirement justifies it.

## 4. State and persistence contract

- State is plain serialisable data: primitives, arrays and plain objects.
- Separate the player profile (identity and portable progression) from each world save (seed, pack versions, world changes and player-in-world state).
- Keep a save format version. Every breaking format change requires a migration or a clearly handled incompatibility.
- Save writes must be safe against interruption: write a new snapshot before replacing the previous valid snapshot.
- Autosave and manual save must use the same persistence service and report success/failure to the player.
- Browser persistence should use IndexedDB behind a `SaveStore` interface. Keep a memory implementation available for automated tests. Do not bind simulation code to IndexedDB or localStorage.
- Test round-trips: save, load, compare important state, then continue simulation without duplicate IDs or lost entities.
- Cloud sync and account linking come later; the local contract should not need to change when they arrive.

## 5. Content and extension contract

Existing content-pack support already covers items, modules, parts, mods, stations, jobs and piece sizes. Extend it deliberately as gameplay needs it.

- Content definitions describe things; simulation modules implement reusable rules.
- Use stable content IDs and typed schemas. Validate packs at load time and report which pack and field failed.
- Define optional fields explicitly and supply safe defaults where appropriate.
- Pack load order and override behaviour must be documented and deterministic.
- Record pack IDs and versions in world saves. A world must not silently load with missing or incompatible required content.
- Keep player-created builds and blueprints as data, never executable code.
- Do not allow arbitrary community scripts in the game runtime. Any future scripting system requires a separate security design and sandbox.
- Do not put every number into a generic content file just to claim data-driven design. Move a rule into content only when it is genuinely content rather than behaviour.

Target content categories as needed: materials, recipes, structures, tools, faults, interactions, NPC definitions, jobs, world encounters, terrain presets and vehicle components.

## 6. Reusable gameplay systems

Build systems in dependency order and prove each with a small playable example.

1. **Identity and commands:** stable IDs, actor identity, validated command boundary.
2. **Persistence:** profile/world snapshots, storage adapter, versioning and migrations.
3. **Items and inventory:** item definitions, stack/condition/weight rules, containers and ownership.
4. **Interactions:** common target discovery, range/permission checks, prompts and command outcomes.
5. **Construction:** components, connections, transforms, placement, dismantling, ownership and save/load.
6. **Functional recognition:** determine what a player-built assembly can do from its components and connections; do not rely on matching a fixed decorative model.
7. **Resources and production:** salvage, storage, recipes, stations and manufacturing.
8. **Infrastructure networks:** power and later water/communications, with connection state and operational consequences.
9. **People and communities:** NPC identity, needs, skills, relationships, commitments, roles and independent decisions.
10. **Exchange:** contextual offers of goods, services and favours, plus reputation/status. No universal price or monetary balance.
11. **World simulation:** time, weather, regional state, settlement needs and events.
12. **Multiplayer transport:** only after the simulation command boundary and save model are reliable; server validates all commands and owns shared state.

A system is not complete because its data types exist. It is complete when it is connected to gameplay, has a visible result, survives save/load and has tests for its important rules.

## 7. Hierarchical objects and progressive inspection

Construction and complex machinery use one reusable, serialisable object hierarchy. The current flat `BuildAssembly.components[]` representation is a first-pass prototype, not the final description of a complex object.

The intended levels are:

1. **Object:** the complete thing the player encounters or builds (for example, a generator, vehicle, house or workshop).
2. **Section / subassembly:** meaningful independently inspectable and removable systems (engine, alternator, fuel system, control panel; or a room, roof section, wall assembly).
3. **Component:** functional parts with their own identity, condition, local transform and connections (rotor, stator, bearing, shaft, hose, switch, stud, joist, pipe).
4. **Micro-detail:** visual/material detail and only those tiny features that need gameplay state (for example, a damaged contact or bearing surface).

Every simulation-relevant node needs a stable ID, a definition/type, a parent relationship, a local transform, condition/state where applicable, and explicit typed connections. Parent transforms compose into world transforms. A section can be detached, carried, inspected, repaired, replaced or reattached without flattening or losing the identity of its children. Moving a parent moves its intact descendants; removing a child updates the parent and any affected connections. No orphaned references are allowed.

Condition and function are hierarchical but not magical: a failed child can disable or degrade its parent section, and a failed section can affect the complete object. The rules must be explicit and deterministic; unrelated systems must not inherit damage. Connection types carry meaning (mechanical fastening, hinge/rotation, axle, fluid, electrical, structural join), not just decorative lines.

Inspection is progressive: world view → object view → section view → component view → optional micro-detail. The player deliberately enters a deeper level and can return to the parent. The same object identity and state persist across levels. A close-up is a different presentation of the same saved object, not a duplicate object or a separate mini-game.

**Rendering boundary:** component hierarchy is the mechanical/structural truth; voxel or micro-voxel geometry is its visual representation. Do not simulate every decorative voxel as an individual part. Promote fine detail to a simulation component only when it has meaningful interaction, condition, connection or functional consequences. Generate/render fine detail only for the inspected region and dispose of it when leaving that view.

**Implementation guardrails:**
- Extend the existing assembly model deliberately; do not create a generic ECS or a second parallel object system.
- Preserve compatibility with existing flat assemblies through a migration/default interpretation: each existing component initially becomes a direct child of its assembly root, retaining its ID and transform.
- Keep simulation code independent of Three.js, DOM and rendering detail.
- Save/load must preserve hierarchy, IDs, transforms, conditions and connections; tests must cover nested transform composition, detach/reattach, condition propagation, invalid parent/connection references and round-trips.
- Prove the model with one useful object (preferably the generator) containing at least two sections and removable internal components before generalising it to vehicles and buildings.
- A house/building must use the same hierarchy principles: building → room/structural section → wall/floor/roof/service assembly → studs, insulation, wiring, pipes and fixings.
- Do not expose a broad construction editor until this hierarchy is usable through a small, clear inspect/remove/replace workflow.

## 8. Rendering and performance contract

- Simulation state is rendered by client views; view objects are disposable and rebuildable.
- Keep the current voxel style, merged same-colour faces and smooth heightmap terrain.
- Create detail only when needed: distance tiers and close inspection should avoid generating micro-detail for distant objects.
- Mobile is the baseline performance target. Use measured budgets for draw calls, geometry, memory, frame time and loading; do not guess that a feature is cheap.
- Avoid per-frame allocations and rebuilding unchanged geometry.
- Quality settings may reduce view distance, props, shadows or detail, but must not change gameplay rules or world state.

## 9. Quality gates

Every milestone should pass the relevant gates:

- **Static:** TypeScript strict check and production build.
- **Rules:** unit tests for deterministic functions and validation.
- **State:** save/load round-trip and migration tests.
- **Integration:** at least one end-to-end gameplay slice using the real simulation.
- **Presentation:** desktop and real-device mobile checks, including portrait and landscape where relevant.
- **Performance:** measure on a representative phone before expanding visual or simulation complexity.
- **Regression:** existing movement, inspection, repair, vehicle handling, towing, touch controls and voxel rendering remain working.

Automated checks run in GitHub Actions for MakeDo changes. A green build does not replace real phone testing.

## 10. Development workflow and safety

- Work only inside `makedo/` and MakeDo-specific workflow files under `.github/workflows/`. Never modify `forgetools/`.
- Work on `feature/makedo-freeform-building` unless a new MakeDo feature branch is deliberately created.
- Make small commits with descriptive messages. Keep `NEXT.md` accurate after each milestone.
- Read the relevant code before changing it. Preserve working behaviour and avoid broad rewrites.
- Do not claim a build, test, phone check or deployment succeeded unless it was actually run and its result inspected.
- Do not merge to `main`, publish a release or deploy without explicit approval.
- Every milestone should leave the game in a runnable state and include a short plain-language test instruction.

## 11. Current implementation reality

The project already has a TypeScript/Three.js/Vite client, a simulation module, Rapier physics, player IDs, content-pack foundations, seeded world generation, profile/world serialisation and initial freeform assembly data structures.

Important gaps remain:
- A branch-level GitHub Actions validation workflow now runs dependency installation, TypeScript checks, eighteen pure assembly unit tests and a production build. Automated persistence adapter tests and broader simulation integration tests are still missing.
- Local IndexedDB persistence is implemented, but still needs real-browser and phone verification.
- Content packs cover only part of the intended game content and need stronger validation/version handling.
- Freeform assembly helpers are now wired into initial in-game creation, carrying, extension, unbolting, dismantling and rendering. Functional recognition is a first-pass heuristic and requires gameplay validation.
- Assembly recognition covers three first-pass construction types; operational workbench/jack/generator functions, resource/power networks, NPC settlement simulation and real networked multiplayer do not exist yet.

Do not describe these foundations as completed gameplay until they are implemented and tested.
