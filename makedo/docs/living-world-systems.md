# MakeDo: living world and connected gameplay systems

Status: expanded design direction; staged implementation.  
Scope: `makedo/` only. This document connects the game's major systems. It does not mean every system is already implemented.

## The world promise

MakeDo is a post-war reconstruction sandbox and multiplayer life simulation presented through minimalist 3D pixel art, with Sable-like landscape composition, gothic industrial forms and restrained cyber-tech remnants.

The conflict has left a world damaged, sparsely populated and full of abandoned technology. Nature is reclaiming the land. People are returning, repairing infrastructure and establishing new communities. Players decide what to restore, what to build and what kind of life to make.

The game is not solely about survival, combat, crafting or city building. It is about living in and reshaping a persistent world where exploration, vehicles, engineering, business, settlement growth and social play reinforce one another.

## Five connected pillars

1. **Explore:** travel through a distinctive world, find places, people, resources, stories and opportunities.
2. **Create:** repair, dismantle, engineer, manufacture, build and invent.
3. **Live:** establish a home, livelihood, relationships, identity and personal routine.
4. **Develop:** grow businesses, restore infrastructure and shape settlements and regional economies.
5. **Connect:** collaborate, trade, compete, organise communities and share inventions.

No player should be forced to pursue every pillar. A specialist driver, farmer, mechanic, builder, trader, inventor or explorer should each have a meaningful place in the same world.

## 1. World simulation and geography

### Regional structure

The world is a fictional Yorkshire-inspired region with moors, dales, stone towns, farms, villages, becks, rivers, an estuary and old docks. It is generated from a seed using authored modular pieces and placement rules, not arbitrary noise alone.

The region should include:
- open moorland, peat, heather, bracken, tors and exposed roads;
- reclaimed farmland, barns, drystone walls, woodland and waterways;
- abandoned towns, industrial belts, railways, depots and docks;
- old battlefields, checkpoints, restricted military sites and salvage hollows;
- rebuilt hamlets, workshops, market towns and growing settlements;
- remote facilities, tunnels, bunkers, substations and communications sites.

The first region should be compact and memorable. Density and landmarks should be carefully composed; the moors remain open, sparse and atmospheric.

### World state and change

The world is persistent. It records player-built structures, repaired infrastructure, removed salvage, business stock, settlement growth, discovered locations and important events. The seed creates the initial world; player actions and world simulation create its history.

World changes should be legible. A repaired bridge remains repaired. A stripped wreck stays stripped until a defined replenishment process. A settlement that restores power has visible lights and working services.

### Weather, seasons and time

Weather and time influence play without becoming constant punishment:
- rain changes visibility, ground conditions and water levels;
- mud, snow, ice and slopes affect vehicle traction and travel;
- wind affects exposed structures and some energy sources;
- day/night changes lighting, visibility, business hours and risk;
- seasons influence crops, daylight, weather and local demand.

Use readable forecasts, radio reports and environmental cues. Players should be able to prepare.

### Ecology and reclamation

Nature is not merely a texture. Vegetation, water and wildlife help communicate the recovery of the landscape. Areas can gradually become overgrown; paths and structures can be reclaimed if neglected. Farming and construction change local land use. Keep ecological simulation lightweight and focused on visible or gameplay-relevant change.

## 2. Exploration, discovery and environmental storytelling

Exploration rewards curiosity, preparation and observation rather than only map markers.

Potential discoveries:
- hidden workshops, depots, bunkers, tunnels and service corridors;
- abandoned farms, industrial sites and military installations;
- radio signals, distress calls, rumours and old data archives;
- unusual machinery, rare components and incomplete blueprints;
- forgotten roads, shortcuts, caves, bridges and remote viewpoints;
- traces of former residents and the events that shaped a location.

Use layered clues: a radio transmission, a map annotation, a strange light, a damaged road sign or an NPC rumour. Not every discovery needs combat. Some are engineering puzzles, recovery jobs, research opportunities or places worth visiting.

Locations can have access requirements: suitable vehicle, tools, protective equipment, permits, a restored power source, a key or specialist knowledge. Do not turn every site into a locked-door checklist; some should reward simply finding the route.

## 3. Vehicle world and logistics

Vehicles are a major gameplay pillar and a primary way players interact with the geography and economy.

Vehicle roles include exploration, recovery, hauling, delivery, farming, construction, mobile workshops, passenger transport and specialist access. Different chassis, engines, gearing, tyres, suspension, bodywork, cargo and attachments create distinct use cases.

Driving should respond to:
- mass, load distribution and centre of gravity;
- engine torque, power, gearing and drivetrain;
- tyre type, pressure, wear and surface grip;
- suspension, steering, brakes and damage;
- terrain slope, mud, water, snow and road condition;
- towing load, trailers and attached equipment.

