# Make Do: progressive detail and micro-voxel inspection

## Direction

Make Do should reward looking closely. Zooming the camera or physically walking towards an object must reveal finer geometry and meaningful construction detail, rather than simply enlarging the same low-detail model. The visual language remains fine 3D pixel art: small, crisp voxel-like cubes, with smooth natural terrain.

This is a foundational world and interaction feature, not a one-off engine close-up.

## Four levels of detail

### 1. World scale
- Readable silhouettes and material blocks for distant objects.
- Efficient coarse voxel meshes and simplified internal structure.
- The whole object remains recognisable at normal exploration distance.

### 2. Close range
- As the player approaches, or the camera zooms in, smaller voxels and additional surface geometry become visible.
- Reveal seams, panels, fasteners, hoses, cables, handles, damage, labels and access points.
- Detail should be spatially consistent: walking closer and zooming in show the same underlying object, not two unrelated models.

### 3. Component inspection
- Select a meaningful assembly or access panel: engine, wheel, brake assembly, dashboard, battery, alternator, gearbox, etc.
- Frame the selected component and allow orbit, zoom and pan.
- Remove or open surrounding panels where appropriate, without deleting them.
- Components are separate, persistent objects with their own condition, connections and identity.
- The player can undo fixings, disconnect cables/hoses, and pull a component out. The removed component becomes a physical object that can be carried, placed on a bench, repaired, traded or fitted elsewhere.

### 4. Micro inspection
- A further zoom tier reveals small functional parts: pistons, crankshaft, bearings, gears, terminals, contacts, springs, threads, seals and individual fasteners.
- These must be actual component data and geometry where gameplay uses them, not just decorative pixels.
- Use finer voxel resolution for the selected part and nearby context. Do not render every tiny detail across the whole world.
- Micro-detail interactions should be reserved for meaningful repair, diagnosis, customisation and fabrication. Avoid turning every routine action into a tedious click sequence.

## Object construction model

Use a hierarchy:

- **Object**: the complete vehicle, machine, appliance or structure.
- **Assembly**: a removable functional section, such as an engine or front suspension.
- **Component**: a real part within an assembly, such as an alternator, starter motor or cylinder head.
- **Subcomponent**: a finer functional part, introduced only where the gameplay needs it.
- **Connection**: bolts, welds, clips, electrical connectors, hoses, belts or other relationships between parts.

Every detachable item needs a stable ID, parent/assembly relationship, transform, condition/state and connection records. Removing a parent assembly must preserve its child components and their relative positions. Detaching a component should create a world-space object or a child assembly, not a visual copy.

## Detail transitions

- Use camera distance and projected on-screen size together; camera zoom alone is not enough because the player can physically walk closer.
- Transition between detail tiers with hysteresis so detail does not flicker at a threshold.
- Build/cache finer meshes only for nearby or selected objects. Release or downgrade distant detail.
- Keep collision and simulation geometry simpler than visual geometry.
- Keep the smooth rolling terrain; the micro-voxel treatment applies to objects and components, not Minecraft-style ground.
- Preserve the existing mobile quality settings. Lower tiers can use coarser voxels and fewer micro-details on weaker devices.
- Inspect mode should become a focused work surface: orbit, zoom and pan; select a part; expose/remove covers; detach; rotate the removed part; inspect its subcomponents.

## First practical vertical slice

Use the van engine as the proving ground, but build reusable systems rather than a bespoke engine animation:

1. Give the engine a component hierarchy with at least engine block, cylinder head/cover, alternator, starter, battery connections and visible hoses/belts.
2. Make the engine assembly selectable from the van.
3. Let the player open/remove one cover or connected section, preserving it as an object.
4. Allow the detached section to be rotated and inspected on a workbench or in the inspection view.
5. Add one meaningful internal detail interaction (for example, inspect a belt or electrical terminal) with persistent condition/state.
6. Ensure save/load preserves IDs, transforms, connections and condition.

The first slice does not need a physically simulated piston-by-piston engine. It must prove that nested components are real, detachable, inspectable and saveable.

## Acceptance checks

- Walking towards an object reveals more detail without a sudden unrelated model swap.
- Zooming in reveals the same detail tiers as approaching it.
- A selected engine can be inspected independently of the van body.
- Detaching a section leaves a real object that can be moved and reattached.
- Its internal components remain present and correctly positioned.
- Bolt, weld, hose and electrical connections have distinct removal/repair behaviour where implemented.
- Save/reload preserves the complete hierarchy.
- Distant objects do not pay the cost of micro-detail rendering.
- Touch users can orbit, zoom and select parts with usable tap targets.
