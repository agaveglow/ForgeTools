# MakeDo — project direction and working instructions

This file is the current creative and project-direction brief. For technical boundaries and implementation contracts, read [ARCHITECTURE.md](ARCHITECTURE.md). For delivery order and verified status, read [NEXT.md](NEXT.md) and [docs/priority-roadmap.md](docs/priority-roadmap.md).

Where older material conflicts with this file or the architecture contract, the newer decisions in these files take precedence. The large `design-doc.md` is useful historical/design reference, not permission to reintroduce superseded mechanics.

## What MakeDo is

MakeDo is a persistent multiplayer life simulation, engineering sandbox and settlement builder set in a region recovering from a long war. Players explore, salvage, repair, invent, build, exchange, form relationships and help communities rebuild. It is not simply a survival-crafting game and not a conventional business tycoon.

The long-term world is shared and persistent. Players should be able to create homes, workshops, vehicles, businesses and settlements, restore regional infrastructure and leave lasting changes. Single-player is the first development environment; multiplayer must grow from the same authoritative simulation rather than a separate implementation.

## The four creative pillars

1. **Explore:** discover abandoned places, survivors, materials, old technology and forgotten knowledge.
2. **Engineer:** inspect, diagnose, repair, dismantle, restore, manufacture and repurpose machinery.
3. **Create:** build freeform structures, vehicles, machines, workshops and infrastructure from components.
4. **Connect and rebuild:** form relationships, exchange goods and services, recruit residents, establish communities and restore the region.

Players are not locked into classes. They develop skills through what they do and can change direction.

## Setting and atmosphere

- Fictional Yorkshire-inspired region, roughly 20 years into the aftermath of a long war that is winding down.
- The world is damaged and fragmented, not an empty wasteland. Some people and infrastructure remain; other places have been abandoned.
- Moorland, dales, drystone walls, old industrial towns, factories, railways, bridges, docks, farms and isolated settlements.
- Working old technology matters: generators, transformers, radios, antennas, telephone exchanges, CRT terminals, servers, pumps, machine tools, vehicles and industrial control systems.
- Tone: atmospheric, quiet, curious and hopeful, with a slightly rogue edge. Not generic grimdark, zombie apocalypse or relentless combat.
- The starting hollow is deliberately sparse: smooth rolling moorland, Hob Tor, a beck and ford, drystone walls, low mist, an old moor road, wrecks and a small number of characters. Avoid clutter.

## Visual direction and platforms

- Minimalist 3D pixel art / fine voxel construction with a Sable-like sense of space, composition and exploration.
- Restrained industrial-gothic architecture, improvised Mad-Max-like engineering and subtle cyber-tech details. No overdone neon cyberpunk.
- Muted natural palette: dusty earth, charcoal, faded greens, stone, weathered steel, faded industrial paint, muted orange and occasional restrained technology green.
- Ground remains smooth and rolling, never Minecraft-style block terrain.
- Preserve and incrementally improve the existing voxel renderer in `src/client/voxel.ts`.
- Mobile performance is a primary design constraint. PC and mobile share the same game rules and world; visual quality can scale.
- Existing stack: TypeScript, Vite, Three.js and Rapier. Browser-first; any desktop wrapper or storefront comes much later.

## The economy — absolute rule

There is **no money** in MakeDo.

Do not introduce currency, cash, prices, monetary balances, wages, rent, taxes, scrip, tokens, universal trade units or disguised equivalents. Remove old references to internal monetary values when those systems are next touched.

Exchange is contextual and based on:
- **Goods:** physical resources, food, fuel, parts, tools and equipment.
- **Services:** repair, building, transport, diagnosis, manufacturing and specialist work.
- **Favours:** social commitments and obligations between people; not spendable tokens.
- **Status:** reputation, trust, standing and recognition; not a currency.

There is no universal conversion table or fixed price list. Players and communities decide what they are willing to exchange in context. Businesses and settlements track stock, work, commitments, access and reputation, never monetary accounts.

## Engineering and freeform construction

