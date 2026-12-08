# Make Do: freeform building, first pass

Status: implementation brief, updated 8 December 2026

Current code status: assembly/component/connection data is saved with the world. Bolt/Weld connect a deliberate cluster of up to six settled loose pieces; Grab carries a player-owned assembly as one object; Bolt/Weld can add a loose piece while carrying it; Bolt can undo mechanical joints and split disconnected groups; Salvage dismantles an assembly. Component pitch/roll and visible joints render with the assembly. Basic physical recognition covers a workbench, trolley jack and generator frame; wreck engines and alternators can now be salvaged. Eighteen pure unit tests cover construction helpers, spatial clustering, orientation and recognition. This is an implementation slice, not yet a verified playable milestone: full in-game interaction, save/reload round-trip, mobile usability and function-specific gameplay still require validation.  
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
