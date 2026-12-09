# MakeDo — Construction System: First Playable Slice

## Goal

Move MakeDo from salvage and workshop prototypes towards a world the player can physically modify. This slice introduces a small resource-costed construction catalogue and a complete place/dismantle lifecycle.

## Controls

| Control | Action |
|---|---|
| B | Enter or leave build mode |
| 1–4 | Select a construction piece |
| Z / C | Rotate by 45 degrees |
| P | Place the selected piece in front of the player |
| U | Repair the nearest damaged player-built piece (one unit of its material per 25 condition) |\n| X | Dismantle the nearest player-built piece |

Placement is snapped to a half-metre grid. It is rejected when outside world bounds, too close to the player, overlapping an existing solid block, or too close to a vehicle.

## Catalogue

| Piece | Cost | Dimensions (m) |
|---|---:|---:|
| Timber wall | 3 timber | 2.5 × 2.4 × 0.18 |
| Timber floor | 4 timber | 2.5 × 0.16 × 2.5 |
| Timber support | 1 timber | 0.18 × 2.4 × 0.18 |
| Salvaged metal panel | 3 scrap | 2.5 × 2.1 × 0.12 |

Dismantling returns 60% of the material cost, rounded down with a minimum refund of one unit.

## Persistence and simulation

- Player-built pieces are stored as ordinary world blocks with stable IDs.
- Existing world save snapshots already serialise world blocks, so construction survives automatic and named saves.
- Solid pieces are added to walking collision and Rapier vehicle collision at runtime.
- Timber floors are non-blocking so the player can walk over them.
- Construction rules are in `src/sim/construction.ts`; placement and dismantling operations are owned by `Sim`; rendering remains in the client.

## Known limitations / next steps

- Placement is currently projected a fixed distance in front of the player. A wireframe ghost shows the target piece in teal when valid and rust when blocked; cursor/raycast placement is next.
- Placement now uses a separating-axis test against rotated footprints, so rotated pieces are checked by their actual shape.
- Structural connections and ground support are simulated in a simplified deterministic graph. Load ratings, fasteners, welds, wiring and pipe simulation are still future work.
- Pieces are catalogue-level blocks; the next step is to add sections and individual part identities beneath each constructed object.
- Construction does not yet have multiplayer authority or synchronisation.

## Acceptance checks

- [x] Catalogue pieces have explicit dimensions, materials and costs.
- [x] Placement rejects world-boundary, player-clearance and obstruction cases.
- [x] Placement deducts the correct resource cost.
- [x] Dismantling removes the nearest player-built piece and refunds resources.
- [x] Constructed pieces are part of the saved world block list.
- [x] Runtime collision is added/removed for solid pieces.
- [x] Full rotated footprint collision validation.
- [x] Visual placement preview with valid/invalid state.
- [x] Structural attachment graph and support propagation from ground-contact foundations.
- [x] Persistent component condition, repair costs and support failure below 20% condition.
- [x] Logical subcomponent hierarchy with independent condition and material-specific repair rules.\n- [x] Close-range inspection readout for individual subcomponents.\n- [x] Targeted subcomponent selection and material-specific repair controls.\n- [x] Rendered sub-parts with per-component visual condition feedback.\n- [ ] Independently removable physics bodies and close-up 3D repair view.

## Structural engineering follow-on

Each player-built block now stores a condition value, a list of physical connections and a support state. Components start at 100 condition. The simulation exposes a damage operation for future impact, weather and wear systems; condition below 20 no longer transmits structural support. Press U in build mode to repair the nearest damaged component by 25 condition, consuming one unit of its original material. Repairing a failed support recalculates the connected structure. The attachment graph is rebuilt when a piece is placed or dismantled and when a saved world is loaded. Side-by-side pieces connect when their edges are within 0.24 m and their vertical spans overlap; stacked pieces connect when their footprints overlap and their vertical gap is at most 0.16 m. Support propagates from pieces whose base touches ground. Elevated pieces without a connection path to a foundation are marked unsupported. This is a first deterministic structural model; load ratings, material-specific strength, stress, weathering, automatic damage sources and collapse simulation are not implemented yet.

