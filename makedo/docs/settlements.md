# MakeDo: shared settlements and city building

Status: architecture and implementation plan, 8 December 2026  
Scope: `makedo/` only. Design is agreed; implementation is staged.  
Confirmed direction: **shared settlements + structured Build mode + freeform Custom mode**.

## 1. Player-facing vision

MakeDo is a shared-world life simulation in which players help establish and grow persistent settlements. A settlement is more than a collection of player bases: it is a place with land, streets, buildings, utilities, residents, businesses, services, resources and a shared history.

Players can build in two complementary ways:

- **Build mode** is the accessible, structured route: choose a building element, position it with grid or surface snapping, rotate it, preview the result and construct it using materials.
- **Custom mode** is the hands-on sandbox route: place individual components freely, rotate them, connect them with bolts or welds and make improvised structures, furniture and machinery.

Both modes create persistent objects in the same world. A structured wall and a wall improvised from salvaged panels must be usable by the same settlement systems: ownership, permissions, condition, collision, materials, saving, utilities and interaction.

The first experience should stay small: one existing playable area, one communal hub or worksite, a few claimable plots and a small number of meaningful structures. Do not attempt a complete city simulator in one milestone.

## 2. Design principles

1. **Shared by default:** the settlement belongs to its community, not to a single-player instance. Personal plots and businesses exist within that shared place.
2. **Personal agency:** players retain meaningful control over their own plot, buildings, stock and business.
3. **Two modes, one world:** Build and Custom are different authoring tools, not separate object systems.
4. **Useful before decorative:** buildings should provide shelter, storage, production, trade, housing or infrastructure.
5. **Readable ownership:** before editing, players can tell who owns an asset and whether they have permission.
6. **Safe collaboration:** permissions and server validation prevent accidental or unauthorised demolition, transfer or modification.
7. **Emergent growth:** settlement development follows residents' needs, services, jobs, safety, utilities and trade rather than a single arbitrary level.
8. **Mobile-first:** every essential action works with touch; previews and menus remain readable on small screens.
9. **Performance by distance:** distant buildings use cheap representations; nearby and selected objects reveal more detail.
10. **Incremental simulation:** start with a few deterministic rules and deepen them without replacing the world model.

## 3. World and ownership model

Use a hierarchy with stable IDs:

```
World
└── Settlement
    ├── Shared land / public areas
    ├── Districts (later)
    ├── Parcels
    │   ├── rights and permissions
    │   └── Buildings
    │       ├── structured elements
    │       └── custom assemblies
    ├── Utilities and networks
    ├── Businesses and services
    └── Residents and community records
```

### Settlement

A settlement record should eventually contain:

- stable settlement ID and world ID;
- display name and generated identity;
- boundary or region reference;
- founding and development history;
- member/group references;
- shared storage and shared-resource policy;
- public infrastructure references;
- settlement-level permissions and governance settings;
- derived service, housing, utility and reputation summaries.

Avoid storing large derived statistics as authoritative values if they can be recalculated from buildings, residents and networks.

### Parcels and land rights

Land is divided into parcels, but not every parcel needs a visible fence. A parcel has:

- stable ID and settlement ID;
- polygon or terrain-region reference;
- rights holder: settlement, player, group or business;
- permitted use (residential, commercial, industrial, agricultural, public or unrestricted);
- access policy and build permissions;
- optional lease, upkeep or contribution obligations paid through agreed goods, labour, services or community work; never currency.

A parcel is a rights and planning boundary, not necessarily a physical object. Roads, paths, squares, riverbanks and other public spaces can be settlement-owned shared land.

### Ownership and permissions

Keep **asset ownership** separate from **permission to act**. A player may have permission to build on communal land without owning that land. A business may own its machines while leasing the building it occupies.

Initial permission roles:

