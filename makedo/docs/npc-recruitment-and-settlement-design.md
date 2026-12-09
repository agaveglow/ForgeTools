# MakeDo — NPC discovery, recruitment and player-founded settlements

**Status:** design target; not implemented as a complete gameplay system.

## Design principles

- NPCs are people in a world, not decorative quest markers gathered in one town.
- The generated region distributes individuals and groups across believable, varied locations: isolated homes, roadside stops, camps, workshops, depots, ruins, small independent communities and travelling groups.
- The player discovers people through exploration. Do not reveal every NPC on the map at world start.
- Recruitment is earned through trust, help, shared goals and practical conditions. A dialogue button must never be the only meaningful recruitment mechanic.
- The player founds and develops settlements. Generated locations can provide useful ruins or infrastructure, but the game must not assume a ready-made town is the player's home.
- NPC skills should create capabilities and opportunities, not arbitrary level gates. A skilled electrician can help restore power; they should not magically provide a working grid without materials, equipment and time.
- Recruited NPCs remain persistent people with needs, preferences, relationships and agency. They are not inventory items.

## NPC lifecycle

Use explicit, saveable states rather than inferring a person's situation from their position:

1. **Unknown** — not yet discovered by the player. The NPC exists in the world simulation but is not automatically marked on the player's map.
2. **Independent** — discovered or encountered, living/working independently or as part of a group.
3. **Interested** — has a reason to consider joining, but one or more conditions remain unmet.
4. **Recruited** — has agreed to join the player/community but has not yet been assigned a home settlement.
5. **Settled** — assigned to a specific player-founded settlement.
6. **Away** — temporarily travelling, working off-site or otherwise unavailable.
7. **Departed** — has permanently left; retain history and avoid silently respawning them.

Death, injury, hostility or capture should be separate condition/relationship flags if introduced later, not overloaded into recruitment status.

## Identity and skills

Every named NPC should support:
- Stable ID, name, role/archetype and authored/generated dialogue.
- A small set of practical skills with levels or capability tags.
- Recruitment state, trust/relationship values and current group/settlement association.
- Needs and preferences when those systems exist.
- Current activity/location and a home or workplace reference.
- A personal history hook, motivation and at least one reason to remain independent or join.

Skills should be extensible tags, initially including mechanical, fabrication, electrical, electronics, construction, medical, growing/food, logistics, scouting, trading and security. Avoid hard-coded one-off checks for every future job. Jobs and settlement work should request capabilities and equipment.

## Trust and recruitment

Trust changes through understandable player actions:
- Completing a promise or job for the NPC.
- Providing requested resources or repairing something they depend on.
- Helping their group or resolving a local danger.
- Demonstrating useful capability or sharing a compatible goal.
- Repeated respectful contact over time.

Trust should not be farmable by repeatedly opening and closing dialogue. Each meaningful action should have a unique persistent outcome or a cooldown/event identity. A high trust score is not an unconditional recruit command: the NPC's needs, values, current commitments, settlement conditions and available role should still matter.

Recruitment flow:
1. Discover and talk to the person.
2. Learn their needs, skills, concerns and desired conditions.
3. Complete a personal task or make a credible offer.
4. Meet minimum trust and practical conditions.
5. Invite them; show explicit acceptance/refusal and any remaining conditions.
6. Persist recruited state and their intended destination.
7. Bring or arrange transport to a settlement.
8. Assign a bed/home and a suitable role before expecting productive work.

Some NPCs may refuse permanently or leave if the player breaks important commitments. Make reasons legible; do not use opaque random rejection.

## Player-founded settlements

A settlement begins as a site the player chooses and prepares. The first playable tier should be a **camp/outpost**, not an instant town.

### Site suitability

Evaluate a candidate site using visible, explainable factors:
- Terrain slope and usable build area.
- Fresh water or other essential resource access where the world supports it.
- Nearby salvage, timber, scrap and other materials.
- Existing shelter/structures and repair potential.
- Road/vehicle access and distance to points of interest.
- Exposure to weather and hazards.
- Space for future buildings, storage and vehicle access.
- Distance from competing claims, hostile zones or protected landmarks.