## Construction subcomponent model

Each catalogue piece now carries a typed, save-persistent list of repairable subcomponents. Timber walls contain a frame, cladding and fixings; floors contain joists, boards and fixings; posts contain the post and base fixing; salvaged panels contain the sheet and mounting brackets. Each subcomponent has its own 0–100 condition and repair material. The piece's overall condition is derived from the average of its subcomponents and remains the value used by the current support threshold.

The simulation exposes component-targeted damage and repair operations. Repairing a subcomponent restores 25 condition and consumes one unit of that subcomponent's material (for example, scrap fixings on a timber wall need scrap, not timber). In build mode, press F to inspect the nearest piece, N/M to cycle through its subcomponents, and L to repair the selected subcomponent. Targeted repair consumes one unit of that part's own material. Press U to repair all subcomponents of the nearest piece as a convenience action. The logical subcomponents are represented by separately rendered 3D meshes. In build mode, the currently selected part receives a bright cyan outline in the world; cycling with N/M moves the outline to the next/previous matching meshes, and a failed inspection or dismantle clears it. The meshes are not yet independent collision bodies.

## Physical subcomponent rendering

Player-built catalogue pieces are now assembled from separate Three.js meshes rather than one placeholder cuboid. Timber walls render frame uprights/plates, individual cladding boards and visible fixings; floors render joists, boards and fixings; posts render the post and base plate; scrap panels render the sheet, ribs and mounts. Each mesh carries the logical subcomponent ID and condition in its user data, creating a bridge between inspection/repair rules and the visible construction model. A subcomponent below 40% condition uses a worn material tint. The selected component outline is generated from its mesh edges and removed when selection changes.

These meshes are a first visual representation: they are not yet independently removable physics bodies, and there is no structural stress, load calculation, or collapse response. Collision remains at the parent construction-piece level.

## Removable and replaceable subcomponents

Selected subcomponents can now be removed and replaced in build mode. Press K to remove the selected part and recover one unit of its material; press J to replace a removed part, consuming one unit of that material and restoring the replacement to 100% condition. Removed parts are omitted from the 3D assembly and remain listed as REMOVED during inspection. The selected outline refreshes with the assembly.

The first structural-core rules are explicit: timber-wall frame, timber-floor joists, timber-post post, and scrap-panel sheet are required for the piece to count as structurally sound. Removing one marks the piece unsupported and stops it transmitting support through the construction graph. This is still a simplified structural abstraction; it does not yet recalculate physical forces or remove parent collision geometry. Non-core parts can be removed without changing the support graph.

## Structural instability and collapse

A player-built piece that loses structural support begins accumulating unsupported time. If it remains unsupported for three simulated seconds, it collapses: its solid collision body is removed, the world visual becomes a low debris pile, and it no longer transmits support. Regaining support before the threshold resets its instability timer. The timer and collapsed state are saved with the construction metadata, so loading a world does not silently restore a collapsed structure.

This is a first deterministic failure model, not a force or stress solver. It does not yet calculate load distribution, bend individual members, create salvageable debris items, or simulate falling parts.

## Component-level physical collision

Player-built structures no longer use one solid rectangular collision body for every part. Their Rapier bodies are assembled from the currently installed logical members, and the walking collision map uses the same member profiles.

- Timber walls have separate collision members for the frame and cladding. Removing cladding opens the wall face while the frame remains; removing the frame and cladding removes the wall's remaining solid collision.
- Timber posts collide through the installed support post, not the decorative base fixing.
- Scrap panels collide through the installed sheet and mounting rails.
- Floors remain non-blocking for ground-plane movement.

Replacing a component rebuilds both collision representations immediately. These are still simplified member volumes, not deformable or falling rigid bodies; a structure collapses through the existing support-loss timer rather than simulating individual beams falling.

## Structural joints and load paths

Geometric contact is no longer sufficient to connect two built pieces. Each assembly must retain its required load-transfer members and fixings before it can form a structural joint:

