# World map presets

MakeDo currently offers two starter presets. Both use the same simulation, inventory, vehicle, salvage, construction and workshop systems, and both now include contextual NPC conversations and the core CCTV network-device family. A world is generated from a map preset and integer seed; both values are retained in the save.

## Garage Street, Graft

- The original authored stone market town.
- Includes the market, café, parts shop, rival garage, player yard and wreck field.
- Includes named NPCs Ada, Ray, Nell, Wilf and Tomasz, each with an initial authored conversation.
- Best for the current town-and-settlement gameplay loop.

## Moorland Service Depot

- An isolated service depot on open moorland.
- Includes a damaged workshop shell, external work area, old relay compound, abandoned vehicle yard and access road.
- Uses the same starting box-van, wreck recovery, workshop stations and salvage systems.
- Includes a recoverable network video recorder, a powered eight-port wireless-bridge switch, a nearby camera, Ethernet cable salvage, a relay technician and a depot mechanic.
- The relay compound provides a small CCTV/networking scenario distinct from the Graft yard.

## Seed behaviour

The same preset and seed reproduce the same authored layout and seeded object condition/component variants. Different seeds vary seeded dressing and recoverable-object condition; they do not yet create a wholly different procedural landscape.

## Adding another preset

1. Add a builder under `src/sim/world/` that returns a complete `World`.
2. Include a stable `mapId` and a useful `name`.
3. Provide the core gameplay stations, player vehicle, wrecks, salvage, bounds and spawn.
4. Route the new ID through `src/sim/world/generate.ts`.
5. Extend `WorldMapId` and save validation/migration in `src/sim/types.ts` and `src/sim/save.ts`.
6. Add deterministic generation tests in `scripts/test-world-maps.mjs`.

Do not change or remove existing map IDs once saves have been created against them. Regional provenance is opt-in for destructive operations: player construction is detected from its construction state or `player-build:` ID; authored map geometry and unclassified legacy blocks/ground are preserved by default. A procedural map builder must set `regionalProvenance: 'generated'` on each regenerable block or ground cell. `regionalProvenance: 'protected'` is an explicit hard-protection marker. This avoids treating old hand-authored scenery as disposable while the maps are migrated.
