# Make Do: hierarchical freeform building and engineering

Status: implementation brief, updated 8 December 2026

Current code status: the nested object → section → component model is implemented for player-built assemblies. Bolt/Weld connect a deliberate cluster of up to six settled loose pieces; Grab carries a player-owned assembly as one object; Bolt/Weld can add a loose piece while carrying it; new parts connect to the nearest fitted component; Bolt can undo mechanical joints and the welder can cut welds with scrap, splitting disconnected groups; Salvage dismantles an assembly. Generator assemblies are grouped into Power Unit, Engine, Alternator and Mounting Frame sections. Inspection supports section and component drill-down, camera focus, keyboard/touch navigation, effective condition display, component removal, bolt undo, compatible in-place component replacement and welder-and-scrap repair of damaged components and sections. Generator assessment checks component condition and rigid bolt/weld connectivity; it does not yet simulate fuel, wiring or power output. Save validation rejects broken section trees and dangling references while legacy flat assemblies remain loadable. Thirty-nine pure tests cover transforms, hierarchy, save validation, topology, component removal and generator assessment. GitHub Actions passes type-check, tests and production build. Browser save/reload, actual phone usability and end-to-end playtesting remain unverified.
Scope: `makedo/` only. This is the next 0.1 milestone.

## Player-facing goal

The player should be able to turn scavenged objects into useful workshop equipment without selecting a fixed recipe or a pre-made building shape. Grab moves objects; Bolt and Weld connect them. The simulation recognises a construction by its physical arrangement, not by a named blueprint.

The first three useful outcomes are:

- **Workbench:** a stable, mostly level top at roughly waist height, supported by legs or a frame. Recognition is implemented; using it for repair and crafting is part of the resource/engineering milestone.
- **Trolley jack:** a stable wheeled or footed base with a lifting screw/column. Recognition is implemented; physically lifting a vehicle is a later engineering task.
- **Generator frame:** a stable base carrying a recovered engine and alternator. Recognition and salvage inputs are implemented; producing power is part of the next milestone.

## Design rules

1. **Parts remain real objects.** A construction is a group of salvaged components with relative positions and rotations, not a single magic furniture item.
2. **Connections matter.** Bolt and Weld create explicit links between two components. A loose pile is not a construction.
3. **No shape policing.** Several arrangements can satisfy the same function. Classification uses tolerances and support/connectivity checks, not exact coordinates.
4. **Readable feedback.** Show what the player is connecting, whether the connection is valid, and what a recognised assembly can do.
5. **Physical consequences.** A connected assembly moves as one object. Components cannot be independently grabbed until their connection is undone.
6. **Deterministic simulation.** Placement, connection, classification and state changes happen in the sim, not in Three.js. Every action is attributable to a player ID.
7. **Save-safe.** Assemblies and their connections belong in the world save and survive save/load round-trips.
8. **Mobile-first input.** The same actions must be usable with touch controls; no mouse-only building workflow.

## Suggested implementation sequence

### A. Assembly data model
- Add stable assembly and component IDs.
- Store component type, relative transform, and connection records.
- Keep loose pieces as loose pieces; moving a component into an assembly removes its loose-piece record.
- Add build state to the world save and reconstruct it when loading.
- Keep the representation independent of rendering.

### B. Build interaction
- Grab a loose part and position it against an existing assembly, or select two nearby loose parts.
- Bolt creates a removable mechanical connection; Weld creates a permanent connection for the first pass.
- Validate reach, ownership, component compatibility, and whether the player has the required tool/material.
- Provide a clear undo path: salvage can remove a connection or detach a component before dismantling the whole assembly.

### C. Physical behaviour and rendering
- Connected components preserve their relative transforms and move as a unit.
- Render each component using its existing item model, retaining the voxel look.
- Add visible bolts, brackets, weld beads and a subtle placement/connection preview.
- Avoid turning the whole assembly into one crude cube or a generic placeholder mesh.

### D. Function recognition
- Classify only connected, stable assemblies.
- Workbench: level top + sufficient support points + usable surface area.
- Trolley jack: base + lifting element with a sensible vertical arrangement.
- Generator frame: stable base + engine + alternator.
- Classification should be recalculated when components or connections change.
- A recognised function should be shown in-world and in the interaction prompt.

### E. First-pass acceptance tests
- Join two or more settled pieces with Bolt and see a visible, persistent connection.
- Join pieces with Weld and see a visibly different, non-removable connection.
- Pick up and move an assembly without its parts separating.
- Add a loose part to a carried assembly.
- Undo a bolted joint and verify disconnected groups separate correctly; welded constructions require dismantling.
- Build at least one valid workbench from more than one arrangement.
- Build a trolley jack and generator frame from salvaged components.
- Invalid or unstable arrangements do not become usable stations.
- Save, reload, and verify every component, connection, transform and recognised function is unchanged. (Not yet verified in a live browser.)
- Verify a second player cannot modify an assembly they do not own.
- Verify keyboard, mouse and touch can complete the same basic workflow.

