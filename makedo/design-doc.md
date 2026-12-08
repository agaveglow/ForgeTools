# Make Do: Game Design Document v0.1

Dec 6, 2026 · @raz

> **Historical design reference — not the current rules authority.** This document contains early ideas that were later superseded. The definitive economy has **no money**: no currency, prices, fixed item values, balances, wages, rent, taxes, scrip, tokens or disguised exchange units. Ignore older passages below that describe internal V values, balance meters, prices, wages, profits, scrip, auctions or customers paying. Exchange is contextual and negotiated through physical goods, services, favours and status. The current rules are in `CLAUDE.md` and `docs/living-world-systems.md`; implementation boundaries are in `ARCHITECTURE.md`.


## Overview

A shared-world life simulation and settlement city builder with business and hands-on engineering at its heart. Players enter a near-future, Yorkshire-inspired region as a war winds down. They begin with modest personal space and resources, then work together to establish, build and manage persistent settlements. Players can use structured construction for reliable buildings or custom freeform tools for improvised creations; both become functional parts of the same world. The world is generated from a seed and changed by its residents. Its visual direction is minimalist, mobile-first 3D pixel art with a quiet, Sable-inspired atmosphere.

The game runs on three loops:

1. **Gather:** go out to scavenge, salvage and harvest. The riskier the place, the richer the haul.
2. **Build:** process and craft at powered stations, then grow your settlement and draw in NPC settlers.
3. **Trade:** run businesses (the garage first), serve NPCs and players, and team up or compete.

Design pillars:

1. **Scavenge anything, rebuild the world.** Every broken machine can be torn down and recycled into something new. That's the core loop.
2. **Build anything, share everything.** Freeform DIY building, in the spirit of Garry's Mod, with tools the community can use to make its own creations, foundations and mods.
3. **Skill is what you sell.** Anyone can try a job, but trained players do it faster, better or at all. Players need each other because nobody can do everything.
4. **NPCs fill the gaps, sparingly.** The moor is empty and the people are few, but every service exists somewhere, and players can beat the NPCs at it.
5. **Your game, your way.** Dropped alone into a junkland, you choose how to play: build, trade, team up or compete.
6. **Hands-on work feels good.** Fixing a rig, welding a frame or wiring a generator is satisfying on its own, not a menu click.
7. **Tools, not guns.** Fighting is melee with crafted, customisable tool-weapons and gadgets, so the best fighters are also the best makers.