Technology is meant to be interacted with, not merely converted into crafting ingredients. Players should be able to inspect, diagnose, repair, restore, dismantle, salvage, recycle, reverse-engineer and manufacture replacements.

Construction is component-based and freeform:
- Components can be placed and connected using appropriate methods such as bolts, welds, hinges, axles, ropes and wires.
- Assemblies preserve component identity, ownership, connections and transforms.
- Function matters more than a fixed visual recipe: a construction should be recognised by what its components and connections allow it to do.
- Players can build homes, workbenches, jacks, generators, vehicles, factories and settlement infrastructure from the same underlying construction model.
- Anything built should be repairable, modifiable and eventually dismantlable/recyclable.
- Blueprints are data. Building from a blueprint still consumes resources and obeys ownership/permission rules.

## People and settlements

People are individuals, not collectible labour units. Survivors, former residents, specialists, households and isolated communities have skills, needs, relationships, ambitions and agency.

Players can help people recover, earn trust and invite them to join. Provide essentials, safety, shelter, meaningful work and reciprocal contribution. Residents can disagree, leave, develop their own projects and eventually help lead independent communities.

Captivity and coercion, if ever represented, must not become a convenient forced-labour mechanic. Rescue, negotiation, release and lasting social consequences take priority over treating people as inventory.

Settlements are small, evolving communities. Their long-term needs include shelter, food, water, sanitation, power, communications, logistics, services, relationships and local governance. Start with one small, believable slice before attempting a full city simulation.

## Multiplayer and simulation

- The simulation in `src/sim/` owns game rules and authoritative state. It must not import Three.js, DOM or browser APIs.
- The client in `src/client/` renders state, handles presentation and submits player commands. It must not decide game outcomes or mutate authoritative state directly.
- Every command identifies the acting player and is validated by the simulation.
- Stable IDs, ownership, serialisable state and deterministic world generation are required from the start.
- Multiplayer will use the same simulation running authoritatively on a host/server. Do not build networking before the command boundary, persistence and core state model are reliable.
- World generation must use the seeded RNG for anything that shapes the world; never use `Math.random()` for world-defining content.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the detailed contracts and quality gates.

## Content and modding

Items, materials, vehicle modules, parts, structures, recipes, stations, NPC definitions, jobs and world content should be data where they are genuinely content. Reusable behaviour belongs in simulation systems.

The existing content-pack foundation should be extended with typed schemas, validation, deterministic load order and version compatibility. Community blueprints are data, not executable code. Do not add arbitrary player scripts to the runtime without a separate security design.

## How development should proceed

- Work only inside `makedo/` and MakeDo-specific files under `.github/workflows/`. Never modify `forgetools/`.
- Continue on `feature/makedo-freeform-building` unless a separate MakeDo branch is deliberately created.
- Work independently and proactively within the direction in this file. Do not stop for approval on routine, reversible implementation choices.
- Read relevant code before changing it. Preserve working systems and prefer small, testable changes over broad rewrites.
- Build foundations in dependency order. Prove each with a small playable example before generalising it.
- Every milestone should leave the game runnable, update `NEXT.md`, and include clear acceptance checks.
- Use simple placeholders where art or content is not ready.
- Keep the user-facing explanation plain and concise. The user is not expected to write code or diagnose build output.
- Be exact about what is implemented, tested, untested or merely planned. Never claim a build, phone test, multiplayer test or deployment succeeded unless it actually did.
- Do not merge into `main`, publish a release or deploy without explicit approval.

## Current playable starting point

The prototype begins in the junkland hollow with a dead box-van rig, wrecks to strip and Mags in her caravan. The existing prototype includes movement, inventory/weight, notebook and inspection, modular vehicles, Salvage/Grab/Weld/Bolt tools, driving, towing, hands-on vehicle repair, voxel rendering, mobile controls, content-pack foundations and serialisable profile/world saves.

Use `NEXT.md` and the priority roadmap for the live implementation status. Do not assume a data structure means the corresponding gameplay is already implemented.