## Guardrails

- Do not replace the existing repair, salvage, loose-piece physics, vehicle, or voxel systems.
- Do not add a fixed recipe menu as the main building mechanic.
- Do not make every loose item connect automatically; the player must deliberately position and connect it.
- Do not implement generator power, charging, crafting, or vehicle lifting in this milestone. The first pass recognises the equipment; the next milestones make it operational.
- Keep performance suitable for phones: update only changed assemblies and avoid rebuilding every component every frame.


## Hierarchical object model — implemented foundation and remaining scope

The original flat assembly list was the first interaction prototype. The object → section → component hierarchy described here is now implemented for constructions. Older flat assemblies are treated as root-level components and remain compatible with existing saves. This is the foundation, not the complete final object model: nested sections are supported, but detachable section subassemblies, deep internal engine parts, vehicle/building reuse and micro-detail simulation remain future work.

### Object structure

Use a single nested model:

- **Object root:** complete generator, engine, vehicle, building, workshop or other constructed object.
- **Sections:** independently meaningful systems or structural groups. A generator may contain an engine section, alternator section, fuel system and control panel.
- **Components:** the actual functional pieces inside a section. An engine may contain a crankshaft, pistons, cylinder head, bearings, starter, alternator drive and wiring.
- **Micro-detail:** close visual/material detail, with only selected features promoted to individually simulated components when their state matters.

Components and sections have stable IDs, parent membership, local transforms and condition. Components retain their own definitions and typed connections. Sections can be opened for inspection; components can be removed while preserving their world position and orientation. Bolt undo splits disconnected groups into distinct constructions or loose parts. Detaching an entire section as a unit and reattaching sections are not implemented yet.

### Functional and damage relationships

- Components have their own condition and relevant state.
- Sections derive operational state from their required components and connections.
- The parent object derives its capabilities from its sections.
- Damage propagates only along defined dependencies. A failed alternator affects charging/electrical output; it should not arbitrarily damage the engine.
- Connections describe real relationships: structural, bolted, welded, hinged, rotational/axle, electrical, fluid or flexible.
- A disconnected wire, seized bearing, leaking hose or damaged contact must have a distinct consequence where that detail is represented.

### Progressive inspection

The player can move between world view, object inspection, section inspection and component inspection. Deeper inspection reveals more of the same object, not a duplicate. Current controls support touch/click drill-down and keyboard navigation; the camera focuses on the selected section or component. Component inspection lists its connections and permits bolt undo or weld cutting (selected buzz-box welder + one scrap bundle). Current actions include inspect, remove, replace a fitted item with a compatible loose part using the selected bolt tool and a socket set (preserving identity and bolted connections; welded/service connections must first be disconnected), undo a bolted connection, cut a weld and repair a damaged material/part/module component or section with a welder and scrap (25 percentage points per bundle). The simulation validates ownership, reach and condition changes. Testing, reconnecting typed services and micro-detail remain future work.

### Visual detail versus simulation detail

Voxel/micro-voxel geometry supplies the appearance and material surface. It is not the mechanical data model. Do not create a simulated entity for every visible voxel. Generate fine visual detail on demand for the currently inspected area; keep functional parts, damage sites and meaningful fasteners as explicit components only when they need gameplay behaviour.

### First proof: a serviceable generator

**Structural inspection foundation implemented:**
1. The complete generator is one persistent assembly.
2. It contains separately inspectable Power Unit, Engine, Alternator and Mounting Frame sections.
3. Existing engine, alternator and frame components retain stable IDs and nested local transforms.
4. The player can inspect a section/component, remove a component while preserving its placement, and undo bolted connections.
5. Structural assessment responds to component/section condition and requires rigid bolt/weld connectivity.
6. Save validation checks the hierarchy and legacy flat assemblies remain compatible.

**Still required before calling the generator operational:**
- Add fuel and control/electrical sections with real components and state.
- Add internal engine/alternator parts only where their condition changes gameplay.
- Implement repair, replacement and service reconnection.
- Connect fuel consumption, mechanical operation, electrical output and battery charging.
- Verify full save/reload on desktop and phone.

This proof precedes a general-purpose construction UI. Once the generator loop works, apply the same model to a vehicle engine and then structural building sections (house → rooms → wall/floor/roof/service assemblies → framing, insulation, wiring and pipes).