Companion files: the [Whiteboard](https://claude.ai/artifact/LXzbvWRXzVrSscQj882R65) (the big picture, business map, town map and hosting roadmap), the [Art Direction canvas](https://claude.ai/artifact/JMPTxku9PnmvgQtXuPERmm) (look, setting and screens) and CLAUDE.md, the brief for building in Claude Code.

## Population and community

Settlements grow through people choosing to rebuild their lives there. Survivors and households are discovered in the world, helped with practical problems, and invited to join when the settlement can offer suitable shelter, essentials, safety and meaningful participation. Residents bring skills, knowledge, relationships and personal goals; they are not interchangeable labour units. Captivity is a separate system focused on rescue, negotiation, release and difficult social consequences, never a shortcut to loyal workers. MakeDo has no money: arrangements are based on goods, services, favours, access, trust and reputation. See `docs/settlers-and-population.md`.

## Look and feel

 The visual direction is **minimalist 3D pixel art**, with a quiet, Sable-inspired atmosphere. Cyber-tech gothic and Mad Max influences should appear through architecture, salvage and improvised machinery, not overwhelming neon or visual clutter.

- **Rendering:** lightweight voxel/low-poly hybrid meshes; keep the terrain smooth and readable. Use restrained directional lighting and limited shadows.
- **Palette:** muted stone, dusty earth, charcoal, faded greens and steel, with occasional warm light. Avoid constant neon.
- **Models:** clear silhouettes and deliberate detail. Objects gain detail as the player approaches or inspects them; distant scenes stay economical.
- **Camera:** third-person exploration and close-up hands-on inspection. The wider settlement/world camera approach remains an open design decision.
- **UI:** minimal, readable and touch-first, with large practical controls and limited screen clutter.
- **Performance:** mobile is a first-class target. Use distance-aware detail, simple collision, cached nearby meshes and scalable view distance/effects.
- **Art early on:** code-built placeholder shapes are fine if they follow the same silhouette, palette and performance rules.
- **Design principle:** visual simplicity does not mean shallow simulation. Mechanical and building detail should appear when it matters to play.

**Vehicles are DIY.** Nobody drives a showroom car. Every vehicle is a rig cobbled together from pre-war wrecks: welded tube frames, mismatched panels, an engine from one make on the chassis of another, roof racks of scaffold pole, headlights wired on with cable ties. The old makes (Kestrel, Halden, Brennan) survive only as parts and badges. Rigs range from buggies and trikes to box-van rigs, flatbed mules, sidecar bikes and tractor hybrids, and no two look the same.

## World and setting

The game is set about 20 years from now in a fictional, Yorkshire-inspired region, as a long war comes to an end. It's familiar but slightly strange: stone towns and drystone walls, with holograms, hackable cars and leftover military tech.

- **The land:** dales and moors, drystone walls, stone market towns, farms and barns, with a river running out to an estuary and old docks (the nod to Hull). All place names are invented; every player's first town is Graft.
- **The war:** fictional and ending. A ceasefire is holding and the region is rebuilding. It shows up as checkpoints on some roads, ration and permit papers, damaged districts under repair, restricted zones full of military wrecks, and supply convoys. The war itself is the backdrop, not the gameplay; fighting is scrappy melee against gangs and in lawless zones (see Combat).
- **Why it drives the economy:** new goods are scarce, so people repair rather than replace, salvage is valuable and exchange availability and relative desirability change. As in-game months pass and peace settles, supply lines reopen, new districts unlock and the region slowly recovers.
- **The tech layer, a slight breach into the future:** cars and tools are mostly familiar. On top of that come holographic shop signs, phone screens and diagnostic overlays; car computers that can be tuned or hacked; delivery drones; and ex-military parts and vehicles.
- **Hacking:** a legal trade (tuning car computers, fitting security systems, repairing electronics) with an underground side (unlocking cars with no papers, wiping trackers, cracking military tech) that raises heat like the illegal car route.
- **Tone:** quiet, strange and a bit rogue, but hopeful. It's a story of rebuilding, not grimdark.

**The feel: a barren, natural wasteland.** The region is mostly empty moorland: rolling hills that rise and fall, heather and bracken, peat bogs, gritstone tors, becks cutting through valleys, drystone walls running off into the mist. Settlements are small and far apart, and people are few. Between them lie the **junklands**, hollows where the war's broken hardware was dumped, which are the richest places to salvage. The ground is never flat and empty in a boring way: it should feel wild, windswept and lonely, with the scrap of the old world poking out of it.

Assumed for now: about 20 years ahead, a ceasefire rather than active fighting, and hacking as a legal trade with a shady side. All three are easy to change.

## World generation

Every new game builds its world from a **seed**, a number or word. The same seed always makes the same world, so friends can share a good one, and no two seeds give the same region.

| The seed decides | Stays the same in every world |
| --- | --- |
| Terrain: dales, moors, the river's course, the coast and estuary | Each player's base plot is within a short drive of a town with a parts supplier and a rival garage |
| Where towns and villages sit, their layout and the road network | The tutorial jobs and the first few customers |
| Farms, barns, wrecks and hidden salvage | The look, the businesses on offer and the rules |
| Which areas are war-damaged, restricted or under repair |  |
| NPC businesses, their stock and exchange preferences |  |
| The timeline of events: convoys, shortages, districts reopening |  |

- **How it's built:** hand-made building blocks (street pieces, stone terraces, farms, barns, checkpoints, wreck sites) placed by rules on generated terrain. That's more reliable than pure randomness and keeps the Clear Line look consistent.
- **Size:** a compact region of one market town, two or three villages, countryside and an estuary edge, so drives stay short. This is a first guess.
- **Multiplayer:** a hosted world is its seed plus everything players have changed, so joining players load the same world.
- **Build plan:** 0.1 uses one hand-built street, but the code loads it through a world generator from day one. Real generation arrives in its own milestone without a rewrite.

The town map on the Whiteboard shows one example world.

## The start: arrive, create, build

Every player arrives with little and joins a **shared settlement** in a living region already inhabited by a small number of NPCs. Players can claim or be assigned a personal work plot within that community, but the settlement's streets, shared services and future growth are collective projects. Nobody is handed a business: players build businesses and services themselves.

- **Arrival:** you get off a convoy truck or a rail halt in your starting vehicle with a bag, a few cans of fuel, ration papers and a few hand tools.
- **First foothold:** the world seed determines the settlement's location and character: perhaps a damaged town edge, abandoned farmstead cluster, railway lock-ups or an old depot. The first playable area can still begin in the junkland hollow.
- **First hours:** contribute to a communal hub or claim an available work plot, establish shelter and a basic workshop, and take part-time work to obtain the goods, services and support needed for further development. Players can specialise, collaborate or establish competing businesses within the shared economy.

### Character creation

Character creation has three steps: appearance, a **background** that sets your starting skills, then a few **skill points** to bend it your way. Your skills decide what appears in your build menu, so two players' bases look and work differently.

| Background | Starting skills | Opens in the build menu | Natural first business |
| --- | --- | --- | --- |
| Ex-army mechanic | Vehicles, welding, recovery | Lift, welding bay, tow rig | Garage or recovery |
| Signals engineer | Electronics, hacking, IT | Electronics bench, server rack, drone bay | Computer repair or IT services |
| Farmhand | Growing, livestock, machinery | Polytunnel, barn, tractor shed | Farm |
| Cook | Food, hospitality | Kitchen, smoker, market stall | Café or restaurant |
| Scavenger | Salvage, trading, finding things | Sorting yard, scrap press, lock-up | Scrapyard or parts dealer |

- **Skill points** at the start go into any skill, so an ex-army mechanic with a point in electronics can fit car computers early.
- **Skills keep growing** by doing the work and by training, so anyone can branch into a second trade later. Mastering several takes a long time, which is why players need each other.
- **Roles** come from your skills and what you build, not a fixed class: a player can be a mechanic who also runs recovery, or a cook who farms.

**Starting vehicle**

Every player also picks a starting vehicle. It arrives dead: getting it running from scavenged parts is the first mission. After that it's your first workshop, storage and lifeline, and it grows with you through mods.

| Background | Suggested starting rig | Good at |
| --- | --- | --- |
| Ex-army mechanic | Cut-down army truck: open cab, big tyres, winch bumper | Rough ground, towing |
| Signals engineer | Box-van rig: a van body bolted on a pickup chassis, antenna mast | Carrying gear; a mobile electronics bench |
| Farmhand | Mule: tractor front end with a flatbed welded on the back | Hauling, farm work |
| Cook | Kitchen trike: a three-wheeler with a cooker and serving hatch | Selling food on the move |
| Scavenger | Scrap runner: a light tube-frame buggy with a sidecar basket | Speed, reaching ruins, light loads |

- Any background can pick any vehicle; the suggestion just matches its skills.
- **Mod slots:** front (bull bar, winch, ram plate), roof (rack, floodlight, antenna or drone pad), rear (tow rig, trailer hitch, small crane), body (armour plates, extra fuel tank, storage), cabin (radio, scanner, holo display).
- Mods are crafted or traded, and your skills decide which you can fit, so two players' rigs end up looking and working differently.
- Your own vehicle wears and breaks like a customer's, so the mechanic loop applies to your rig too.

**Building and rebuilding rigs**

- A rig is built from modules: **frame**, **engine**, **drivetrain**, **body** and **wheels**, plus the five mod slots.
- Modules come from wrecks of pre-war makes, from trades, or from the workbench and welder. Mixing makes works but has trade-offs: a Halden engine in a Kestrel frame is powerful but drinks fuel and shakes loose.
- Later, players can build a rig from scratch: weld a frame, drop in an engine, bolt on a body. That makes rig-building a trade in its own right, and a custom rig a prized thing to own or sell.

### Settlement building

Settlement construction has two complementary modes, both operating on the same persistent world and ownership rules. The full architecture and staged implementation plan are in [`docs/settlements.md`](docs/settlements.md).

- **Build mode:** structured, snap/grid-assisted construction for foundations, floors, walls, roofs, doors, windows, roads, fences and modular building pieces. It is the accessible route to dependable buildings and larger settlement layouts.
- **Custom mode:** free placement and rotation of individual salvaged or crafted components, with explicit bolt, weld and other connections. It supports improvised structures, machinery, furniture and player-designed engineering.
- **One world model:** structured pieces and custom assemblies must share transforms, materials, condition, ownership, permissions and persistence. Build mode must not create a separate incompatible building system.
- **Shared ownership:** settlements own common land and infrastructure; players, groups or businesses can hold defined rights to plots and buildings. Permission levels govern who can place, modify, use, transfer or demolish assets.
- **Functional buildings:** structures can host stations, businesses, housing, storage and services. Utilities such as power, water and communications connect buildings into a working settlement.
- **Materials and progression:** construction consumes gathered or traded materials. Better tools, skills, stations and community infrastructure expand what can be built.
- **Growth:** residents and businesses should respond to housing, services, safety, jobs, utilities, reputation and available resources, not simply appear because a settlement reaches a level.

### Multiplayer: dropped in, then choose

In a shared world, players inhabit the same persistent settlements and region. They can claim personal plots and businesses while contributing to jointly owned streets, utilities, public buildings and services.

- **Work together:** plan districts, pool materials, build shared infrastructure, trade parts and services, sign supply deals, hire each other or form companies and settlement groups.
- **Govern and protect:** settlement groups can define building permissions, plot access, upkeep responsibilities and shared-resource rules. Important changes must be recorded and attributable to a player.
- **Compete:** undercut prices, race for the best salvage and contracts, poach customers and outbid at auctions. Competition should not permit arbitrary destruction of another player's work.
- **Fighting:** outside lawless zones, rivalry is economic and underground; fighting other players is opt-in (see Combat).

Assumed for now: "against each other" means mostly business rivalry and underground tricks, with player fights only in lawless zones or agreed duels.

## Resources, scavenging and crafting

The game runs on resources: everything a business sells or a settlement builds starts as something gathered from a risky world. That gives the game three loops: go out and gather, come back and build, then trade and run businesses.

&#91;embedded content: resource chain · from the ground to the customer\]

What you earn buys better gear and vehicles, which lets you reach riskier sites with better loot.

### Resources and gathering

Resources come in three tiers: raw material from the land and the ruins, processed goods made at stations, and advanced parts that need skill, power and blueprints.

| Tier | Examples | Where it comes from |
| --- | --- | --- |
| Raw | Scrap metal, timber, stone, fuel, water, food, rubber, cloth, electronic scrap, chemicals | Scavenging wrecks and ruins, harvesting, farming, drawing fuel and water |
| Processed | Steel bar and plate, planks, concrete blocks, refined fuel, wire, circuit boards, batteries, rope | Stations at your base, or bought from players and NPC markets |
| Advanced | Engine parts, machinery, solar panels, drone parts, holo emitters, military tech | Crafted with high skill, power and blueprints; rare finds in restricted zones |

Ways to gather:

- **Scavenge:** strip car wrecks, ruined houses, abandoned farms and crashed convoys with hand tools. Better tools (cutting torch, battery grinder) get more out of each site.
- **Salvage zones:** restricted military areas, bombed factories and the old docks hold the best loot and the most risk.
- **Harvest:** fell timber, quarry stone, dig clay, collect rainwater, draw fuel from the tanks of wrecks.
- **Produce:** farms grow food and biofuel crops; wells and rain tanks give water.
- **Trade:** NPC supply convoys, market days in town and other players.
- **Carry it home:** everything has weight. Backpacks, van, trailer and flatbed set how much one trip can bring back, so vehicles matter from day one.

### Risk and the environment

The best resources sit where the world is most dangerous, so every trip out is a choice between safe and poor or risky and rich.

| Hazard | What happens | How you deal with it |
| --- | --- | --- |
| Weather | Storms, estuary floods and snow on the moors close roads and damage what's left outside | Weather radio, sheltered storage, timing trips |
| Unstable ruins | Floors and walls give way; you get hurt and drop what you're carrying | Props and supports, a quick look before you go in |
| Unexploded ordnance | Marked fields and roads that must be cleared or avoided | Detector, clearance skill, or paying someone who has it |
| Contamination | Chemical sites and burnt-out depots hurt you over time | Protective suit and mask, short visits |
| Night and cold | It's dark and cold, and things are harder to find | Lights, warm kit, getting home before dark |
| Breakdowns | Your vehicle dies miles from home, full of loot | Spares, a roadside kit, a friend with a tow rig |
| Scavenger gangs | NPC gangs strip unguarded caches and shadow loaded vehicles in bad areas | Fences, lights, guard dogs, alarm drones; travelling in convoy; outrunning them or fighting them off |

Getting hurt means time out and a medical bill, not losing your character. You might drop some cargo where it happened, and can go back for it.

**Looting rules**

- Sites refill over time, and world events (a convoy crash, a storm uncovering a ruin) create new ones.
- Riskier sites hold better and rarer loot.
- Outside lawless zones, players can't take each other's belongings by force. They race each other to sites, outbid at markets, and in the underground can hack locks or tip off gangs, which raises heat.

### Combat: the right tool for the job

Fighting is melee only, with no guns. Everything you fight with is a tool you work with or something you built, so the best fighters are also the best makers.

| Part | Options | What it does at work | What it does in a fight |
| --- | --- | --- | --- |
| Head | Hammer, hook, blade, pry bar, cutting disc | Breaks, pulls, cuts or levers during scavenging | Sets the attack style: heavy, fast, reach or stagger |
| Haft and grip | Pipe, timber, steel tube, wrapped or padded | Weight and reach | Speed versus hitting power |
| Tech mod | Shock coil, heated edge, magnet, battery hydraulics | Tests circuits, cuts metal faster, pulls loot, cracks locks | Stuns, burns through armour, disarms, hits harder |
| Finish | Paint, wraps, trophies, holo-glow | Recognisable on sight | Purely looks: every weapon is unique |

- **Gadgets, not guns:** flash and smoke canisters, an EMP pulse that stops drones and gang vehicles, nets, caltrops for chases, alarm drones and decoys.
- **Armour:** crafted from scrap: plates, padded jackets, welding masks. Heavier armour protects more but slows you and eats carrying weight.
- **Vehicles:** bull bars, plated rigs and spiked wheels for ramming and chases on moor roads. A disabled rig can be towed home.
- **Who you fight:** NPC scavenger gangs at salvage sites and on bad roads, feral dogs in ruins, and raids on your settlement, which settlers trained as guards help defend.
- **Getting downed:** you're knocked out and wake at your base or a medic, minus some carried loot left where you fell. You never lose your character.
- **Fighting players:** only in lawless zones (restricted military areas and the old docks at night) or agreed duels. Elsewhere players can't hurt each other.
- **Combat skill** improves with use like any other skill, so a scavenger who goes into dangerous places a lot gets good at it.

### Crafting

Crafting turns what you gather into the processed goods, parts and structures that businesses and settlements run on.

- **Stations:** each one opens a set of recipes: workbench, forge and welding bay, sawmill, machine shop, electronics bench, kitchen, and later a fabrication plant. Your skills decide which stations appear in your build menu.
- **Recipes:** a recipe needs inputs, a station, time, and often power. For example, scrap metal at a forge makes steel bar; steel bar, wire and a motor at the machine shop make a car lift.
- **Blueprints:** advanced recipes come from blueprints found in salvage zones, bought from contacts, hacked from military data drives (signals engineers), or learned at the training academy.
- **Quality:** skill and material grade set the quality of what you make. Better parts last longer and sell for more, so a skilled crafter has a real reason to sell to other players.
- **Repair over replace:** almost anything broken can be stripped back into parts and materials, which suits a world where new goods are scarce.

## DIY building: the sandbox

Building is freeform, in the spirit of Garry's Mod: any part can be attached to any other, and if it works, it works. Rigs, machines, workshops and whole settlements are made the same way, from salvaged pieces.

| Tool | What it does |
| --- | --- |
| Salvage tool | Breaks anything down into parts and raw materials: the recycling half of the loop |
| Grab | Lift, carry, rotate and place parts, with physics |
| Weld | Joins two parts permanently (needs the welding skill and fuel or power) |
| Bolt | Joins parts so they can be unbolted later; quick, weaker than a weld |
| Axle and hinge | Makes wheels spin, doors swing and arms move |
| Rope and winch | Ties, tows and lifts |
| Wire | Connects power: generators to machines, batteries to motors, switches to lights |
| Paint and badge | Colour, stencils and scavenged badges, so your creations look like yours |

- **Function, not form:** the game checks what a creation can do (does it roll, does it have power, is it a working lift), not whether it looks like a standard item. A workbench can be a door on two oil drums.
- **Snap points and free placement:** parts have snap points for quick, neat building, and free placement for anything weird.
- **Physics with limits:** creations obey weight, balance and joint strength, so a badly braced crane tips over. Joint strength depends on skill and the tool used.
- **Recycling loop:** anything built can be salvaged again, losing a little each time, so nothing is wasted and the world gets rebuilt from its own scrap.
- **Blueprints:** save any creation as a blueprint to rebuild it, if you have the materials, or share it with other players.

## Community creation and mods

Players get the same tools the developers use, so the community can build the game outwards.

- **Blueprint sharing:** share rigs, machines, buildings and tool-weapons with friends, or publish them to a creation workshop (Steam Workshop on PC, an in-game browser everywhere).
- **Foundations:** community-made starting setups, such as a different junkland layout, a starting rig, a scenario ("get a convoy across the moor") or a challenge mode.
- **Content mods:** new parts, items, recipes and faults added as data packs, with no coding needed, because all game content is data.
- **World mods:** custom seeds, terrain presets and hand-made maps.
- **Script mods (later):** a sandboxed scripting layer for new behaviours and game modes, kept safe so mods can't harm players' devices or accounts.
- **Mods in multiplayer:** a shared world lists the mods it uses, and joining players download them automatically. Published content has reporting and moderation.

## Settlement, power and technology

Each player's base plot can grow from a tent into a town, like a city builder: provide shelter, water, food, power, safety and work, and NPC settlers move in, staff your businesses and become your customers. Every player grows theirs however they like.

| Tier | What you need | What it unlocks | Settlers (first guess) |
| --- | --- | --- | --- |
| Camp | A claimed plot | Shelter, workbench, storage | Just you |
| Yard | Workshop and a generator | Your first business, first hire | 1 to 3 |
| Hamlet | Housing, water and food for settlers | A second business, a market stall | 5 to 15 |
| Village | A power grid and a road link | Several businesses, settler specialists, trade deals | 20 to 50 |
| Town | Safety, services and a happy population | Holo tech, a trade hub, convoy routes | 50 and up |

**NPC settlers**

- Settlers arrive when your settlement meets their needs, and leave if it stops.
- Each has a few skills. Hire them to run stations, drive deliveries or guard the yard while you're out gathering.
- They're also customers: they trade for food, get their cars fixed, and pay their way in goods and labour.

**Land and independence**

- **No rent:** land is owned, funded and maintained by whoever holds it, a player or an AI settlement. Keeping it running costs upkeep, fuel and wages, not rent.
- **Growing your land:** claim unowned ground nearby, or buy plots from neighbouring settlements, players or AI.
- **Every settlement is a small civilisation.** Player and AI settlements alike can stay independent or branch out: trade pacts, alliances, shared defence, merging into one town, or rivalry.
- **Actions decide which way it goes.** Each settlement remembers how you've treated it, through fair trade, help in a raid, broken deals or underground tricks. AI settlements grow, ally and compete with each other too, so the region's map of friends and rivals changes over time.

**Power**

- **Sources:** a diesel generator first (fuel-hungry and loud), then a wind turbine (the moors are windy), a water wheel on a river, and later solar panels.
- **Storage and cables:** batteries smooth out supply, and cables carry power across your plot. Overload the system or run out of fuel and the lights go out.
- **Selling power:** spare power can be sold to neighbouring players or the NPC town, which makes power a business in its own right.

**Technology eras**

1. **Scrap:** hand tools, a generator, a workbench.
2. **Workshop:** machines, welding, the car lift.
3. **Industrial:** fabrication, a power grid, heavy vehicles.
4. **Restored:** wind and solar grids, drones, holographic signs.
5. **Frontier:** military salvage, advanced hacking, rare tech.

Each era needs a settlement tier, the right blueprints and the skills to use them.

**The Mad Max edge**

- Settlements are built from what's left: walls of car doors and shipping containers, watchtowers with floodlights, warning paint on everything.
- Vehicles become rigs: welded from salvage, with armour plates against hazards and gangs, extra fuel tanks and roof racks.
- Fuel is precious, and convoys link settlements and carry trade.
- The Clear Line look stays, with more rust, layered scrap and hazard stripes.

## Skills

Skills are grouped into six families. Each skill runs from level 1 to 5, rises through use and training, and opens stations, mods and jobs. A soft cap on total levels means nobody masters everything, so players need each other.

| Family | Skills | Opens |
| --- | --- | --- |
| Vehicles | Mechanics, welding, driving, recovery | Lift, welding bay, tow rig, winch, flatbed |
| Electronics | Electronics, hacking, power | Electronics bench, car computer bench, generator wiring, drones |
| Making | Fabrication, carpentry, machining | Forge, sawmill, machine shop, fabrication plant |
| Land | Farming, livestock, foraging | Polytunnel, barn, smokehouse, biofuel crops |
| People | Trading, cooking, leadership | Market stall, kitchen, more settlers and hires, better deals |
| Survival | Scavenging, combat, first aid | Better loot, tool-weapon mods, faster recovery after a knock-down |

## The region over time

The war's end plays out across in-game months. The region recovers in four phases, and what players do speeds it up or holds it back in their area.

1. **Ceasefire:** scarce goods, checkpoints everywhere, most roads restricted. Fuel is king.
2. **Thaw:** convoys run again, the first districts reopen and refugees arrive looking for work and homes.
3. **Rebuild:** grid power returns to towns, trade hubs form and bigger contracts appear.
4. **Peace:** holographic tech becomes common, old military zones open to salvage, and the frontier moves to the edges of the map.

**World events** keep each day different: a convoy crash full of salvage, a storm that uncovers a ruin, a fuel shortage that doubles fuel's value, a market day in Graft, a military surplus auction, a gang pushing into new roads, or a family of refugees asking to settle on your plot.

## Relations between settlements

Every settlement, player or AI, keeps a standing with everyone it deals with, from **hostile** through **wary**, **neutral** and **friendly** to **allied**.

| What raises standing | What lowers it |
| --- | --- |
| Fair trades and kept contracts | Rip-off trades and broken contracts |
| Repaid favours | Favours left unpaid |
| Help in a raid or a breakdown | Underground tricks that come to light |
| Gifts at the right moment | Fighting their people in lawless zones |

- **What standing opens:** friendly settlements trade better and share leads; allies accept each other's scrip, run joint convoys, defend each other and can merge into one town.
- **AI settlement character:** each AI settlement has a flavour that shapes how it reacts. For example, a farming co-op values fair trade, an ex-military depot values order and keeps its word, a scavenger clan respects nerve, and dockside traders love a deal but hold grudges.
- **The map changes:** AI settlements also ally, feud and merge with each other, so the region's politics shift even when you're not looking.

## First mission: Get it running in the junkland (0.1)

You start at the very bottom, alone in a **junkland**: a hollow in the moors where the war's broken machines were dumped. There's a dead rig, a bag of hand tools and mountains of scrap. The first mission is to tear things down, build your first machines with the DIY tools and get your rig running. Then you head out across the moor.

**Where you start**

- **The junkland:** heaps of wrecked rigs, burnt-out army trucks, dead generators, a toppled pylon, shipping containers and turbine blades, half sunk in heather and peat. Mist in the mornings, wind always.
- **Your dead rig** sits in the middle (in 0.1 a box-van rig on an old Brennan chassis; later, the rig you pick in character creation).
- **Almost nobody around:** the only person nearby is Mags, who lives in a caravan at the edge of the hollow. Further off across the moor is the tiny hamlet of Graft. Hob Tor, a gritstone outcrop, watches over the hollow, a beck runs through it with a ford, and a track climbs out to the old moor road.
- **Kit:** a bag, 1 fuel can, 1 food crate, basic hand tools (wheel brace, socket set, multimeter) and the **salvage tool**, which breaks anything down. Everything else is found, recycled or made.

**What's wrong with your vehicle** (the four repair faults, on your own van)

| Problem | Found by | Fix |
| --- | --- | --- |
| Flat, dead battery | Measure: no voltage | Charge it on a salvaged generator, or pull a better one from a wreck |
| Missing front wheel | Look | Strip a matching wheel from a wreck |
| Seized, worn brakes | Look and measure: pads at 0 mm | Scavenge pads and clean the caliper at the workbench |
| Holed exhaust and an empty tank | Listen; look at the fuel gauge | Swap an exhaust section from a wreck; siphon fuel from wreck tanks |

**Steps**

1. **Inspect your rig.** Inspect mode fills the job notebook with what's wrong: your rig is your first "customer".
2. **Salvage the junkland.** Break wrecks down into parts and raw materials (scrap, wire, timber, rubber) and siphon fuel. Everything has weight, so it takes several trips.
3. **Build with the DIY tools.** Weld and bolt salvaged pieces into a workbench, a trolley jack and a generator frame, or anything else you can think of. The game checks that a thing works, not how it looks.
4. **Fix or rebuild the rig.** Swap in a wheel, pads and an exhaust from the wrecks and charge the battery on your generator, or weld on something better entirely.
5. **Make a tow rope** at the workbench.
6. **First drive:** out of the junkland and up onto the moor road.
7. **Trade with Mags at her caravan: spare scrap for fuel. She mentions a lorry cab stranded on the old moor** road.
8. **Find Tomasz,** tow him back to the junkland and fit a battery: your first customer, found by you.

**Done when:** the rig runs, you've built at least three things with the DIY tools, and you've completed one job you found yourself.

In 0.2 you turn your corner of the junkland into a workshop, built freeform from what you salvage, and find more customers on the moor roads and in Graft.

## The garage loop (0.2)

Once the van runs, the player builds a small car garage on their plot in Graft, with NPCs running everything else. The aim is one complete, fun loop.

1. **Find the job.** You spot a stranded car, read a note on the Graft job board, or get flagged down: each comes with a fault and a complaint ("it squeals when I brake").
2. **Diagnose.** The player inspects the car (look, listen, test drive, scan tool) and finds the faulty part. Better skill shows more clues.
3. **Quote.** The player offers a trade: goods or a favour. Too high and the customer walks off to the NPC garage; too low and there's no profit.
4. **Buy the part.** It's ordered from the NPC parts shop down the street, with a short wait or a walk to collect it.
5. **Fit it.** Hands-on repair: remove the old part and fit the new one, step by step.
6. **Get paid.** The customer test-drives and pays. Quality affects the tip and reputation.
7. **Next customer.** Reputation brings more and better jobs.

What's in 0.2:

- One street: the player's garage, an NPC parts shop, an NPC rival garage.
- Your work van and a tow rope: drive out to a broken-down car and tow it back.
- Four faults (brakes, puncture, exhaust, battery) on one or two invented car models.
- Customers pay in goods (fuel, food, parts) or a favour; parts, fuel and upkeep cost goods. A simple trade screen with a balance meter.
- A simple mechanic skill that goes up with each job.

Left out of 0.2: other businesses, multiplayer, the scrapyard, training courses, buying cars.

### 0.1 numbers (first guesses)

These are starting values for the first build, meant to be changed after playtesting. Trade values are counted in an internal unit, **V**. Players never see the number, only the balance meter and goods. One fuel can is worth 10 V.

**Goods**

| Good | Trade value | Notes |
| --- | --- | --- |
| Fuel can | 10 V | The common good; also what the van runs on |
| Charged battery | 25 V | The second common good; also a part for the flat-battery job |
| Food crate | 8 V | Trade good only in 0.1 (no hunger yet) |
| Scrap metal, per bundle | 2 V | From the wreck field |
| Small favour | about 20 V | Logged in the favour ledger |
| Big favour | about 60 V | Not offered in 0.1 jobs, only in story moments |

**Starting kit:** a bag, 1 fuel can, 1 food crate and basic hand tools (wheel brace, socket set, multimeter) and the salvage tool. Your rig doesn't run yet; everything else is scavenged or made. The job values below apply from your first customer onwards.

**The four 0.1 jobs**

| Job | Part from the NPC shop | Part scavenged | Labour worth | NPC rival's rate (the ceiling) |
| --- | --- | --- | --- | --- |
| Worn brake pads | 20 V | About 8 V of effort, 50–90% condition | 25 V | 50 V |
| Slow puncture | Patch kit 3 V | Not needed | 12 V | 20 V |
| Blown exhaust | Exhaust section 18 V | About 6 V of effort, 40–80% condition | 20 V | 45 V |
| Flat battery (stranded) | Battery 25 V, or a jump start for 0 V | Rarely charged | Tow and fit 20 V, jump start 10 V | 55 V tow and replace, 15 V jump |

**Rules of thumb**

- **Accepting an offer:** the customer accepts anything at or under the rival's rate. Up to 20% over, the chance shrinks as your reputation falls. More than 20% over, they leave.
- **How they pay:** NPCs pay from their own goods to the agreed value (mostly fuel, food and scrap), or offer a small favour instead.
- **Fuel use:** about one can per 15 minutes of driving; towing doubles it. A drive across Graft takes about a minute.
- **Upkeep:** the garage generator burns about one can per in-game day when the lift is used.
- **Day length:** one in-game hour equals one real minute, so a day lasts 24 minutes. Night runs from 20:00 to 06:00, and sleeping skips it.
- **Skill:** 10 points per job, plus 5 if fixed first time, minus 5 for a comeback. Levels at 50, 150, 300 and 500 points. Each level widens the torque green zone (12% at level 1 up to 24% at level 5) and speeds hold-to-undo by 10%.
- **Reputation:** 0 to 100. A good job adds 5, a fast one 2 more, and a comeback or wrong part costs 10.
- **Wreck field:** each wreck holds 2 to 4 useful parts and refills every 2 in-game days.
- **Pacing target:** first job found within 5 minutes of starting; a 30 to 45 minute session covers about 8 jobs.

### 0.1 content list

Everything the first build needs, kept small on purpose. All names are invented.

| Kind | Items |
| --- | --- |
| Vehicles | Your dead box-van rig (on an old Brennan chassis), the first thing you fix; customer rigs built from pre-war Kestrel and Halden parts; 3 to 4 wrecks of those models in the wreck field |
| Parts | Front brake pad set, exhaust mid-section, tyre patch kit, spare tyre, car battery |
| Tools (owned from the start) | Wheel brace, socket set, piston tool, pad gauge, multimeter, tyre gauge, tow rope |
| Goods | Fuel cans, charged batteries, food crates, scrap bundles |
| Places | The junkland in a fold of the moor (your start and plot), one moor road, a gritstone tor and a beck. From 0.2, Graft across the moor: Dobson's Motor Factors (NPC parts shop); Hartley's Garage (NPC rival); the café with the job board; the wreck field behind your plot; a stretch of A-road out of Graft |

**People of Graft (0.1)**

- **Mags** lives in a caravan at the edge of the hollow among her scrap and swaps. She's your trade partner and the source of gossip.
- **Tomasz** is a convoy driver whose broken-down lorry cab is your first tow job.
- **Graft (from 0.2)** is a tiny hamlet across the moor with a handful of people: Ada Dobson's parts stall, Ray Hartley's garage (the NPC rival) and Nell's café with the job board.
- **Keep it sparse:** a few people, far apart. The moor should feel empty, and every person you meet should matter.

**First 15 minutes**

1. Wake in the junkland. Wind, mist, scrap everywhere, and a dead rig.
2. Inspect the rig: four problems in the notebook.
3. Salvage a wheel, pads, an exhaust section, scrap, wire, timber and fuel.
4. Weld and bolt together a workbench, a jack and a generator frame; charge the battery.
5. Fit the parts, make a tow rope, start the rig and drive up onto the moor road.
6. Trade with Mags at her caravan: scrap for fuel, and news of a lorry cab stranded on the old moor road.
7. Find Tomasz, try a jump start, tow him back and fit a battery. He pays in goods and owes you a small favour.

### Controls, accessibility and saving

- **Keyboard and mouse:** WASD to walk and drive, mouse to look, **E** to interact and hold to undo or tighten, **F** for inspect mode, **Tab** for the job notebook, **I** for inventory, **R** to hook up a tow, **Esc** for the menu. Controller support comes later.
- **Accessibility from day one:** remappable keys, a toggle option for every hold action, adjustable text size, highlights that use shape as well as colour, subtitles for every NPC line, and a relaxed setting with a wider torque green zone.
- **Saving:** autosave every in-game morning and after each job, plus one manual slot. Even in 0.1, a save is the seed plus everything that's changed.

## Garage loop in detail

A job is a short story with a beginning, a middle and an end. You get the car in, work out what's wrong, get the part, fit it and get the car back to its owner. Each stage is hands-on, and each one can involve another business. The design takes the best-loved parts of existing car games and leaves out what players find tedious.

| Game | What players enjoy | What we take | What we avoid |
| --- | --- | --- | --- |
| [Car Mechanic Simulator](https://store.steampowered.com/app/2692660) | Unbolting and replacing parts, a clear job list, diagnostic tools; the 2026 entry adds co-op, a used-parts market and a junkyard | Part-by-part repair, part condition, test drive after the fix | Long menu lists, the same job over and over |
| My Summer Car | Everything is physical; you build and fix a car bolt by bolt | Parts you actually carry and fit; a forgotten bolt has consequences | Punishing difficulty and losing everything |
| [Motor Town: Behind the Wheel](https://store.steampowered.com/app/1369670) | Driving as work: tow truck and cargo jobs, companies that hire AI or real players | Towing and deliveries as real driving jobs; hiring players | Long empty drives with nothing to do |
| Jalopy, Mon Bazou | Keeping one beloved old vehicle alive | Your own work van that needs looking after | A pace so slow it drags |
| Junkyard games | Digging through wrecks for a treasure part | Hunting used parts at the scrapyard | Sorting junk for hours with no goal |

### The job journey

&#91;embedded content: job journey · 7 stages, 3 ways to get a part\]

If the test drive shows the fault is still there, the job goes back to diagnosis, and the wasted part is the lesson.

### Driving and towing

At first nobody knows you, so work doesn't come to the garage: you go out and find it. As your reputation grows, customers start coming to you.

- **Finding work early:** the job board in Graft, cars broken down on the roads, someone flagging you down, a problem overheard at the café or the market.
- **Stranded cars:** fix it at the roadside (jump start, tyre swap) for a quick trade, or tow it back for a bigger job.
- **Once you're known:** walk-ins at the garage, call-outs over the radio, and drop-offs from NPC or player recovery trucks.

Towing:

- **Early on:** a tow rope or tow dolly behind your van. It's slow and twitchy, and you have to drive carefully.
- **Later:** a flatbed recovery truck. You winch the car on and strap it down in a short hands-on step; a badly strapped car can shift and get damaged.

After the fix:

- **Test drive:** a short route to check the fault has gone. Some faults only show while driving, so the test drive doubles as diagnosis.
- **Return:** the customer collects it, or you deliver it back for a tip and reputation, then get a lift or taxi back.

Your **work van** carries tools, parts and a roadside kit in limited space. It needs fuel and the occasional repair of its own. The city stays compact, so drives last a minute or two and never feel empty.

### Diagnosis

Diagnosis is a small detective puzzle: the customer's complaint points at a few suspects, and you gather clues until one is left. It is never a highlight that simply says which part to replace.

| Clue type | How you get it | Example |
| --- | --- | --- |
| Look | Inspect with the car on the lift or bonnet up | Brake pad worn to the metal, oil leak, bulge in a tyre |
| Listen | Engine running, or on the test drive | Squeal when braking, rattle over bumps, knocking engine |
| Feel | Test drive, pedal and steering | Car pulls to one side, vibration at speed, soft brake pedal |
| Scan | Plug the scanner trolley into the car | Fault code for a sensor or charging problem (not every fault has one) |
| Measure | Multimeter, tyre gauge, pad gauge | Battery voltage low, tyre pressure low, pad thickness |

- A **job notebook** collects each clue and crosses off suspects, so the player can see their reasoning.
- **Skill** helps: a trained mechanic spots clues faster and sees hints a beginner misses.
- **Wrong calls cost:** trading for the wrong part wastes goods, and a car returned unfixed comes back with an unhappy customer and a hit to reputation.

### Hands-on repair

Repairs feel physical but never fiddly: you see every bolt and part, but one held action handles a group of fixings, and the game always shows what's in the way.

**Inspecting**

- Walk up to the car and press a key to enter **inspect mode**. The camera orbits one area at a time: each wheel, the engine bay, the underside (on the lift) and the dashboard.
- Hovering a part draws a thin teal outline and its name. Clicking it shows what you know: a beginner sees "looks worn", an expert sees "about 10% left".
- Anything you check is written to the job notebook automatically.

**Taking things apart**

- Every part knows what has to come off first. A blocked part says so ("Remove the wheel first"), so the player is never stuck guessing.
- The car must be raised on the lift or a jack before wheels come off.
- **Hold to undo:** pick a fixing group (the four wheel nuts, the two caliper bolts) and hold the key. The bolts spin out one after another. Better tools, such as an impact gun, make it faster.
- Each step needs the right tool: wheel brace or impact gun, socket set, piston tool, gauges. If you don't own one, you can't do that job yet.
- Removed parts go into a **parts tray** on the bench, so the old part can be compared with the new one, sold for scrap, or rebuilt.

**Putting it back together**

- Refitting runs in reverse. Each fixing group is tightened with a quick **torque moment**: hold until the marker sits in the green zone.
- Too loose and the test drive shows it (a rattle, a wobble, a clunk). Too tight can strip a bolt, which costs a replacement.
- A job checklist tracks fixings ("3 of 4 wheel nuts tight"). Experts get a warning before lowering the car; beginners don't.

**Mid-job surprises**

- Some jobs hide a second problem found during the work, such as a scored disc behind worn pads.
- You phone the customer to approve the extra work and price. Whether they say yes depends on the price and how much they trust you. Doing unapproved work means they won't pay for it.

**Measuring and scanning**

- Gauges are quick actions with a reading: pad gauge on the pad, probes on the battery terminals, tyre gauge on the valve.
- The scanner plugs in under the dashboard and shows fault codes with a plain-language hint. Higher skill gives clearer hints.

**Skill in practice**

|  | Beginner | Expert |
| --- | --- | --- |
| Speed | Slower hold-to-undo and torque | Faster, with a wider green zone |
| Inspecting | Vague descriptions ("looks worn") | Condition shown as a percentage |
| Mistakes | No warning about loose fixings; more stripped bolts | Warned before lowering the car |
| Jobs | Simple faults only | Advanced faults and machine work unlocked |

### Worked example: a front brake pad job

The customer says: "It squeals when I brake." The whole job should take about 3 to 5 minutes of real time (a first guess, to be tuned in playtesting).

1. **Take the job.** The customer hands over the keys at the counter and the car is parked in the bay. The notebook opens with three suspects: pads, discs, caliper.
2. **Listen.** A quick drive round the block: a squeal when braking, loudest at the front left. The notebook marks the front-left corner.
3. **Raise it.** Drive onto the lift and raise the car.
4. **Look.** Inspect the front-left wheel through the spokes. The pad looks thin (an expert sees about 10% left).
5. **Wheel off.** Hold to undo the four wheel nuts with the wheel brace; the wheel goes to the floor beside the car.
6. **Measure.** The pad gauge reads 2 mm, so the pads are worn out. The disc is smooth and the caliper moves freely. Two suspects are crossed off and the fault is confirmed.
7. **Quote.** Offer a trade for parts and labour: fuel, food, goods or a favour. The customer accepts, or pushes back if it's worse than the rival garage's.
8. **Get the parts.** Check the shelf; if there are no pads in stock, walk to the parts shop and buy a front pad set.
9. **Strip it.** Hold to undo the two caliper bolts, swing the caliper up and slide the old pads out into the tray.
10. **Fit.** Push the caliper piston back with the piston tool, slide in the new pads and refit the caliper bolts, landing the torque marker in the green.
11. **Wheel on.** Refit the wheel and torque the four nuts. The checklist confirms 4 of 4.
12. **Surprise (sometimes).** The other side's disc is badly scored. Phone the customer: they approve the extra disc job or decline it.
13. **Test drive.** Lower the car and take the same route. No squeal means the job is done. A missed nut gives a wobble, so it's back into the bay.
14. **Hand over.** The customer collects and pays. Speed and quality set the tip and reputation, and the job adds mechanic skill.

The old pads stay in the tray for scrap or as proof of the work.

### Sourcing, ordering and making parts

Every part has three ways in (buy it, find it used, or make or rebuild it), each trading goods against time.

| Source | Trade value | Speed | Quality | Notes |
| --- | --- | --- | --- | --- |
| NPC parts shop (walk in) | Medium | Instant if in stock | New | Common parts only; stock runs out |
| Order by phone app | Low to medium | Next morning, or pay for express | New | Widest range; a delivery van drops it at the garage |
| Player parts shop | Set by the player | Instant | Varies | Can beat the NPC on price or stock rare parts |
| Scrapyard (used) | Lowest | You strip it yourself | Used, 30–90% condition | Finds rare and old parts |
| Make or rebuild | Materials only | Takes workshop time | Depends on skill | Best profit; only some parts |

- **Part quality:** every part has a condition and a grade (used, budget, original, performance). Better parts last longer and please customers more.
- **Rebuilding:** strip a worn or used part and bring it back to life. Examples are skimming warped brake discs on a lathe, fitting a rebuild kit to a tired alternator, or cleaning and repainting a used part.
- **Making:** fabricate simple parts from raw material, such as welding a new exhaust section or cutting a bracket from sheet steel.
- **Workshop machines** unlock over time: parts washer, bench grinder, welder, brake lathe, fabrication bench. Each one has a short hands-on step, like running a weld bead along a line.
- **Links to other businesses:** metal comes from the scrapyard or metal fabricator, and rebuilt parts can be sold to other players. That is the first step of the supply chain.

### Faults for the first builds

Eight faults cover the first three builds: four simple ones for 0.1, then four that need driving, scanning or workshop machines.

| Fault | Customer says | Key clues | Fix | How you find it | Build |
| --- | --- | --- | --- | --- | --- |
| Worn brake pads | "It squeals when I brake" | Listen: squeal; Look: thin pads | Replace pads | Job board, or flagged down | 0.1 |
| Slow puncture | "A tyre keeps going down" | Measure: low pressure; Look: nail in tread | Patch or replace tyre | Job board, or flagged down | 0.1 |
| Blown exhaust | "It's really loud" | Listen: roar; Look: hole in pipe | Replace section (weld a patch from 0.5) | Heard it coming down the street | 0.1 |
| Flat battery | "It won't start" | Measure: low voltage; Look: corroded terminals | Replace battery, or jump start at the roadside | Stranded on the road: tow it in | 0.1 |
| Warped brake discs | "The wheel shakes when I brake" | Feel: shake on test drive; Measure: disc run-out | Skim on the lathe or replace | Walk-in, once you're known | 0.5 |
| Failing alternator | "The battery keeps dying" | Scan: charging code; Measure: low voltage with engine running | Replace or rebuild alternator | Radio call-out | 0.5 |
| Worn drop link | "It clunks over bumps" | Listen: clunk on test drive; Look: split rubber | Replace drop link | Walk-in, once you're known | 0.5 |
| Stuck thermostat | "It overheats in traffic" | Feel: gauge climbs on test drive; Scan: temperature code | Replace thermostat, top up coolant | Tow-in | 0.6 |

### Finding cars to buy, fix and sell

As well as customer jobs, the garage can buy cheap cars, restore them and sell them on. There are four ways to find one, running from safe to cheap and risky.

| Source | How it works | Trade value | Risk | Build |
| --- | --- | --- | --- | --- |
| Found in the world | Abandoned cars and barn finds hidden around the city and countryside, tracked down from rumours and phone tips; you tow it home | Free, or a small fee to the owner of the land | Low; the car's condition is a gamble | 0.6 |
| Junkyard | Rotating stock of whole wrecks and half-working cars | Low | Low; parts are often missing | 0.6 |
| Contacts | People in your phone (NPCs, later players) call with private sales, part-exchanges and auction tips; better relationships bring better deals | Fair | Low | 0.6 |
| Illegal route | A shady dealer sells cars and parts with no papers at very low prices | Very low | High: police checks, the car can be seized, fines, and a hit to your reputation | 0.9 |

How the illegal route works:

- Every car has registration papers. Illegal cars come with none, or with dodgy ones.
- Each dodgy deal raises your **heat**, which cools over time. High heat brings police spot checks, and customers or rival players can report you.
- Getting caught means the car is impounded, a fine, and a drop in public reputation.
- A separate **underground reputation** unlocks rarer deals. It's a risk-and-reward path for players who want it, never required.

Selling: list the car at a dealership (NPC or player) or sell privately through your phone. Condition, rarity and clean papers set the price.

## Economy: trade, services and favours

There is no money. The old currency died with the war, so everything runs on **trade**: goods for goods, services for services, and favours owed. Every good and service has a trade value that moves with scarcity, and NPCs set the floor and ceiling of what's fair.

**How you pay and get paid**

| Way to pay | Example | Notes |
| --- | --- | --- |
| Goods | Two cans of fuel and a crate of food for a brake job | Has weight, so payment has to be carried home |
| Common goods | Fuel cans and charged batteries | Accepted almost everywhere because everyone needs them; the closest thing to money |
| Services | "Fix my van and I'll tow your wrecks in for a week" | Agreed as a deal, done over time |
| Favours | "You helped in the raid; I owe you one" | Logged in your favour ledger and called in later |
| Settlement scrip (later) | Tokens printed by a settlement | Only worth what people trust that settlement to honour |

**The trade screen** puts both sides of a deal next to each other with a balance meter, so you can see at a glance whether an offer is fair, generous or a rip-off. Values change from place to place: fuel is worth more out on the moors than in a town with a depot.

**Favours and owing someone back**

- Helping someone, such as fixing their car, towing them home or defending their yard, can be paid with a favour instead of goods. Favours come in sizes, small or big, based on what the help was worth.
- Your **favour ledger** tracks who owes you and whom you owe. Call one in for goods, a job, help in a raid, an introduction to a contact or a tip about a salvage site.
- Owing a favour and never repaying it hurts your standing with that person and their settlement, and settlements talk to each other.
- A favour can be written down as an **IOU marker** and handed on: "Graft garage owes the bearer one tow." Trusted markers start to circulate like money, and that is how settlement scrip grows out of favours.

**Deals and contracts**

- Longer arrangements, such as fuel every week in exchange for keeping a convoy's trucks running, are written as contracts. Both sides can see what's due and when.
- Breaking a contract costs standing; keeping them builds trust that opens better deals.

**NPCs keep it fair**

- **DIY is always possible, but limited.** Untrained players can try simple jobs, but they're slower, can make things worse, and can't do advanced work.
- **NPC services are reliable but average.** They ask a fair trade and do decent work, but they're slow, with queues and waiting times. They never offer specialist work.
- **NPC rates are the ceiling.** No player can demand a silly trade, because the NPC is always the fallback.
- **NPCs carry unpopular services.** If no player runs a trade, the NPC keeps it going. When players pile in, the NPC becomes the budget option.
- **What comes in:** goods, services and favours from jobs, product sales, part-time work and NPC demand.
- **What goes out:** materials and fuel for upkeep and repairs on your buildings, power and vehicles; goods paid to settlers as wages; wear on tools; parts that break; training. There is no rent: land is owned outright.
- **NPC customers as a base:** a steady flow of NPC demand means a quiet world still pays; players are the profitable layer on top.

## Skills, training and the player path

Training for a trade takes real time and effort; that cost is what makes a skilled player worth paying.

1. **Arrive and claim a plot.** You're dropped somewhere on the map, alone, with your starting vehicle, a bag and a few cans of fuel.
2. **Create your character.** Your background and skill points set your build menu (see The start).
3. **Part-time work.** Delivery, waiting tables, shelf stacking or cleaning, for an NPC or a player business. It pays honest but modest goods while the base is tiny.
4. **Build your business.** Put up the stations your trade needs on your plot and take your first jobs.
5. **Train and branch out.** Courses at the training academy cost goods and time and open new skills and build options.
6. **Work with or against others.** Hire and be hired, trade, partner up, or compete for customers and salvage.
7. **Grow and specialise.** Bigger premises, staff, rare or specialist work.

There's no fixed order: these are the usual steps, and players choose their own way.

Skill improves both through training and through doing the work.

## Hosting and multiplayer roadmap

The game starts with no server costs: worlds live on players' own PCs until the game earns enough to pay for official servers.

&#91;embedded content: hosting roadmap · 4 steps, 3 gates\]

One player's game hosts the world and its copy is the truth; Steam lobbies handle friends joining. When the host logs off the world pauses, and "offline progress" (NPC sales while away) is worked out when it loads again. Worlds hold roughly 4 to 16 players, so early on this is a co-op business sim rather than a true MMO.

**Multiplayer-ready from day one**

Make Do is built as a multiplayer game from the first line of code, even while early builds are played solo. Online play itself is switched on once the core is fun.

- **No single "the player":** everything is tied to a player ID, so a world can hold one player or many.
- **Every action is a message** (pick up a part, undo a bolt group, offer a trade) sent to the simulation, even in single-player. Later those same messages travel over the network.
- **The simulation is the only authority:** clients only show what it says and ask it to do things, so cheating and desync problems are designed out early.
- **Ownership on everything:** every item, rig, plot, contract and favour records whose it is.
- **State can be saved, sent and loaded:** the whole world can be turned into data and back, which is what both saving and joining a friend's world need.
- **An early shared-world test** comes straight after 0.2: two players in one world (two browser windows, or two devices on the same Wi-Fi), each with their own plot and rig. Full host-and-join stays at 0.8.

## Platforms and synced progression

Make Do runs on PC and mobile with one linked account, and your progress follows you between them. Play on your PC in the evening, then check your trades and favours on your phone the next day.

**What syncs to your account**

| Synced everywhere | Lives with the world |
| --- | --- |
| Your character: background, skills, unlocks and blueprints | Solo worlds: your own cloud save, playable from any device |
| Your favour ledger and standing with players | Shared worlds: held by the host, joined from any device |
| Rig designs, weapon designs and cosmetics | Settlements, land and buildings stay in the world they're built in |

**Mobile play**

- **The same game, adapted controls:** a virtual stick to walk and steer, tap to interact, and **press and hold** for hold-to-undo and torque, which suits touch well. Inspect mode uses drag to orbit and pinch to zoom.
- **Readable on a small screen:** UI that scales and rearranges, with bigger tap targets and fewer panels open at once.
- **Lighter graphics settings:** fewer props, shorter view distance and a lower frame rate cap, which the flat Clear Line style handles well.
- **Short-session friendly:** quick trades, checking leads, crafting queues and the favour ledger work well in five minutes on a bus.

**How it's delivered**

- The web build plays in a phone browser first. Later it's wrapped as an app for the iOS and Android stores, alongside the Steam version on PC.
- Accounts and cloud saves need a small online service. That's a modest running cost, much lower than game servers, and it can start on a free tier.
- **Cross-play:** players on PC and mobile can share a world.

**Rules for building now, so mobile and sync slot in later**

- All input goes through one input layer (keyboard, controller and touch), never straight from keys to actions.
- UI is responsive from the start: it works at phone width and in portrait or landscape.
- Saves are split into a player profile and world saves, each with stable IDs, so they can move to the cloud without a rewrite.
- Nothing in the simulation depends on the platform.

## Tech plan

The game is a web-built 3D game, developed in Claude Code with the player as director and Claude as developer, the same way as LearnForge.

- **Engine:** Three.js (3D in the browser) with TypeScript, built with Vite. It needs no installs to test, and builds can be sent straight over.
- **Cartoon look:** toon materials plus outlines, low-poly models, placeholders first.
- **Driving later:** a physics library (such as Rapier) when cars need to be driven.
- **The key rule: the game logic is "server code" from day one.** All rules (trade, favours, jobs, parts, skills, NPCs) live in one simulation module that only takes actions in and gives the world state out. The 3D view just draws that state. In single-player the simulation runs on the same PC; in co-op it runs on the host; on a dedicated server it runs on its own. This means no rewrite between stages.
- **Saves:** the world saved as a file on the host's PC.
- **Steam release:** the web build wrapped as a Windows desktop app (Electron), with a Steamworks library for lobbies, friends joining and achievements. Steam charges a $100 fee per game, returned once the game passes $1,000 in sales.
- **Before Steam:** test builds on itch.io (free), with browser co-op through direct browser-to-browser connections (WebRTC).

## Build milestones

Each milestone ends with something playable; the next one only starts once the last is fun.

1. **0.1 Get it running.** Wake alone in a junkland on the moors with a dead rig. Natural moor terrain (hills, heather, a tor, a beck), almost no NPCs. Salvage anything with the salvage tool, build a workbench, jack and generator with the DIY tools (grab, weld, bolt), fix or rebuild the rig, make a tow rope, trade with Mags at her caravan, drive out to the old moor road and find your first customer (Tomasz's tow job). Walking, driving, towing, a simple trade screen and a save. Placeholder art.
2. **0.2 The garage loop.** Build your workshop freeform with the DIY tools from salvaged and traded materials. Graft, a tiny hamlet across the moor, appears with a handful of NPCs. Find customers yourself (the job board, stranded cars, being flagged down); diagnose, quote, fit and test drive the four faults on customers' cars; the favour ledger; skill and reputation. Ends with a first shared-world test: two players in one world on the same Wi-Fi, each with their own plot and rig.
3. **0.3 Scavenging and crafting.** Resources with weight and carrying limits, more scavenging sites, the first hazards (weather, unstable ruins, night), tools as melee weapons and the first scavenger gangs, forge recipes and the first vehicle mods (roof rack, tow rig, bull bar). Save your creations as blueprints and share them.
4. **0.4 Character and settlement.** Character creation with backgrounds, skill points and a starting vehicle (a dead one, to get running in the first mission); a build menu filtered by skills; structures and stations; generator cabling; the first NPC settlers; part-time work.
5. **0.5 Economy and the workshop.** Running costs (upkeep, fuel, wages), a rival NPC garage and reputation. Ordering parts by phone. The scanner, lathe, welder and the next three faults.
6. **0.6 Scrapyard, recovery and car flipping.** Strip wrecks at scale, a flatbed recovery truck, rebuilding and making parts, and buying, restoring and selling cars.
7. **0.7 World seeds.** Generate the region from a seed: terrain, towns and villages, roads, farms and barns, salvage zones, war-damaged and restricted areas, and base plots to be dropped onto.
8. **0.8 Host and join.** Friends are dropped onto random plots in the same world, then choose to team up or compete.
9. **0.9 The underground.** Police and registration papers, the shady dealer, heat, impounds, underground reputation and the shady side of hacking.
10. **Later:** community mod support and a creation workshop, linked accounts and cloud saves, the mobile app and cross-play, settlements growing up to towns, wind and solar grids, the full tech eras, tech mods for tool-weapons, vehicle combat, settlement raids, convoys and more businesses.

## Open questions

- [ ] Title chosen: Make Do; starting town: Graft. Check Steam and the web for name clashes before release
- [ ] City setting: going with a fictional estuary town loosely inspired by Hull (map on the Whiteboard)
- [ ] How do wages and permissions work when players hire each other?
- [ ] How much offline progress happens while the host is away?
- [ ] Free to play or a one-off price?
- [ ] Does it link to LearnForge (shared academy or world), or stand alone? Also confirm: player fights only in lawless zones and agreed duels

## Sources

- [Steam Direct Fee, Steamworks Documentation](https://partner.steamgames.com/doc/gettingstarted/appfee)
- [Car Mechanic Simulator 2026, Steam store page](https://store.steampowered.com/app/2692660)
- [Motor Town: Behind the Wheel, Steam store page](https://store.steampowered.com/app/1369670)
- Other games in the comparison table (My Summer Car, Jalopy, Mon Bazou, junkyard games) are described from general knowledge, not looked up.


## Community invention and shared creations

MakeDo should be expandable through player creativity. Players can assemble vehicles, machinery, buildings, tools and unusual inventions from supported components, then save and share them as blueprints. A blueprint shares a design, not a free finished object: the player still needs the materials, parts, skills and facilities to build it.

Blueprints can be private, shared with a group or settlement, or public. Players can create attributed variations of other designs. A future creation assistant may turn a plain-language idea into an editable blueprint using existing components; genuinely new component types or mechanics require a controlled content-pack and validation process, never arbitrary executable code in a shared server.

Do not penalise normal progression merely for using a community blueprint. Balance should come from the simulation (weight, power, traction, braking, durability, fuel, maintenance and cost). Shared worlds validate builds and consequential actions server-side; private and creative worlds can offer broader experimentation. Creative-world resources or altered state must not bypass the rules of a normal shared economy.

The detailed design, blueprint permissions, world types, assisted invention and multiplayer safeguards are in [Community invention and shared creations](docs/community-invention.md).

**Driving is a core gameplay pillar**, not just transport between activities. Vehicles enable exploration, salvage, recovery, hauling, deliveries, business and access to remote areas. Their weight, power, gearing, traction, suspension, condition and cargo should materially affect how they drive and what work they can perform.

 
## Economy rule: no money

MakeDo has no money or currency. There are no cash balances, coins, prices, banks, wages, rent, taxes, scrip or monetary wealth progression. All exchange is direct and contextual: items and resources, services and skills, favours and obligations, status and reputation. See `docs/living-world-systems.md` for the full exchange model. Remove any older references to money, prices, monetary balances or fixed barter conversions; those are superseded by this rule.