Show strengths, weaknesses and unknowns in a site preview. Do not reduce suitability to a single opaque score. Some preferences may deliberately favour remote, resource-poor or high-risk starts.

### Founding and growth

- **Claimed site:** a persistent centre, boundary/radius, name, founding time and owner.
- **Camp:** minimal shelter, shared storage and safe rest; can host a small number of residents.
- **Outpost:** improved shelter, dependable storage, basic utilities and defined work areas.
- **Settlement:** multiple homes, specialised workspaces, supply capacity and community services.
- **Hub:** later-stage network of connected settlements with transport, trade and shared infrastructure.

Growth should require usable buildings, supplies, safety and services, not just a resident count. A building should only provide a role if it has the required equipment, power/materials and condition.

### Residents and roles

Each settlement tracks residents and assignments. Initial roles can include:
- Builder/maintainer.
- Mechanic.
- Electrician/electronics technician.
- Scavenger/scout.
- Grower/cook.
- Medic.
- Quartermaster/trader.
- Guard/watch.

Roles consume time and resources and should produce tangible, bounded outputs. A specialist may improve efficiency or unlock an operation, but cannot work without the required station, tools, materials and power. Unassigned residents should not generate free resources.

### Settlement needs and risks

Start with a restrained simulation:
- Shelter capacity and condition.
- Food/water stores when survival systems are introduced.
- Basic materials and maintenance.
- Power and other utilities as actual infrastructure.
- Safety and local threats.
- Resident availability, morale/trust and skill coverage.

Avoid punitive background consumption until players have clear ways to understand and meet needs. Pause or scale simulation appropriately while menus are open and for settlements outside active simulation range.

## World generation relationship

Generated regions should distribute NPCs and small groups using deterministic regional sub-seeds. Population placement should be based on location archetypes and world context, not simply a town-centre radius. The same seed and generation version should reproduce baseline NPC identities, initial locations and world conditions. Player discoveries, recruitment, movement, injuries, relationships and settlement assignments are persistent deltas and must survive regeneration and save/load.

Keep generation inputs separate:
- World seed and generation version.
- Region/biome/structure/population settings.
- NPC and group population profile.
- Player starting location and start-condition preferences.

The player may start at a remote property, roadside camp, abandoned depot, wilderness shelter, independent settlement or other generated site. The starting location must not force the rest of the population to cluster around it.

## Save and simulation architecture

Recommended conceptual records:
- NpcProfile: identity, skills, motivations and authored/generated traits.
- NpcRuntimeState: lifecycle, trust, current activity, needs, location and group/settlement references.
- SettlementState: stable ID, name, centre/bounds, tier, founding time, residents, buildings, stores and service state.
- RecruitmentEvent: unique ID, NPC, action/outcome and timestamp, used to prevent repeatable trust farming.
- SettlementAssignment: NPC, settlement, role, work area and assignment state.

Keep stable NPC and settlement IDs across save/load. Validate references on load: no duplicate IDs, no resident assigned to two settlements, every settlement resident must refer to an existing NPC, and an NPC's settlement reference must agree with the settlement resident list. Missing or deleted references should fail safely or migrate deliberately; never silently duplicate people.

Do not tie an NPC's identity to a map preset. Authored Graft/Moorland NPCs can remain special characters in legacy locations, while generated regions use the same profile/runtime contracts.

## Implementation sequence

1. Add typed NPC profile/runtime and settlement records with backwards-compatible defaults and save validation.
2. Add deterministic NPC discovery/population groups and a basic player discovery log.
3. Add trust events tied to unique jobs, assistance and resource requests.
4. Add a first recruitment interaction with clear unmet-condition feedback.
5. Add a player-founded camp site with placement checks and a modest material cost.
6. Add resident assignment and a basic shelter/bed capacity rule.
7. Add one meaningful specialist role with a real station/tool/resource dependency.
8. Add NPC movement/arrival between discovery locations and settlements; use pathfinding/steering rather than teleporting.
9. Expand population density, independent groups, schedules, trade and settlement growth.
10. Test deterministic generation, recruitment edge cases, assignment consistency, persistence, migration, performance and mobile interaction.