Vehicle ownership is not just a garage menu. Players inspect, repair, maintain, fuel, recover, customise, store and eventually manufacture or rebuild rigs. Vehicles create transport businesses and enable large settlement projects.

Logistics are physical: goods have mass and volume, vehicles have capacity, routes have condition and deliveries take time. A remote business may have rare stock but high transport costs. A restored road changes the local economy.

## 4. Character, skills and identity

Characters have backgrounds, practical skills, relationships, reputation and personal possessions. Backgrounds provide a starting angle, not a permanent class.

Skills develop through doing work, practice, training and mentorship. Disciplines can include mechanical work, fabrication, electrical engineering, electronics, computing, construction, farming, logistics, driving, trade and leadership.

Progression should open capability, improve quality and create specialisation. Avoid arbitrary level gates where practical knowledge would make more sense. A novice may attempt a repair but work slowly, waste materials or need help; a specialist diagnoses and completes it more reliably.

Players can change careers, run multiple ventures, join groups or simply live quietly. No single optimal build should dominate every activity.

## 5. NPCs, relationships and social world

NPCs are residents, customers, suppliers, workers, traders, contacts, travellers and community members. They should have names, roles, relationships, routines and memory of significant interactions.

NPC simulation should be tiered:
- nearby characters visibly move, work and interact;
- settlement residents follow lightweight schedules and needs;
- distant populations update in aggregate.

Relationships can develop through trust, reliability, shared work, trade, favours, conflict and reputation. Contacts provide leads, specialist services, rumours and access to opportunities. NPCs should not simply dispense quests; their needs and businesses can create jobs naturally.

The world should remain populated enough to feel alive but retain the quiet, sparse atmosphere of the moors.

## 6. Business, trade and regional economy

The economy has no money, currency, bank balances, cash prices or monetary wealth. Exchange is based entirely on items and resources, services, favours and social standing. Value is contextual: scarcity, usefulness, condition, effort, distance, urgency, skill and relationships shape what people are willing to exchange. There is no universal price list or monetary conversion. Players negotiate trades directly, agree service-for-service arrangements, record favours and build reputations.

Businesses produce, repair, process, transport, store and exchange goods or services. Supply chains connect resource sites, manufacturers, workshops, farms, community stores and customers. A business may request materials in exchange for finished goods, offer repairs for supplies, fulfil a favour or build status through reliable service.

Economic behaviour should account for:
- regional availability, scarcity and urgency;
- quality, condition, grade and provenance;
- storage, spoilage, production capacity and stock;
- transport distance, route quality and delivery time;
- labour, skill, power, fuel, maintenance and upkeep;
- reciprocal exchange, obligations, reputation, reliability and relationships.

Players can specialise in one link of a chain. A farmer need not own a mill; a manufacturer need not operate a mine; a garage need not make every part. NPC providers ensure basic services remain available in quiet worlds, while player businesses distinguish themselves through quality, reliability, specialist skill, speed, relationships and the goods or services they can offer.

## 7. Settlement simulation

Settlements are living communities, not static building collections. Their condition emerges from residents, housing, food, water, power, sanitation, safety, access, businesses, services and trade.

They grow when practical conditions support growth. Residents arrive when there is suitable housing, work, supply and safety. Businesses open when demand and supply make them viable. Public projects repair roads, bridges, waterworks, radio links and power systems.

The full settlement simulation, including households, needs, agriculture, utilities, waste, governance, resilience, markets, logistics and simulation performance, is specified in [Settlements](settlements.md).

## 8. Restoration, engineering and manufacturing

Found technology can be inspected, diagnosed, repaired, dismantled, recycled, reverse-engineered and reproduced. Blueprints can be discovered, reconstructed or invented. Manufacturing consumes real materials and requires suitable stations, power, tools, skills and maintenance.

See [Restoration, engineering and manufacturing](restoration-engineering-manufacturing.md) for the connected repair, knowledge, blueprint, supply and production systems.

## 9. Combat, danger and underground activity

Combat is present but not the central answer to every problem. The established direction is melee-focused, with tools, improvised equipment and gadgets rather than conventional guns.

Danger can come from hostile gangs, lawless areas, dangerous ruins, unstable structures, weather, contamination, unexploded ordnance and restricted military sites. Preparation, information, vehicles, tools and cooperation should often be better solutions than fighting.

Underground activity creates optional risk and opportunity: suspicious salvage, unregistered vehicles, tracker removal, restricted technology and illicit services. Heat, evidence, reputation and consequences should make these choices meaningful. Legal electronics, security and vehicle-computer work remains a legitimate profession.

