# Make Do

## What this is
A survival-crafting sandbox and city builder with a business game at its heart. Core loop: scavenge anything, rebuild the world, with freeform DIY building like Garry's Mod and tools for the community to make their own creations and mods. Each player starts alone in a junkland on barren, empty Yorkshire-style moorland, in a fictional, Yorkshire-inspired region about 20 years ahead, as a war winds down (dales, moors, drystone walls, stone market towns, an estuary and old docks; holograms, hackable car computers, drones, military salvage; checkpoints and rationing). Every world is generated from a seed.

Three loops drive everything:
1. **Gather**: scavenge, salvage and harvest in a risky world (weather, ruins, gangs). Riskier places pay better.
2. **Build**: process and craft at powered stations, mod your vehicle, grow your plot from camp to town as NPC settlers move in.
3. **Trade**: run businesses (the garage first). There is **no money**: barter of goods, services and favours (favour ledger, IOU markers, contracts), with fuel cans and charged batteries as the goods everyone accepts, and settlement scrip later.

Other key rules:
- Combat is melee only, never guns: crafted, modular tool-weapons (head, haft, tech mod, finish) that also do real work, plus gadgets (EMP, flash, nets), scrap armour and vehicle ramming. Enemies are NPC gangs, feral dogs and settlement raids. Players only fight each other in lawless zones or agreed duels. Getting downed means waking at base minus some carried loot; never character loss.
- No rent: land is owned outright by players or AI settlements. Every settlement is a small civilisation that stays independent or branches out (trade pacts, alliances, merging, rivalry) depending on how others treat it.
- NPCs run every service from day one; players win customers by beating them on speed, value, quality or specialism. NPC rates are the ceiling for a fair trade.
- Skill is what you sell: six skill families (Vehicles, Electronics, Making, Land, People, Survival), levels 1 to 5, soft cap on total so nobody masters everything.

