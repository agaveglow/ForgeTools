# Community invention and shared creations

## Purpose

MakeDo should be expandable through player creativity. Players should be able to invent useful, unusual or personal creations without waiting for developers to add every possible vehicle, machine or building.

The game provides the world, component library, simulation rules and safety boundaries. Players combine those systems into things the developers may never have specifically designed.

## Two kinds of creation

### 1. Player-built designs

Players assemble creations from existing game components:

- Vehicles, trailers and recovery equipment.
- Machinery, generators and workshop equipment.
- Buildings, furniture, tools and decorative objects.
- Unusual combinations that emerge from the shared construction system.

These are physical builds, not arbitrary spawned rewards. The player must obtain the parts, materials, skills and facilities needed to construct them. A blueprint describes the design; it does not grant the finished object or its resources.

### 2. New content types

A genuinely new engine type, material, component behaviour or gameplay mechanic is different from a new arrangement of existing parts. It may require new data, art, simulation rules or code.

New content types must use supported content-pack interfaces and pass validation. They may require creator-tool support, moderation or developer approval before they can enter public shared worlds. Never execute arbitrary player-supplied code on a multiplayer server.

## Blueprint sharing

Blueprint visibility has three levels:

- **Private:** only the creator can access it.
- **Shared:** available to selected friends, groups or settlement members.
- **Public:** discoverable by the wider community through an in-game library.

A blueprint records its component requirements, connections, dimensions, version and creator attribution. It should also record the required content-pack versions.

Sharing a blueprint makes the design available; it does not automatically place the creation in every world. Each player or settlement must build it using its own resources and permissions.

Players may create variations of another design. Preserve attribution and distinguish an original from a derivative where practical.

## Assisted invention

A future creation assistant may let a player describe an idea in ordinary language, for example: "a compact electric delivery trike with a rear cargo bed".

The assistant should:
1. Search existing components and blueprints first.
2. Propose a design assembled from supported parts.
3. Explain missing parts, skills, materials and facilities.
4. Produce an editable blueprint for the player to inspect and build.
5. Identify when the request needs genuinely new game content rather than a new arrangement of existing parts.

The assistant must not silently create an unbuildable or privileged object. Generated designs go through the same validation and permissions as hand-built designs.

## Freedom and fair play

Do not automatically penalise earnings, progression or achievements merely because a player uses a community blueprint. A legitimate design should be part of the normal game.

Balance should primarily emerge from the simulation: weight, power, gearing, traction, braking, durability, fuel use, maintenance, material cost and skill requirements. An unusually powerful creation should have meaningful trade-offs where appropriate.

Classify creations by what they contain and how they behave, not simply by who made them:

- **Standard:** uses supported components and normal simulation rules.
- **Experimental:** uses permitted but unusual or unverified combinations; some regulated contracts or competitive events may set additional requirements.
- **Unverified / sandbox-only:** relies on altered rules or content that the shared-world server cannot validate.

These labels are not a judgement of creativity. They communicate compatibility and help worlds choose their own rules.

## World types

Use the same underlying construction and simulation systems across different world types:

- **Shared worlds:** normal progression, community blueprints and server-validated builds.
- **Private worlds:** configurable rules and broader experimentation.
- **Creative worlds:** unrestricted resources and relaxed building constraints for invention and testing.

A blueprint may be transferred between world types, but the destination world validates it against its own available content and rules. A creative-mode build must not carry privileged resources or altered state into a normal shared economy.

## Multiplayer protection

Shared-world clients request actions; the authoritative host/server validates and applies them. Important checks include:

- Ownership, plot permissions and settlement roles.
- Component compatibility, connection validity and build limits.
- Resource costs and inventory changes.
- Vehicle movement, physics bounds and collision outcomes.
- Trade, rewards, contracts and achievement conditions.
- Rate limits and protection against duplicate or replayed actions.

Keep an attributable audit history for important transactions and world changes. Provide backups and recovery tools for settlement owners or administrators. Detection should focus on invalid actions and harmful effects, not on whether a design is unusual.

The system should assume that some clients will be modified. Do not trust client-reported inventory, currency, rewards, ownership or physics outcomes. A modified client should not be able to rewrite the shared world simply by changing local files.

## Community discovery

A future in-game creation library can support search, categories, previews, ratings, version history, creator attribution and reporting. Players can publish improvements and variations. Moderation and visibility controls are required before public sharing scales.

Community popularity should not be the only quality signal: useful, accessible and specialised designs should remain discoverable.

## Implementation stages

1. Make sure the shared assembly system can save, load and validate component-based creations.
2. Save and load a player's own vehicle and machinery designs as blueprints.
3. Allow blueprint sharing between players in one test world, with attribution and permission checks.
4. Add a simple public library with versioning and reporting.
5. Add assisted blueprint creation using existing components.
6. Define a safe, versioned extension process for genuinely new content types and content packs.
7. Expand server-side validation, audit history, moderation and recovery before large public worlds.

## Design rule

**The game should make room for things the developers did not explicitly design, while protecting the shared world from actions it cannot validate.**

Creativity is not a cheat. The game should understand the creation, simulate its consequences and protect other players' ownership and experience.