- Timber walls require the frame and fixings.
- Timber floors require the joists and fixings.
- Timber posts require the post and base fixing.
- Scrap panels require the sheet and mounting brackets.

If a required member is removed or falls below 20% condition, the affected piece stops transferring support through its joints. A suspended neighbour can become unsupported and enter the existing three-second collapse timer. Replacing or repairing the missing/failed member rebuilds the connection graph and can restore the load path before collapse.

This remains a deterministic connectivity model. It does not yet calculate bolt shear, weld strength, member bending, distributed loads, or connection capacities.

## Member-level structural joints

The attachment graph now records the actual component pairings at each geometric interface, rather than only recording that two whole blocks are adjacent. The derived `memberConnections` map identifies peer members (for example, `frame` to `frame`, and `fixings` to `fixings`; a wall-to-panel joint pairs frame/sheet and fixings/mounts).

A structural connection is admitted only when both a structural member pair and its fastener pair are installed and serviceable. Support propagation leaves an assembly through its structural core member, so the support path can be inspected at member level and failed or removed members no longer appear as connected.

The member graph is derived from the current geometry and component state and rebuilt when construction connections refresh; it is not an independently simulated beam/bolt solver. Current support propagation remains a connectivity approximation, not a calculation of load magnitude, bending, buckling, or joint strength.

## Joint types and condition ratings

Derived connections now carry a joint type, condition, gameplay strength rating and contact mode:

- **Nailed** — side connection between timber wall assemblies (base rating 60/100).
- **Bolted** — side connection between scrap-panel assemblies (75/100).
- **Bracketed** — mixed-material side connection (65/100).
- **Resting** — overlapping stacked bearing contact (35/100); transfers compression without requiring fasteners.

The rating is a deliberately simple gameplay value scaled by the weakest connected member's condition. It is not a real-world load capacity and is not yet used by a force or stress solver. Joint descriptions are derived from component condition and geometry, then exposed in the close-range construction inspection readout. This makes connection failures visible and gives future load, damage and repair systems a concrete joint-level data model.

## Joint strength affects structural stability

Joint strength is now part of the support calculation, not just inspection data. A joint with a gameplay rating of at least 20/100 can transfer support; a weaker joint remains physically connected and visible in inspection but no longer carries the structural load path. This creates an intermediate failure state between a healthy connection and a completely detached assembly.

The rating is the joint's base gameplay value scaled by the weakest connected member condition. For example, a resting joint has a base rating of 35; at 50% condition its rating rounds to 18 and it cannot carry support. Repairing the fastener/member condition can raise the joint above the threshold and restore support. Inspection labels each joint as load-bearing or below the load threshold.

This is a deterministic gameplay threshold, not a real structural load calculation. It does not yet account for the number of floors, mass, wind, bending moments, or forces acting on a connection.

## Accumulated load and joint overload

The support graph now builds a deterministic support forest from ground-contact assemblies and accumulates abstract load points from the upper branches down towards the ground. Current gameplay weights are 2 points for a timber wall, 3 for a timber floor, 1 for a timber post and 1 for a scrap panel.

Each joint compares the load carried by its dependent branch with its condition-adjusted strength rating. When demand exceeds capacity, the joint is marked overloaded and the dependent branch loses support; descendants of that branch also become unsupported. Removing excess construction or repairing the connection can restore the support path on the next graph refresh.

The inspection readout now shows capacity, load demand and overload state. These are gameplay units, not kilograms, newtons or certified structural capacities. The current solver uses a deterministic spanning forest and does not yet model alternate load sharing between multiple supports, bending, wind, impact forces or material-specific stress.


## Multiple foundation load sharing

The support calculation now recognises more than one stacked bearing support beneath a piece. Its accumulated gameplay load is shared evenly across available sound joints; if one joint reaches its rating, the remaining share is redistributed across the others. When the combined support capacity is insufficient, the dependent piece is marked unsupported and the joints are marked overloaded. This is still a simplified vertical bearing model: it does not calculate eccentric loading, beam bending, lateral bracing, or continuous force redistribution through complex frames.