Full design: `design-doc.md` in this folder (an export of "Make Do: Game Design Document v0.1"; the live version is https://claude.ai/artifact/FoXnzNkaD3Kqtz5noFTTVe, which you cannot open, so always use the local file). The sections "First mission: Get it running (0.1)", "0.1 numbers", "0.1 content list", "Controls, accessibility and saving" and "Hands-on repair" are the spec for the first build; "The garage loop (0.2)" and "Garage loop in detail" come next.
Big picture, business map, town map and hosting roadmap: Whiteboard "Make Do": https://claude.ai/artifact/LXzbvWRXzVrSscQj882R65
Look, setting and screen mockups: "Make Do: Art Direction" canvas (the user can open it and describe or screenshot screens; you cannot open the link): https://claude.ai/artifact/JMPTxku9PnmvgQtXuPERmm (see: Clear Line, Time of day, Inside the garage, In-game HUD, Inspect mode, Fitting, Garage Street near-future Yorkshire, Trade screen, Phone and favour ledger).

Concept drawings (SVG) are in `docs/concepts/`; the current task list and status are in `NEXT.md` (keep it up to date).

## How we work
- The user is the director: they give ideas and decide. Claude is the developer, with room to be creative.
- The user is not an experienced coder. Explain each change in plain words, keep steps small, and say how to run or test the build.
- Use placeholders (simple shapes and blocks, made-up numbers) so building never stalls on art or details.
- Every milestone ends with something playable.
- Brands, car models, parts and places are invented but realistic. They can nod to real makers, with changed names.
- Vehicles are DIY rigs, never modern showroom cars: cobbled together from pre-war wrecks (welded tube frames, mismatched panels, scaffold-pole racks, cable-tied lights). Old makes (Kestrel, Halden, Brennan) survive only as parts and badges. A rig is built from modules (frame, engine, drivetrain, body, wheels) plus five mod slots (front, roof, rear, body, cabin). Model rigs as assembled modules so they can be swapped and mixed. Concepts: "Vehicles · DIY rigs" on the canvas.

## Tech decisions
- Three.js + TypeScript, built with Vite. It's a web build, so it runs in a browser with no installs.
- Look (director's change, Dec 2026): "3D pixel art", in the spirit of Teardown and Shadows of Doubt. Rigs, people, parts, junk and buildings are made of small cubes (6.25 cm for rigs and parts, 12.5 cm for the fixed world); the rig you're working on up close shows 3x finer cubes. The ground is NOT blocky: smooth rolling hills with soft colour patches and blemishes (it must never look like Minecraft). Light: one sun with a flat shadow tone, plus corner shading on cubes; time of day tints the whole palette. Palette: sand #EBD9B4, terracotta #D9744A, sage #A9C4A2, teal #3F8C8C, pale sky #DCEFF0, ink #1E1E24, gritstone #D8CDB8, slate #6E7681. UI: 1.5 px lines, flat fills, Josefin Sans headings, Karla body. Physics on loose pieces (salvaged parts, cut-off chunks) is where this is heading; full small-block destruction later. Code: `src/client/voxel.ts`. The old "Clear Line" look (flat colours, ink outlines) is still there with ?look=clear and is the source the cubes are made from.
- Third-person camera that moves in close for hands-on work (inspect mode orbits one area at a time).
- Physics library (e.g. Rapier) for driving and towing.
- Later: wrap as a Windows app (Electron) for Steam, with Steamworks for lobbies, friends joining and achievements. Test builds go on itch.io first.

## The one architecture rule
All game rules live in one simulation module (`src/sim/`) that has no rendering or DOM code. It takes actions in and gives the world state out. The 3D client (`src/client/`) only draws state and sends actions.
- Single-player: the sim runs in the same process.
- Co-op (later): the sim runs on the host and other players connect to it.
- Dedicated server (later): the same sim runs on its own under Node.
Never put game rules in client code. That rule is what lets multiplayer slot in without a rewrite.

## DIY building rule (the sandbox, in the spirit of Garry's Mod)
Building is freeform: any part can attach to any other. Rigs, machines, workshops and settlements are all made the same way from salvaged pieces.
- Tools: salvage (break down into parts/materials), grab (physics), weld (permanent), bolt (removable, weaker), axle/hinge, rope/winch, wire (power), paint/badge.
- Function, not form: a creation is recognised by what it can do (rolls, has power, works as a workbench or lift), not by matching a fixed model.
- Parts have snap points plus free placement; physics has weight, balance and joint strength (depends on skill and tool).
- Recycling: anything built can be salvaged again with a small loss.
- Creations save as blueprints (data), so they can be rebuilt, shared and later published.

## Modding rule
Give the community the same tools the game uses. All content (parts, items, recipes, faults, rigs, terrain presets, junkland layouts) is data in content packs loaded at start-up, never hard-coded, so mods can add or change it. Keep a clear folder per pack. Script mods come later via a sandboxed scripting layer. Shared worlds list the packs they use.

## Multiplayer-ready rule
Make Do is a multiplayer game built solo-first. From day one:
- No single "the player": every entity, action and save is keyed by a player ID; a world can hold one or many players.
- Every player action is a message (e.g. pickUp, undoBoltGroup, offerTrade) sent to the sim, even in single-player. The sim validates it and is the only authority; clients just render state and send messages.
- Ownership on everything: items, rigs, plots, contracts and favours record their owner.
- World state is fully serialisable (save/load/send), with stable IDs.
- Early shared-world test right after 0.2: two players in one world (two browser windows, or two devices on the same Wi-Fi), each with their own plot and rig. Full host-and-join is 0.8.

## World generation rule
The world is always built by a generator from a seed (`src/sim/world/`), using a seeded random number generator: never `Math.random()` for anything that shapes the world. In 0.1 the generator ignores the seed and returns the one hand-made hollow (its noise uses a fixed seed), but everything loads through it, so real generation (0.7) slots in without a rewrite. A saved world = its seed + everything players have changed.

## Platform rule (PC and mobile, synced progression later)
Make Do will run on PC and mobile with one linked account and synced progression. Build for that from day one:
- All input goes through one input layer (actions like move, interact, holdAction, inspect), mapped from keyboard/mouse, controller and touch. Never read keys directly in game code. Touch: virtual stick, tap to interact, press-and-hold for hold-to-undo and torque, drag to orbit and pinch to zoom in inspect mode.
- UI is responsive: works at phone width, portrait and landscape, with tap targets at least 44 px.
- Graphics have a quality setting (props, view distance, frame cap) so phones can run it.
- Saves are split into a player profile (character, skills, unlocks, blueprints, favour ledger, rig/weapon designs) and world saves, each with stable IDs, so they can move to cloud saves later without a rewrite.
- Nothing in src/sim/ depends on the platform.

## Data rule
Items, parts, goods, faults, vehicles and recipes are data (JSON or TypeScript tables), not code. Every item has weight, condition and a trade value (internal unit V; 1 fuel can = 10 V). Trades are lists of items/services/favours on each side, balanced by value. That keeps 0.2 onwards (crafting, scavenging, settlements) easy to add.

## Current milestone: 0.1 Get it running in the junkland
The world must feel barren, natural and lonely: rolling moorland, never flat, never busy. Few buildings, only two NPCs.

The player starts at the very bottom. There is NO pre-built garage, NO job board work at the start and NO working vehicle. The first mission is scavenging to get your own dead vehicle running and building your first machines. Customers come only after that, and you find them yourself. (If earlier work in this folder started with a ready-made garage and job board, rework it to this.)

Scope:
- **Director's change (Dec 2026), overrides the design doc's Graft street for 0.1:** the map is a junkland in a hollow of rolling Yorkshire moorland, kept quiet and uncluttered. Heightmap terrain (`src/sim/world/terrain.ts`, read heights with `heightAt`), heather, bracken, a gritstone tor (Hob Tor) on the rim, a beck running through the hollow with a ford, drystone walls following the ground, and low mist. A track climbs out of the hollow to the old moor road. No town, no shops, no rival garage in 0.1 (Graft and its people come later). Only two NPCs: **Mags** (lives in a caravan in the hollow; scrap and swaps; the trade partner and the one who tells you about Tomasz) and **Tomasz** (convoy driver, lorry cab stranded on the old moor road).
- The player's patch: a corner of the junkland with a lean-to shelter and a few fence sheets, wrecks dumped across the hollow floor (3 to 4 wrecked rigs and pre-war Kestrel and Halden cars to strip), junk heaps, and the player's dead box-van rig (a van body bolted onto an old Brennan pickup chassis, antenna mast, odd rear wheel).
- DIY build tools (director's change): four tools, picked with the number keys, used by holding E: **Salvage** (unbolt parts off wrecks, pull scrap, timber and straps from junk heaps), **Grab** (pick things up: small ones into the bag, big ones in your hands), **Weld** (patch holes, weld scrap plate onto a rig) and **Bolt** (fit a part you're holding onto a rig). More tools (cut, wire, torque) come later.
- Starting kit: a bag, 1 fuel can, 1 food crate, basic hand tools (wheel brace, socket set, multimeter).
- What's wrong with the rig (the four repair faults, on your own vehicle): dead battery (charge on a salvaged generator or pull a better one from a wreck), missing front wheel (strip one from a wreck), seized worn brakes (scavenge pads, clean caliper at the workbench), holed exhaust and empty tank (swap an exhaust section, siphon fuel from wreck tanks).
- Steps: inspect the van (inspect mode fills the job notebook) → scavenge the wreck field (parts, scrap, timber, fuel; everything has weight; carry by hand or barrow, several trips) → build first machines from scrap and timber: workbench, trolley jack, salvaged generator → fix the van with hands-on repair (inspect, hold-to-undo bolt groups, fit, torque moment) → craft a tow rope from salvaged straps → start the van and test drive round the yard (missed bolts show up) → trade spare scrap for fuel with Mags → Mags mentions Tomasz's lorry cab stranded on the old moor road → drive out, jump start fails, tow him back, fit a battery → he pays in goods and owes a small favour (favour ledger). That's the first customer, found by the player.
- Done when: the van runs, at least three things were built with the DIY tools (e.g. a workbench from a door on oil drums, a trolley jack, a generator frame: the game checks function, not looks), and one self-found customer job is complete.
- Walk and drive in third person. Simple, keyboard-friendly car handling. Towing is slow and twitchy.
- No money: trades are goods (fuel, food, scrap, parts) or favours on a simple trade screen with a balance meter (each item has a trade value; 1 fuel can = 10 V). Values in the design doc's "0.1 numbers".
- Day = 24 real minutes (1 game hour = 1 real minute); night 20:00 to 06:00, sleeping skips it.
- Controls (all through the input layer, so touch and controller can map onto the same actions): WASD, mouse look, E interact (hold to undo/tighten), F inspect mode, Tab notebook, I inventory, R tow hook-up, Esc menu. Accessibility from day one: remappable keys, toggle instead of hold, text size, shape + colour highlights, subtitles, relaxed torque setting.
- Saving: autosave each in-game morning and after each major step, plus one manual slot. Split into a player profile and a world save (seed + changes).

Not in 0.1: building the garage (lift, tool wall), the customer job loop at scale, character creation, combat, hazards, other businesses, multiplayer.

## Later milestones
- 0.2 The garage loop: build your workshop freeform with the DIY tools from salvaged and traded materials; Graft appears across the moor as a tiny hamlet with a handful of NPCs (Ada Dobson's parts stall, Ray Hartley's garage, Nell's café job board); find customers yourself (job board, stranded cars, being flagged down); diagnose, quote, fit and test drive the four faults on customers' cars; favour ledger; skill and reputation. Ends with the first shared-world test (two players, same Wi-Fi, own plots and rigs).
- 0.3 Scavenging and crafting: resources with carry limits, more scavenging sites, first hazards (weather, unstable ruins, night), tools as melee weapons and the first scavenger gangs, forge recipes and the first vehicle mods (roof rack, tow rig, bull bar); save creations as blueprints and share them.
- 0.4 Character and settlement: character creation (backgrounds, skill points, a starting rig that arrives dead: cut-down army truck, box-van rig, mule (tractor front + flatbed), kitchen trike or scrap runner buggy; mods via front/roof/rear/body/cabin slots), build menu filtered by skills, structures and stations, generator cabling, first NPC settlers, part-time work.
- 0.5 Economy and the workshop: running costs (upkeep, fuel, wages), rival NPC garage, reputation, phone orders, scanner, lathe, welder, next three faults.
- 0.6 Scrapyard, recovery and car flipping: strip wrecks at scale, flatbed truck, rebuilding and making parts, buying/restoring/selling cars.
- 0.7 World seeds: generate the region (terrain, towns, villages, roads, farms, salvage zones, restricted areas, base plots).
- 0.8 Host and join: friends dropped onto random plots in the same world, team up or compete.
- 0.9 The underground: police and papers, shady dealer, heat, impounds, underground reputation, shady hacking.
- Later: community mod support (content packs, world mods, sandboxed script mods) and a creation workshop, linked accounts and cloud saves, the mobile app (iOS/Android) and cross-play, settlements growing to towns, wind/solar grids, tech eras, tech mods for tool-weapons, vehicle combat, settlement raids, convoys, the region's recovery phases and world events, relations between settlements, more businesses.