| Role | Typical rights |
| --- | --- |
| Visitor | Enter public areas and use explicitly public facilities |
| Resident | Use shared services; request or claim an available plot |
| Builder | Place and modify assets in assigned work areas |
| Plot holder | Full control over their plot within settlement rules |
| Steward | Manage shared land, approve projects and maintain common assets |
| Settlement administrator | Manage membership, roles, policies and settlement settings |

The first playable version can use a simpler owner + allowed-player list, but the data model should not assume every settlement has one all-powerful owner.

Every mutating action must be checked by the authoritative simulation/server. Client-side UI permission checks are helpful feedback, not security.

## 4. Unified construction model

### Shared building representation

Represent a constructed object independently of the way it was placed. A building is a container for elements and functional attachments; it should not be one giant mesh.

A future data shape could include:

- `Building`: ID, settlement ID, parcel ID, owner/rights holder, transform, revision, condition, elements and functional tags.
- `BuildingElement`: ID, content definition, local transform, material/finish, condition and optional connection references.
- `BuildConnection`: IDs of connected elements, connection method and state.
- `Assembly`: the existing freeform component/connection concept, attached to a building or placed as a standalone world assembly.
- `BuildingFunction`: derived or validated roles such as shelter, workshop, shop, storage, home or public service.

Do not duplicate component transforms or connection data in multiple competing structures. Reuse the existing `BuildAssembly`, `BuildComponent` and `BuildConnection` foundations where suitable, and extend them only when a real requirement appears.

### Build mode: structured construction

Build mode should provide:

1. Select a category or element (foundation, floor, wall, opening, roof, stairs, door, window, fence, path, utility).
2. Show a transparent placement preview and material cost.
3. Snap to a grid, existing element, surface or connector.
4. Rotate and adjust height; allow snapping to be toggled where appropriate.
5. Validate terrain, collision, parcel rights, access and required support.
6. Confirm construction and consume materials.
7. Allow upgrades, repairs, replacement and demolition subject to permissions.

The grid is a placement aid, not a rule that every building must look identical. Support free rotation and non-grid placement for suitable objects.

### Custom mode: freeform construction

Custom mode builds on the current freeform assembly system:

- Grab, place, rotate and align individual components.
- Bolt or weld components together.
- Show clear previews for connection targets and invalid actions.
- Move connected groups as a unit.
- Detach bolted parts; cutting or dismantling is needed for welded parts.
- Preserve each component's identity, condition and material.
- Allow a custom assembly to be used as a functional object only when it passes validation.

Custom construction must not bypass parcel permissions, collision rules, material requirements or server authority.

### Functional classification

Recognise what a construction can do from its elements, connections and state. Avoid classifying by exact visual shape or by a manually selected label alone.

Examples:

- Workbench: supported, usable work surface at a practical height.
- Shelter: enclosed or sufficiently covered space with safe access.
- Storage: container with capacity and access rules.
- Workshop: suitable workbench/stations plus required access and utilities.
- Shop: service counter or interaction point, stock and a business record.
- Home: habitable space with basic needs met.
- Generator: engine/alternator assembly with fuel and valid electrical output.

A player can choose intended use as a hint, but the simulation validates whether the construction actually supports it.

## 5. Settlement simulation

Implement these systems as separate, small services that consume world state and emit deterministic changes.

### Infrastructure and utilities

Start with power, then add water and communications:

- **Power:** generators, batteries, wires, switches, connectors and consumers. Track supply, demand, fuel and outages.
- **Water:** wells, tanks, pumps, pipes and consumers. Begin with local supply and storage.
- **Communications:** radio/network equipment and coverage; later supports business systems, security and remote services.
- **Access:** roads, paths, bridges and gates affect movement and deliveries.

Do not simulate electrical current or fluid dynamics at component-level physics initially. Use graph networks: nodes are sources, consumers and connectors; edges are links with capacity/state. Recalculate only affected networks after a change.

### Residents and NPCs

Residents should have simple needs and useful roles, not expensive full-life simulation from day one.

