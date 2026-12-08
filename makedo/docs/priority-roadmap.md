# MakeDo — project review and priority flow

Updated 8 December 2026. This is the master delivery order for the project. It sits above individual system briefs and should be used to decide what to build next.

## Executive review

MakeDo has a useful playable prototype, a distinctive visual direction and a broad design identity. The foundations already support a lot of the intended direction: a simulation separate from rendering, player-keyed actions, content packs, split profile/world save structures, mobile controls, modular vehicles, salvage and hands-on repair.

The main risk is **breadth outrunning the playable game**. The design now describes a large persistent life-simulation world, but the current playable slice is still the junkland repair sandbox. The next milestone should connect existing mechanics into one satisfying, persistent gameplay loop before adding more world systems.

### Current state — do not confuse design with implementation

| Area | Current position | Assessment |
|---|---|---|
| World and atmosphere | Hand-built Yorkshire moor hollow, landmarks, terrain, NPCs | Playable foundation |
| Character and controls | Walking, running, inventory, notebook, inspect mode, mobile touch | Implemented first pass |
| Vehicles | Modular van and wrecks, driving, towing, repair faults | Strong prototype foundation |
| Salvage and loose objects | Salvage, grab, weld, bolt, stacking and basic physics | Implemented first pass |
| Freeform construction | Bolt/Weld cluster creation; carry/move; add pieces to nearest component; nested sections; drill-down inspection; safe component removal; compatible in-place replacement; bolt undo and weld cutting; welder-and-scrap component/section repair; workbench/jack/generator recognition | Hierarchy and first engineering actions implemented; operational functions and device QA remain |
| Crafting, fuel and power | Vehicle refuelling and timed fuel siphoning from wrecks into reusable cans are implemented, including partial-can retention; storage, generator power and charging remain planned | Partial first slice |
| NPCs and economy | Mags and Tomasz are present; trade, job and favour systems remain queued | Partial |
| Saving | IndexedDB world/profile snapshot, startup restore, 30-second autosave, manual save and failure feedback | Implemented; desktop/phone QA outstanding |
| Multiplayer | Player IDs and per-player simulation actions exist; no real networked shared world yet | Foundation only |
| Settlements and population | Detailed design, little or no gameplay implementation | Later milestone |
| Mobile performance | Touch UI and quality settings exist; real-device performance still needs testing | Needs validation |
| Build/test confidence | GitHub Actions passes TypeScript check, 39 construction tests, 9 fuel-transfer and inventory-validation tests and production build | Automated baseline verified; browser/device QA outstanding |

## Master priority flow

```mermaid
flowchart TD
    A["0. Baseline audit<br/>Install · type-check · build · test on phone"] --> B["1. Persistent foundations<br/>Autosave · manual save · load · versioning"]
    B --> C["2. Freeform building vertical slice<br/>Workbench · trolley jack · generator"]
    C --> D["3. Connected resource loop<br/>Salvage · store · craft tow rope · fuel"]
    D --> E["4. Repair and engineering loop<br/>Use jack · repair components · generate power"]
    E --> F["5. Social/economy loop<br/>Mags barter · goods/services/favours"]
    F --> G["6. First proper job<br/>Find Tomasz · tow · repair · resolve favour"]
    G --> H["7. Finish 0.1<br/>Onboarding · feedback · mobile QA · save/load QA"]
    H --> I["8. Expand the local world<br/>More discoverable sites · restoration opportunities"]
    I --> J["9. First settlement slice<br/>Claim land · shared build permissions · one resident"]
    J --> K["10. Multiplayer vertical slice<br/>Authoritative server · sync · reconnect · persistence"]
    K --> L["11. Shared world expansion<br/>Settlements · households · factions · regional systems"]
    L --> M["12. Long-term depth<br/>Community blueprints · invention · advanced detail · wider simulation"]
```

## Delivery phases and acceptance gates

### P0 — Establish a trustworthy baseline

**Automated baseline complete.** The MakeDo GitHub Actions workflow now installs dependencies, runs the TypeScript check, executes 39 construction tests and 9 fuel-transfer and inventory-validation tests, and creates a production build. All passed on the current feature branch.