## Acceptance criteria for the first playable slice

- A person can be discovered away from the player's starting site.
- Their identity, skills and initial state are deterministic for the world seed.
- A unique player action/job changes trust once, not repeatedly.
- Recruitment can succeed or fail for visible reasons.
- A player can found a camp at a valid site and is prevented from overlapping an existing claim or leaving world bounds.
- A recruited person can be assigned to that camp, with resident lists and NPC state remaining consistent.
- The camp's capacity is limited by actual shelter, not just a number on a menu.
- Save/load preserves discovery, trust, recruitment, settlement and assignment.
- Legacy v11 saves load with safe defaults and do not invent already-recruited NPCs or settlements.
- The feature works with keyboard and existing touch controls without duplicating input systems.

## Current implementation boundary

The prototype currently has stationary named NPCs with short conversations and one persistent recovery contract. It does not yet have NPC discovery states, trust, recruitment, movement, player-founded settlements, resident assignments or settlement simulation. This document defines the intended system; the acceptance criteria must be implemented and tested before calling it playable.


## Implementation progress — travelling recruitment foundation

The first playable recruitment slice is now implemented:
- Generated survivors can be recruited when the player is within 3.5 metres.
- The travelling group is capped at four generated survivors.
- Recruitment status and order are stored on the NPC, so they persist with the world save.
- Recruited survivors follow the player in an ordered trail and their world positions are updated for rendering.
- Recruitment is exposed in the existing NPC conversation panel; ordinary authored NPCs are not recruitable.

This is not yet the full settlement system. There is no settlement placement, NPC assignment, autonomous work, needs simulation, or camp transfer. The next slice should establish a player-founded settlement and a safe way to move recruited NPCs from the travelling group into its roster.


## Implementation progress — player-founded camp foundation

The first settlement slice now includes:
- Found a named camp at the player's current position after checking world bounds, existing claims, plots, nearby structures and vehicles.
- Camp founding costs 8 timber and 3 scrap; the world supports up to eight player camps.
- A camp begins with zero resident capacity. A basic shelter costs 5 timber and 2 scrap and provides two resident places.
- Recruited survivors can be assigned to a nearby camp when shelter capacity is available. Assignment removes them from the travelling follower group and stores their settlement relationship.
- Camp claims, shelter state and resident IDs are stored in the world save. Save validation checks references in both directions to prevent duplicated or orphaned residents.
- Camps and shelters have simple 3D world visuals and management controls in the world menu.

This remains an initial outpost foundation: no resident work schedules, production, needs, food/water simulation, defensive systems, or larger settlement tiers are implemented yet.


### Shared camp stockpile

Each player camp now has a shared stockpile with 60 total resource units of capacity. Players can deposit or withdraw carried scrap, timber, components, fuel and cables while at the camp. The stockpile is persistent and save validation rejects negative, non-integer or over-capacity values. It is a shared resource store only; it does not yet produce or consume supplies autonomously.


### Resident duties and camp work orders

Camp residents can be assigned one of two initial specialist duties:
- **Mechanic:** fabricate one component from 3 stored scrap every 4 in-game hours. Work pauses safely if scrap or stockpile space runs out.
- **Builder:** expand the shared stockpile by 30 units after 6 in-game hours, consuming 8 timber and 4 scrap when the work order starts. Expansion is capped at 120 total capacity.

Each camp has one mechanic and one builder duty slot. Work orders and fractional progress persist in saves. Progress uses simulation time, not wall-clock timers, and pauses if the required resident is no longer assigned. This is the first functional resident-work loop; it is not a full economy or autonomous scavenging system.


### Resident day/night routine

Settled NPCs now move between simple camp work positions during 08:00–18:00 and shared rest positions overnight. Mechanic and builder duties use distinct daytime work areas. Camp work orders only progress during the daytime shift, pause overnight, and resume from their saved progress the following day. This is a basic schedule loop rather than a full needs, sleep or social simulation.