Initial needs can include housing, food, water, safety, work and access to services. Their arrival and retention should depend on whether the settlement can support them. NPCs can fill essential gaps, while player-run businesses can offer more reliable service, better quality or specialisation.

### Businesses and economy

A business is an entity operating from a building or parcel, not simply a building type. It references:

- owner or operator group;
- premises and access;
- stock, inputs and outputs;
- staff or NPC roles;
- services and recipes;
- reputation, operating state and accounts.

This allows a workshop to change operator or purpose without rebuilding its physical structure. Settlement projects can request materials and labour, creating demand for player businesses.

### Settlement development

Avoid a single XP-style town level as the main progression system. Show practical indicators instead:

- available and occupied housing;
- food and water supply;
- power generation and demand;
- active businesses and services;
- jobs and resident activity;
- public safety and building condition;
- trade activity and reputation.

Milestones can unlock new building categories, services, NPC arrivals or regional access when the relevant conditions are met.

## 6. Multiplayer and persistence

The shared settlement is part of the authoritative world save. The server owns the truth for:

- parcel and asset ownership;
- permissions and membership;
- placement and construction validation;
- material consumption;
- building revisions and condition;
- utility networks and business state;
- resident changes and settlement milestones.

Clients send intent-based actions (for example, request placement, connect components, demolish element, claim parcel). The server validates the actor, permissions, distance, resources, collision and game rules, then commits the result and broadcasts the accepted change.

Use stable IDs and revisions so two players cannot silently overwrite one another's edits. A stale edit should be rejected or reconciled with a clear message.

Persistence should distinguish:
- world/settlement state (shared);
- player profile (skills, identity, personal progression);
- business records where ownership and operation need independent lifecycle.

The current prototype's split profile/world saves are a useful foundation. Add migrations/versioning before settlement saves become substantial. Never rely on the client to decide who owns a building or how many materials were consumed.

## 7. Mobile-first interaction and performance

### Touch-first controls

- Large, contextual actions for place, rotate, snap, confirm, cancel and demolish.
- Two-finger camera movement should not conflict with object manipulation.
- A compact build palette with searchable categories and favourites.
- Clear selected-object outlines and simple placement validity states.
- Avoid requiring precise mouse dragging or keyboard shortcuts.

### Rendering

- Keep distant buildings as merged/coarse meshes.
- Reveal individual elements and surface detail near the player.
- Generate/calculate collision only for relevant nearby structures.
- Cache unchanged building meshes; rebuild only changed elements or affected sections.
- Use instancing or batching for repeated structured elements.
- Keep decorative detail separate from gameplay-critical component data.
- Expose settlement density and view distance to graphics quality settings.

The same simulation and world data must be used on phone and PC. Quality settings may alter rendering detail, not building rules or ownership.

## 8. Implementation plan

Build a vertical slice in stages. Each stage should be playable and testable before expanding scope.

### Stage 0 — Architecture and compatibility (design locked)

- Record shared ownership and both building modes as the agreed direction.
- Keep the current hollow prototype and freeform assembly foundations.
- Define the common building/parcel/settlement concepts without prematurely implementing every field.
- Keep all work within `makedo/` and the active feature branch.

**Acceptance:** existing world and assembly save formats remain readable; no replacement of the voxel renderer or current repair loop.

### Stage 1 — One shared settlement, minimal data

- Add a settlement record and stable ID to the generated world.
- Add a small number of parcels: one public/shared area and a few claimable work plots.
- Add parcel rights and a minimal permission check.
- Give the current player a valid starting work plot while retaining shared public space.
- Show parcel boundaries/ownership in a simple debug or in-world overlay.

**Acceptance:** two simulated players can exist in the same settlement; one can claim an available plot; neither can claim or edit another player's restricted plot.

### Stage 2 — Structured Build mode

- Add a small modular content set: foundation/floor, wall, doorway, roof, work surface and storage.
- Implement preview, rotation, snapping, placement validation and material costs.
- Persist placed elements with stable IDs and transforms.
- Make the first structure usable as shelter or workshop space.