Still required:
- Run the prototype on desktop and a real phone.
- Record load time, frame rate, memory/thermal behaviour where possible, and touch-control problems.
- Keep changes inside `makedo/`; work on the feature branch; do not merge or deploy without approval.

**Gate:** automated checks pass and the existing prototype launches and plays on desktop and phone. The real-device portion is not yet verified. Responsive work now listens to window, orientation and visual viewport changes, and adds safe-area-aware landscape and compact portrait layouts.

### P1 — Make progress persistent

**Implementation complete; device QA outstanding.** The client now uses an IndexedDB adapter outside the simulation. It stores one atomic world/profile snapshot, restores it on startup, autosaves every 30 seconds, saves when the page is hidden or closed, and offers a manual **Save now** control. Save/load feedback is visible, and automatic writes are blocked when stored data is unrecognised so it is not silently overwritten. Construction snapshots are validated as a collection before storage and again before simulation load. If a world fails validation, the game starts a fresh session but leaves the old snapshot untouched and blocks autosave; **Save now** is an explicit user choice to replace it. The storage envelope and simulation save are versioned.

Follow `docs/persistence-testing.md` to test new game, save, reload, autosave, content packs and failure behaviour on desktop and a real phone.

**Gate:** a player can leave and return without losing the van, parts, inventory, world changes or progress. Loading never duplicates entities. This gate is not yet passed until browser/device QA is complete.

### P2 — Complete freeform building as a real gameplay feature

The construction model now supports nested object → section/subassembly → component hierarchy while preserving older flat assemblies. Generator assemblies are automatically grouped into Power Unit, Engine, Alternator and Mounting Frame sections. Inspection drills into sections and individual components using touch or keyboard navigation, focuses the camera on the selected item, and reports structural generator condition based on component and section health plus rigid bolt/weld connectivity (cables and ropes do not count as structural fixings). Owned components can be removed back into the world at their original transforms. Compatible loose components can replace fitted parts in place while preserving component identity and connections. The welder can restore a damaged construction component or section by 25 percentage points per scrap bundle, with ownership and reach checked by the simulation. Removal refuses to silently split a remaining construction; players can undo bolted connections or cut welds from inspection (welder + scrap), which separates disconnected groups into distinct constructions or loose parts. New components attach to the nearest fitted component using composed section transforms. Save validation rejects missing parents, cycles and dangling component/connection references; old flat snapshots remain valid and are normalised on load. Thirty-nine pure tests now cover construction transforms, hierarchy, save validation, component removal topology and generator assessment. Still outstanding: connection/service repair, generator fuel and electrical operation, device save/reload QA, real phone playtesting and tuning against hands-on arrangements. Structural assessment is not a running-power simulation.

Build three functional creations from loose components:
- a workbench for repair/crafting;
- a trolley jack for lifting a vehicle;
- a generator for producing power.

Do not start with an enormous universal construction editor. Prove the shared physical assembly model with these useful creations first.

**Gate:** all three creations can be built, moved, used, dismantled and restored after reload. Their functions come from their components and connections, not hard-coded appearance alone.

### P3 — Connect the resource and engineering loop

Build a dependency chain, not isolated buttons:

1. Salvage useful parts and raw materials from wrecks and sites.
2. Carry, store and organise those materials.
3. Craft a tow rope from recovered straps at the workbench.
4. [x] Siphon fuel from wrecks into reusable cans and refuel the van (first playable slice implemented).
5. Run the generator on fuel and connect it to a battery through a cable.
6. Use the jack and workbench to enable deeper vehicle repair.

**Gate:** a player can obtain materials in the world and turn them into useful tools, power and repairs without debug shortcuts.

### P4 — Finish the first social and trade loop

Mags should offer contextual barter, not a shop with prices. Compare the actual goods, services and favours offered by each side; do not create universal conversion values or hidden currency.

Tomasz's job should then make the systems work together: locate him, diagnose the problem, discover that a jump-start is not enough, craft/use the tow equipment, bring him back, repair his vehicle and resolve the agreed exchange/favour.