Do not turn the game into a combat-first shooter. Safe settlements and peaceful careers must remain viable.

## 10. Contracts, events and emergent opportunities

Jobs should arise from the state of the world:
- a resident needs a vehicle repaired;
- a farm needs a delivery before weather closes a road;
- a settlement needs a water pump restored;
- a business needs a specialist component;
- a convoy requires escorts, repairs or recovery;
- a bridge project needs materials and machinery;
- a radio station detects a signal from an unknown location.

Contracts can be accepted individually or collaboratively, with clear requirements, deadlines, rewards and responsibility. Larger projects can be player-organised without requiring a fixed quest chain.

World events include market days, convoys, supply shortages, severe weather, infrastructure failures, seasonal harvests and community celebrations. Events should be grounded in world simulation and create opportunities, not random interruptions.

## 11. Community creation and shared invention

Players can design vehicles, tools, machinery, buildings and production setups from supported components, then save and share blueprints. A future assistant can help translate descriptions into editable designs.

Differentiate:
- normal player builds using supported parts;
- experimental combinations using supported but unusual arrangements;
- genuinely new content types requiring validated data/content packs;
- creative-world-only alterations.

Blueprints never grant free materials or finished objects. Normal community designs remain eligible for normal progression. Shared worlds validate components, connections, ownership, permissions, material costs, physics limits and consequential outcomes. Never execute arbitrary player code on shared-world servers.

## 12. Social structures and multiplayer

Players can form groups, businesses, crews, clubs and settlements. They can hire one another, share facilities, contribute to public projects, trade, compete and establish reputations.

Multiplayer needs:
- stable player and asset ownership;
- explicit permissions for plots, buildings, vehicles, storage and businesses;
- server-authoritative inventory, economy, physics outcomes and world changes;
- conflict handling for simultaneous edits;
- audit history and recovery for important shared assets;
- reporting and moderation tools;
- cross-play between PC and mobile using the same simulation rules.

Cooperation should be useful without making solo play impossible. Shared-world players can choose public, private or group-controlled spaces within the same persistent region.

## 13. Personal life and everyday play

MakeDo should support quieter activities alongside ambitious projects:
- furnishing and maintaining a home;
- cooking, growing food and keeping a garden;
- fishing, walking, exploring and collecting;
- visiting markets, pubs, workshops and public spaces;
- taking casual jobs, helping neighbours and building relationships;
- customising clothing, living spaces and vehicles;
- hosting gatherings, trading meets and community events.

These activities give settlements texture and make the world worth inhabiting when the player is not chasing a major project. They should be optional, rewarding and connected to the world without becoming compulsory chores.

## 14. Presentation, animation and physics

The art direction remains fixed: minimalist 3D pixel art, fine voxel/low-poly hybrid geometry, Sable-inspired landscapes, gothic industrial architecture and restrained cyber-tech accents. Mobile performance is a first-class requirement.

Animation and physics should make the world tactile:
- characters move and work with readable, responsive animation;
- vehicles show suspension, wheel, steering, load and damage response;
- machinery has moving mechanisms, switches, doors, belts and tools;
- loose objects can be picked up, stacked, pushed, dropped and connected;
- water, vegetation, smoke, dust and weather animate economically;
- construction and repair actions show the relevant physical work.

Use full detail near the player and simplified representations at distance. Physics should be selective and gameplay-relevant, not a costly simulation of every object. Maintain the same authoritative simulation rules on mobile and PC.

## 15. Cross-system design tests

Every new feature should answer:
1. What does the player actually do?
2. What other systems does it use?
3. What changes in the persistent world?
4. Who benefits or is affected?
5. What resources, skills, time or infrastructure does it need?
6. How does it work on mobile?
7. How is it validated and saved in multiplayer?
8. Can it create more than one viable player choice?

Example: restoring a radio tower uses exploration, vehicle logistics, salvage, electrical engineering, manufacturing, power, settlement communications, NPC information and regional trade. Its result should be visible and useful beyond the repair site.

## 16. Development philosophy

This is a long-term vision, not a demand to implement every feature now. Keep the playable prototype small and coherent. Each milestone should deliver a complete, testable loop that uses existing foundations.

Prioritise:
1. make the current junkland repair and driving loop satisfying;
2. complete the first DIY construction and power loop;
3. establish one shared settlement and meaningful parcels;
4. connect a small manufacturing chain;
5. introduce one working settlement service and resident demand;
6. add one regional exploration/restoration project;
7. expand businesses, logistics, NPC routines and community systems incrementally.

Avoid parallel systems, premature complexity and feature checklists that do not interact. Preserve the current renderer, input layer, sim action model, content packs and split save foundations unless a demonstrated limitation requires change.