**Acceptance:** a player can build a small enclosed workshop on their plot, save/reload it, and see the same structure and materials afterwards.

### Stage 3 — Custom mode integration

- Connect the existing assembly helpers to Grab, Bolt and Weld interactions.
- Place custom assemblies on parcels and enforce the same rights and costs.
- Support move-as-a-unit, detach, dismantle and persistence.
- Allow at least one custom assembly to function as a station.

**Acceptance:** a structured workbench and an improvised custom workbench can both be used by the same work interaction system.

### Stage 4 — Shared settlement projects

- Add a shared project board or contribution point.
- Allow authorised residents to contribute materials to a public build.
- Add a simple steward/administrator approval path for major shared changes.
- Add a small road/path or public utility project.

**Acceptance:** multiple players can contribute to one shared structure; unauthorised players cannot demolish or redirect its resources.

### Stage 5 — Functional utilities

- Connect a generator, battery and consumers through a simple network graph.
- Display supply, demand and connection state.
- Make power affect a workshop station.
- Extend the same pattern to water later.

**Acceptance:** a settlement workshop only runs when connected to a working power source with sufficient supply.

### Stage 6 — Residents and businesses

- Add housing capacity and a few resident needs.
- Add one player-operated business in a building.
- Add a small NPC demand loop (for example, residents need repairs, food or supplies).
- Track business stock, service and reputation.

**Acceptance:** building and operating a service changes settlement activity and creates a useful reason for residents and players to visit.

### Stage 7 — Settlement growth and regional generation

- Add practical settlement indicators and milestone unlocks.
- Generate a compact region with multiple settlement sites, roads and resource areas.
- Let players found, join or expand settlements within world rules.
- Add long-term governance, leases, taxes/upkeep and advanced services only when the basic loop is proven.

**Acceptance:** a settlement can grow through player contributions and economic activity without scripted hand placement of every building.

### Stage 8 — Production multiplayer hardening

- Move authority for world mutations to the server.
- Add conflict handling, revision checks, rate limits and audit records.
- Test simultaneous building, parcel claims, shared storage and disconnect/reconnect.
- Load-test dense settlement scenes on mobile and PC.

**Acceptance:** concurrent players can build and use the same settlement without duplicated resources, lost edits or permission bypasses.

## 9. Immediate next development task

Do not start by generating a whole town or adding hundreds of building pieces. The next code milestone should be **Stage 1: one shared settlement with claimable parcels and permissions**, designed to sit alongside the existing junkland prototype.

Before coding it, inspect the current `World`, `Plot`, player ownership and save types. Reuse existing plot concepts if they fit; do not create a second parcel system beside them. Add only the minimum stable IDs and ownership rules required for a two-player test.

The existing freeform assembly work remains a parallel construction foundation. Its player-facing placement workflow can be completed after the shared land/permission boundary is clear.

## 10. Out of scope for the first settlement slice

- A full region-scale city editor.
- Unlimited building height or unsupported structures.
- Detailed structural engineering simulation for every beam and wall.
- Full NPC schedules and individual life simulation.
- Player taxes, complex politics, voting or land auctions.
- Advanced electricity/fluid physics.
- Destructive PvP or unrestricted demolition.
- Separate instanced settlements that fragment the shared world.


## 11. Deeper settlement simulation: a community, not a building counter

The settlement should feel like a place people depend on. Its condition emerges from connected systems; avoid a single settlement-level XP bar or arbitrary population multiplier.

### 11.1 Residents, households and daily life

Residents are persistent world agents with lightweight schedules and needs. They do not need expensive full human simulation at all times. Use simulation tiers: nearby residents receive visible routines and interactions; distant residents use abstract schedule and needs updates.

A resident may have:
- identity, household and relationships;
- home, workplace, skills and role;
- needs such as food, water, shelter, warmth, safety, healthcare and social contact;
- current activity, destination and schedule;
- preferences, trust, reputation and personal history;
- goods or reciprocal contributions they can make to local demand.