**Gate:** the player completes a meaningful job whose solution uses exploration, diagnosis, salvage, construction/repair, driving and social exchange. The result persists.

### P5 — Finish 0.1 and validate it

Add a short onboarding path that teaches the controls and core interactions without a wall of instructions. Check clarity, interaction prompts, failure recovery, mobile layout and performance. Test the full loop from a clean save and from a reload.

**0.1 exit criteria:**
- the van can be made roadworthy through normal gameplay;
- at least three functional creations can be built from loose parts;
- fuel, power and crafting are connected;
- Mags's barter and Tomasz's job work;
- autosave and manual save work;
- the complete experience is playable on a real phone at an acceptable frame rate.

Do not call 0.1 complete until all of these are tested.

### P6 — Grow the local world before the whole region

Add a small number of meaningful locations and restoration opportunities around the moor. Each new location should introduce or deepen a system: an abandoned workshop, a damaged substation, a blocked road, a farm, a radio site or a small group of survivors.

Build one resident story as the first population slice: discover one survivor, solve a practical problem, earn trust, invite them to join, assign a useful role and persist their state. Expand into households and factions only after this works.

**Gate:** the player has reasons to leave the hollow and reasons to return; the first resident contributes visibly without becoming a disposable worker.

### P7 — Prove multiplayer technically before scaling settlements

Player IDs are useful groundwork, but they are not multiplayer networking. Before shared settlements or a large persistent world, build a tiny authoritative multiplayer test:

- two real clients connect to one authoritative simulation;
- players see each other and the same world changes;
- ownership and permissions are checked by the server;
- disconnect/reconnect restores the correct player and world state;
- saves do not duplicate or overwrite conflicting changes;
- basic latency and mobile-network behaviour are measured.

**Gate:** two separate devices can reliably share and change one small world. Only then scale into shared settlement building and population.

### P8 — Expand the simulation in dependency order

Once the core loop and multiplayer foundation are proven, expand:
1. shared plots, communal land and build permissions;
2. residents, households, needs, roles and settlement services;
3. power, water, food, sanitation, roads and logistics at settlement scale;
4. specialist knowledge, restoration projects and community invention;
5. factions, captivity/rescue, regional relationships and larger events;
6. deeper vehicle engineering, progressive micro-detail and wider world simulation.

Each system must connect to existing play and pass a small vertical-slice test before its scope expands.

## What to deliberately defer

These are good long-term ideas, but should not displace the current playable loop:

- full city/settlement simulation with many households;
- a large procedural region and complex world events;
- advanced faction warfare, combat and prisoner systems;
- public blueprint libraries and community invention networks;
- continuous micro-voxel detail across every object;
- broad manufacturing chains and every type of restored infrastructure;
- complex NPC schedules for distant settlements.

Keep their design notes, but do not build them ahead of the gates above.

## Cross-cutting rules for every phase

- **No-money economy:** no currency, cash prices, wages, rent, taxes, scrip or disguised spendable tokens. Use items/resources, services/skills, favours/obligations and status/reputation.
- **Mobile-first:** every new feature must be usable by touch and remain within the performance budget. PC and mobile share the same game rules.
- **One simulation:** gameplay rules live in the simulation, not in Three.js view code. Rendering displays state; it does not decide outcomes.
- **Data-driven content:** use content packs for tunable parts, recipes, faults, jobs and items where practical.
- **Persistence:** every meaningful player/world change must have a defined save owner and stable identity.
- **Multiplayer safety:** never trust client-side claims about ownership, inventory, building permissions or rewards.
- **Vertical slices:** make one complete, playable example before generalising a system.
- **Honest status:** mark a feature as designed, scaffolded, implemented or tested. These are different states.

## Immediate next task

Finish the P2 gameplay verification and save/reload round-trip for assemblies, then proceed to P3: connected resource storage, tow-rope crafting, generator operation and battery charging. Keep the outstanding P0/P1 real-device checks visible; do not merge or deploy merely to test.