**The ambition is a world people can inhabit for hundreds of hours. The development method is one satisfying, connected piece at a time.**

## 17. No-money economy: goods, services, favours and status

**There is no money in MakeDo.** No coins, cash, bank accounts, universal currency, monetary balance, price tags, wages or wealth accumulation. Do not introduce settlement scrip or a disguised currency later. The economy is entirely based on direct exchange and social value.

The four foundations are:

1. **Items and resources:** food, fuel, materials, tools, parts, machinery, land access, equipment and finished goods.
2. **Services and skill:** repairs, construction, manufacturing, transport, farming, specialist diagnosis, teaching and labour.
3. **Favours and obligations:** help given and received, recorded promises, reciprocal work, introductions and access. A favour is a social obligation, not a token that can be farmed or traded as currency.
4. **Status and reputation:** trust, recognition, reliability, craftsmanship, expertise and influence in a community. Status unlocks relationships, responsibility and opportunities; it is not spendable money.

### How exchange works

Trades are negotiated as concrete offers: item-for-item, item-for-service, service-for-service, or a combination. For example, a mechanic may repair a farmer's tractor in exchange for produce and a promise of help moving a generator later. A builder may contribute to a bridge project in return for access to a communal workshop and recognition from the settlement.

The interface may show both sides of an offer clearly, including quantities, condition, time, effort and outstanding obligations. It must not calculate a monetary total, invent a universal exchange rate or label one side as a cash value. The game can warn that an offer is heavily one-sided based on scarcity and context, but the players retain freedom to agree.

### Relative value is contextual

An item does not have one fixed value everywhere. A fuel can may be vital to a remote mechanic but less useful to a farm with a working biofuel supply. A replacement alternator may be rare in one region and common near an industrial salvage yard. A service's value depends on skill, urgency, distance, materials, risk and trust.

NPCs and businesses can have exchange preferences and needs rather than money prices. They may request specific goods, offer a service, accept alternatives, or decline an offer. Their preferences can change with stock, seasons, emergencies and relationships.

### Favour ledger

Record meaningful commitments with:
- who helped whom;
- what was promised or provided;
- the agreed return, if any;
- whether it is pending, fulfilled, renegotiated or forgiven;
- context and reputation effects.

Do not turn favours into transferable points, a spendable balance or an exploitative debt system. Players can decline, renegotiate or forgive obligations. NPCs should remember patterns of reliability and exploitation without permanently trapping players in debt.

### Status and reputation

Reputation is contextual rather than one global score. A player may be trusted as a mechanic in one town, unknown in another and unwelcome among a particular group. Status comes from demonstrated actions: reliable work, quality builds, fair exchanges, community contributions, specialist knowledge, leadership and keeping commitments.

Status can create access to specialist jobs, restricted facilities, leadership roles, suppliers willing to source rare parts, invitations and influence over community projects. It cannot be exchanged for goods as if it were currency, and should not become a simple grindable number.

### Businesses without money

Businesses still matter. They are organised ways to provide goods and services, coordinate labour, maintain stock, build reputation and fulfil community needs. A garage can exchange repairs for parts or food; a farm can supply produce in return for machinery maintenance; a manufacturer can make components for a settlement project and receive materials, access or reciprocal services.

Business records track stock, inputs, outputs, work commitments, operating capacity, quality, customers, suppliers and reputation—not cash, revenue, profit, wages or monetary accounts. Hiring can be based on agreed goods, accommodation, services, training, shared resources or reciprocal commitments.

### Settlements without taxes or rent

Plots and buildings can have ownership, stewardship and use rights, but no monetary rent, taxes, rates or fees. Communities may ask residents to contribute materials, labour, maintenance, services or supplies to shared infrastructure. Contribution rules must be transparent, agreed and enforced through permissions and social governance rather than money.

### Design prohibitions

- No currency, coins, cash, bank accounts, credit, debt balances or monetary UI.
- No fixed prices, universal item values or exchange-rate conversions.
- No settlement scrip, trade tokens or disguised money.
- No cash wages, rent, taxes, fees, profits or financial wealth progression.
- No converting status or favours into a spendable currency.

The economy should make people depend on one another because each person can provide something useful. **Progress is measured in capability, relationships, reputation, access and what the community can accomplish—not how much money a player has.**



## Settlers and population

Population is built from discovered survivors, households and groups. Recovery, voluntary recruitment, relationships, specialist knowledge and household needs connect exploration to settlement growth. Captivity is a distinct faction and rescue system, not a default recruitment path. See `docs/settlers-and-population.md` for the lifecycle, trust model, roles, consequences and first playable slice.