Households create demand for housing, food, utilities, repairs and services. Residents arrive when the settlement offers suitable housing, essential supplies, safety and work. They may leave when conditions remain poor, but avoid arbitrary instant population swings. Show why residents arrive, stay, struggle or leave.

NPCs should have believable visible routines: opening a shop, travelling to work, tending a plot, using a workshop, visiting a market, repairing a fence or gathering in a public place. Their actions can be simplified when off-screen, but should remain consistent when the player returns.

### 11.2 Needs, services and quality of life

Track practical supply and access, not just a hidden happiness number:
- housing capacity, quality, occupancy and condition;
- food availability, variety, storage and spoilage;
- clean water, distribution, treatment and reliability;
- electricity availability and outage history;
- heating, sanitation and waste handling;
- healthcare, repair, education and specialist services;
- safety, lighting, access and emergency response;
- public spaces, recreation, culture and social activity.

A derived wellbeing indicator can summarise these factors, but the underlying reasons must be inspectable. Players should be able to see that food is scarce because farms are unproductive, transport is cut off or storage has failed.

### 11.3 Food, farming and land use

Farms, allotments, greenhouses, livestock and food processing can support residents and trade. Farming should connect to soil, water, weather, seasons, seed, tools, machinery, labour, storage and transport.

Possible production chain:
- prepare land and improve soil;
- plant suitable crops and manage water;
- grow and harvest according to seasons and conditions;
- process, preserve, cook or package produce;
- store and transport goods to homes, shops and markets.

Livestock and animal systems can be added later with welfare and resource requirements. Food should be a meaningful local economy without forcing every player into survival micromanagement.

### 11.4 Water, sanitation and waste

Water is a network and a service, not just a consumable item. Sources include wells, streams, reservoirs, captured rain and restored mains. Pumps, pipes, tanks, filters and treatment determine capacity, quality and coverage.

Waste systems can begin with simple collection and disposal, then expand to recycling, composting, salvage sorting and industrial waste handling. Poorly managed waste can reduce local cleanliness or create contamination risks. Keep the simulation legible and avoid turning routine play into tedious chores.

### 11.5 Power and energy economy

Power is produced, stored, distributed and consumed. Different sources have trade-offs:
- diesel generators: dependable, fuel-hungry and noisy;
- wind: variable output, exposed siting and maintenance;
- solar: daytime/weather-dependent, storage needed;
- hydro: location-dependent, requires water infrastructure;
- recovered batteries: useful storage with condition and capacity limits;
- legacy grid connections: valuable but damaged, restricted or unreliable.

Track generation, demand, storage, network capacity, fuel and faults. Players can prioritise critical services during shortages. Power availability changes what businesses and workshops can operate.

### 11.6 Roads, logistics and public infrastructure

Roads, paths, bridges, rail remnants, docks, depots and loading areas shape the settlement economy. Infrastructure has condition, capacity, access and maintenance requirements.

A damaged bridge can isolate a farm. A repaired road can make deliveries easier and bring new NPC customers. A restored rail siding or dock can unlock bulk trade. Vehicle size, weight, traction and cargo affect which routes are practical.

Public works are multi-stage projects: survey, source materials, prepare the site, build/repair, inspect and maintain. Players can contribute labour, materials, vehicles, specialist equipment or supplies.

### 11.7 Businesses, jobs and local markets

Businesses have premises, operators, staff, stock, inputs, outputs, service quality, operating hours, reputation and costs. They can be player-owned, group-operated or NPC-run.

Local demand comes from residents, businesses, projects, travellers and regional exchange. Supply depends on production, incoming goods, storage and transport. There are no prices or trade values expressed in money. People assess offers through usefulness, scarcity, quality, distance, effort, urgency and trust; exchanges can be negotiated as item-for-item, service-for-item, service-for-service or a recorded favour.

Businesses can:
- post work opportunities and recruit players or NPCs;
- request materials and components in exchange for specified goods, services or favours;
- accept repair, production and delivery agreements;
- set opening hours and exchange policies;
- specialise, cooperate or compete;
- expand, relocate, change operator or close.

Avoid NPC businesses becoming either invincible competitors or useless props. They provide a dependable baseline service; players can win through quality, specialisation, speed, relationships or better supply.

### 11.8 Governance, land use and community projects

Governance should emerge only when settlements become large enough to need it. Start with simple roles and transparent permissions. Later communities may set:
- public access and building rules;
- shared storage and contribution policies;
- land-use plans and plot allocation;
- upkeep contributions and service priorities;
- project approvals and public works;
- emergency priorities and dispute processes.

Avoid mandatory taxes or politics in the early game. Governance should create meaningful choices, not administrative chores. Community policies must be visible, reversible where practical and protected against unilateral theft or griefing.

### 11.9 Events and resilience

Settlements face disruptions that test their systems:
- severe weather, floods, snow and road closures;
- generator failures, water contamination or equipment breakdown;
- supply shortages, delayed convoys and market shocks;
- fire, structural damage and local emergencies;
- seasonal harvest changes and population movement.

Events should be systemic and understandable, with warning signs and player responses. Do not rely on random punishment. Prepared settlements can store supplies, maintain equipment, diversify production and organise response teams.

### 11.10 Settlement milestones and identity

Growth should be visible in the world: more occupied homes, repaired roads, working lights, active shops, restored services, new residents and regional visitors. Milestones unlock opportunities because the settlement has met practical conditions, not because a generic bar filled.

Each settlement can develop a distinct identity from its geography, industries, player decisions, history and architecture. One may become a transport hub, another a farming community, another a manufacturing town or a remote repair outpost.

### 11.11 Settlement simulation performance

Use deterministic, data-oriented simulation with different update rates:
- active/local: detailed interactions, visible NPC routines and nearby machinery;
- settlement: periodic needs, stock, production, utility and schedule updates;
- regional: aggregated trade, migration, supply and event calculations;
- offline: bounded catch-up based on elapsed world time, with caps and clear rules.

Avoid simulating every NPC and machine at full frame rate. Update only affected utility networks and businesses after relevant changes. Use stable IDs, event logs and save versioning. Clients render and request actions; the authoritative simulation owns outcomes.

### 11.12 Example emergent settlement story

A small settlement grows around a repaired generator and a workshop. More residents arrive, increasing food and water demand. A nearby farm expands, but its delivery truck cannot cross a damaged bridge. A builder organises a bridge repair project; a mechanic restores the truck; a manufacturer supplies brackets; a farmer provides food for the workers. Once the bridge opens, the market receives more goods, the shop extends its hours and another household moves in.

No single scripted quest needs to dictate this sequence. The connected systems create the problem and the opportunity.


 
## 12. Settlement exchange without money

Settlements do not use currency. Residents and businesses exchange physical goods, resources, labour, services, favours and access. Community contributions are made in materials, time, skills, equipment or supplies. There are no taxes, monetary rent, rates, cash wages or settlement treasury balance.

A settlement's stores track actual quantities and condition: food, fuel, building materials, spare parts, tools, medical supplies and other useful goods. Community stewards can coordinate contributions and allocations, but must not create a token or scrip system. A public project might request timber, steel brackets, a mechanic's time and a vehicle to haul stone. Contributors gain reputation, relationships, access or reciprocal help rather than money.

NPC households have needs and exchange preferences, not wallets. Businesses track inventory, production capacity, work commitments, suppliers, customers and reputation—not cash flow or profit. A shop is a place where goods are exchanged and sourced, with stock and local demand shaping what it can offer.

Plots and facilities may have stewardship and contribution expectations, but never monetary rent. Access can be earned through membership, work, trust, shared responsibility or an agreed favour. Keep all terms visible and allow community rules to be negotiated.

