# Engineering simulation roadmap

> **Status note:** This roadmap contains historical implementation notes from earlier milestones. Some baseline statements below predate recovered-component assemblies, deployed devices, CCTV networking, physical Ethernet and construction support/load work. The current system inventory and remaining gaps are maintained in [the whole-project review](whole-project-review-and-catch-up-plan.md).


This document translates the engineering sandbox direction into a staged technical plan based on the current prototype. It is deliberately more specific than the workshop catalogue: it identifies what the simulation already represents, what it does not yet represent, and how to expand without replacing working foundations unnecessarily.

## Current prototype baseline

The current simulation already has useful foundations:

- Vehicles are assembled from a frame, engine, drivetrain, body, four wheel slots, small parts and mods.
- Module definitions contain mass, dimensions and basic performance properties.
- `rigStats()` derives vehicle mass, acceleration, top speed, wheelbase, steering limit and average grip from installed modules.
- Wrecks can have missing or damaged components.
- Rapier currently simulates vehicle bodies on the X/Z plane. Vehicles are represented by a single box collider; vertical movement, suspension travel, wheel contact and chassis roll are not simulated.
- The current grip calculation averages wheel grip and applies a small mismatch penalty. Braking is a fixed value.
- The save format stores the vehicle assembly and its part condition, but there is not yet a general component graph.

This is a good prototype foundation, not the final fidelity target.

## Core architecture

Build toward a reusable component model with five layers:

1. **Component definition** — the reusable specification of a part type: dimensions, mass, material, ratings, ports, limits and supported behaviours.
2. **Component instance** — an individual owned part with a stable ID, condition, wear, configuration and any damage.
3. **Connection** — a typed link between compatible ports, such as a mechanical mount, electrical wire, fluid hose, data bus or structural joint.
4. **Assembly** — a named collection of component instances and connections, such as a vehicle, motherboard, power supply or custom machine.
5. **System behaviour** — focused simulation logic that evaluates an assembly and produces measurable performance, faults and side effects.

A component definition is not the same thing as a component instance. Two identical components can have different condition, configuration, serial identity or modifications.

### Typed ports and connections

Ports should describe what can connect and the constraints of that connection. A port may expose:

- Connection family: mechanical, electrical, fluid, thermal, data or structural.
- Direction: input, output, bidirectional or passive.
- Capacity and operating limits.
- Connector or interface standard.
- Position and orientation relative to the component.
- Compatibility constraints.

Connections should be first-class saved objects, not just booleans on each component. They need stable IDs, endpoint IDs/port IDs, connection type, properties and condition. This enables the player to inspect a route, find a break, reroute it or replace one link without rebuilding the entire assembly.

Avoid a universal connector that allows everything to connect to everything. The freedom comes from a broad set of compatible interfaces and meaningful adapters, not from ignoring constraints.

## Vehicle engineering simulation

### Move from one condition score to independent systems

A vehicle's behaviour should emerge from its assembly. A vehicle may be operable but unpleasant, unsafe or unreliable.

Evaluate at least these domains independently:

- Engine output, torque delivery, cooling, fuel and vibration.
- Gearbox ratios, gear selection, clutch or coupling behaviour and drivetrain losses.
- Tyre grip, size, pressure, wear and temperature.
- Suspension spring rate, damping, travel, geometry and corner condition.
- Steering ratio, steering geometry, alignment, play and linkage condition.
- Brake force by corner, pad condition, caliper state, balance and fade.
- Chassis stiffness, structural damage, mass and weight distribution.
- Aerodynamic effects only when the game needs them and can support them.

### Example: it runs but does not drive properly

A van can start and idle, yet:

- A mismatched tyre radius changes effective gearing and ride height.
- Incorrect alignment makes it pull to one side.
- A seized or dragging caliper creates heat, resistance and uneven braking.
- Soft or mismatched springs make it lean excessively.
- Poor damping makes it bounce after bumps or oscillate through corners.
- Excessive front weight causes understeer; excessive rear weight can make the rear unstable.
- Loose steering joints create delay and imprecise response.
- Incorrect gearbox ratios can make it slow off the line or run out of gearing.

These are different causes and should produce different symptoms and measurements.

### Vehicle simulation stages

**Stage V1 — richer planar handling**
- Preserve the current Rapier X/Z foundation.
- Give each wheel its own properties and corner position.
- Calculate per-corner load from mass distribution and simple acceleration/turning effects.
- Derive available tyre force from wheel load, grip, wear and condition.
- Model steering geometry, brake force by corner and drivetrain losses.
- Add measurable alignment, tyre and suspension setup values.
- Produce distinct symptoms such as pulling, understeer, oversteer, wheelspin, brake drag and poor ride response.

This stage should make a noticeable difference without requiring a full 3D vehicle physics rewrite.

**Stage V2 — suspension and vertical behaviour**
- Add wheel suspension travel, spring and damper behaviour.
- Represent ride height, bump stops, sag and bottoming out.
- Add chassis pitch and roll where the chosen physics approach supports it.
- Introduce uneven ground and suspension testing.

**Stage V3 — detailed mechanical assemblies**
- Break down engine, transmission, steering, suspension and braking into replaceable subassemblies.
- Model important mounts, shafts, linkages, hoses and electrical connections.
- Allow custom configurations and fabrication.
- Add structural failure and repair based on loads and material properties.

## Technology and circuit simulation

Technology needs its own system solver, connected to the shared component and connection model.

### Circuit representation

- A board is an assembly with a physical layout.
- Components have pins or terminals with defined electrical properties.
- Traces and wires connect terminals into electrical nets.
- Nets carry voltage and current according to their sources, loads and connection resistance.
- Components define behaviour: resistance, capacitance, inductance, switching, rectification, logic, processing or power conversion.
- Faults alter the behaviour: open circuit, short, leakage, damaged pin, poor solder joint, drifted component value or thermal damage.

### Useful fidelity levels

**Stage E1 — continuity and power**
- Wires, connectors, switches, resistors, lamps, batteries and simple loads.
- Continuity, open circuits, shorts, voltage, current and resistance.
- Multimeter and bench supply interactions.
- Faults caused by incorrect wiring, polarity or damaged components.

**Stage E2 — functional circuits**
- Capacitors, diodes, transistors, regulators and simple integrated circuits.
- Basic timing and signal states.
- Oscilloscope-like readings and signal tracing.
- Components can be electrically connected but function incorrectly due to values, pinout or operating limits.

**Stage E3 — digital systems and boards**
- Logic gates, buses, clocks, memory and processor-like devices.
- Board layout, connector standards and power delivery.
- Firmware and device initialisation as a separate software layer.
- Fault isolation across power, clock, reset, data and communication paths.

**Stage E4 — custom electronics**
- Breadboard prototyping, PCB layout, trace routing and board fabrication.
- Player-created circuits and useful adapters.
- Custom devices that combine sensing, control, power and communication.

The target is a focused gameplay simulator, not a claim to reproduce every physical effect in professional electronics CAD software. Add fidelity where it creates meaningful building, debugging and experimentation.

## Player manipulation tools

The player should eventually have a set of contextual tools that operate on real assembly objects:

- **Inspect:** identify parts, ports, condition, specifications and current connections.
- **Measure:** probe a mechanical or electrical property and show a reading.
- **Select / move / rotate:** manipulate individual parts with snapping, alignment and placement constraints.
- **Detach:** remove a component or connection using an appropriate tool.
- **Connect:** create a compatible connection and show why incompatible links fail.
- **Modify:** cut, solder, weld, machine, configure or reprogram.
- **Test:** run a system under load and observe actual behaviour.
- **Diagnose:** trace symptoms through connected systems and narrow down faults.

An assembly view can provide precision and visibility, but it must manipulate the same component instances and connections as the physical world. It should not be an unrelated menu of upgrades.

## Persistence and performance

A component graph can become large. Plan for:

- Stable IDs for every component, connection and assembly.
- Versioned save migrations.
- Validation of component definitions, port references and connection endpoints.
- Saving configuration, condition, wear, damage and physical placement.
- Avoiding repeated full graph scans every rendered frame.
- Recalculating affected systems when a relevant component or connection changes.
- Separating expensive diagnostic calculations from the normal real-time update loop.
- Deterministic test cases for known-good and known-faulty assemblies.

## First vertical slices

Do not build the whole graph, vehicle simulator and circuit simulator in one change. Each vertical slice should be playable and testable.

1. **Vehicle handling slice:** add per-wheel grip and brake behaviour, plus a small set of alignment and suspension setup values. Demonstrate two vehicles that both run but handle differently for understandable reasons.
2. **Electronics bench slice:** introduce a small set of component instances and typed electrical connections. Let the player build and test a simple powered circuit with a multimeter.
3. **Manipulation slice:** add selection, move/rotate and connect/disconnect interactions for a limited set of supported components.
4. **Save slice:** persist those component instances and connections with validation and a version migration.
5. **Expansion:** add further parts, machines, fabrication and more sophisticated system behaviours.

## Acceptance principles

- A system's behaviour must follow from its actual installed components and configuration.
- A working subsystem can still perform badly.
- Incorrect but physically possible assemblies should create understandable symptoms rather than being silently corrected.
- Diagnostics should expose evidence and measurements, not always reveal the answer immediately.
- The player can experiment freely within the simulation's supported rules.
- A new feature must not break existing saved worlds without an explicit migration or a clear incompatibility notice.
- Do not claim a slice is complete until it builds and has been playtested.

## Visual direction: Sable × cyber-goth

The visual identity combines Sable's restrained, readable 3D forms and unusual vehicle silhouettes with a darker cyber-goth industrial atmosphere.

- Use fine-voxel / minimalist geometry with clear silhouettes at distance and more construction detail up close.
- Build vehicles from visible, replaceable assemblies: chassis rails, body sections, guards, lamps, grille cassettes, wheels, engine pieces and attachments.
- Keep the world grounded in worn materials: charcoal, muted stone, oxidised rust, dusty earth and weathered metal.
- Reserve electric cyan, blue-violet and occasional magenta for technology, status indicators, lighting and powered equipment. Neon should be deliberate, not ubiquitous.
- Workshops should feel improvised and functional: exposed cable runs, modular benches, tool walls, salvage, test equipment and isolated pools of work light.
- Avoid generic photorealistic cars, glossy showroom cyberpunk and smooth featureless low-poly assets.
- Visual detail should communicate actual construction wherever practical. A visible component should eventually correspond to a real part, connection, condition or interaction.

The first implementation pass introduces the darker palette, HUD treatment and modular vehicle trim. This is a foundation, not the final art pass; lighting, environmental assets, vehicle silhouettes and functional component visuals should be refined incrementally.

## Implementation update: first cohesive art and handling pass

The prototype now has an initial Sable-meets-cyber-goth implementation rather than only a written art direction:

- Dusky charcoal, weathered stone, rust and blue-violet palette, with cyan reserved for equipment and service accents.
- Dark industrial HUD panels and revised world signage.
- Vehicle detailing assembled from separate meshes: guards, lamp units, grille cassette, rails, service markers, access plates and recovery hardware.
- Building kit details: structural corner piers, plinths, modular wall plates and restrained accent strips.
- Distinct salvage silhouettes for scrap, timber and electronic components.
- Worker silhouettes with layered workwear and a small visor accent.
- Workshop station models for the lift, workbench, trolley jack, generator, tool wall and parts shelf; these are now placed in the player yard.
- Vehicle handling now derives front/rear axle grip from individual tyre condition and hub fit. Front grip affects steering authority, axle balance influences yaw response, and brake force reflects pad and caliper condition.

This is a first playable foundation, not a final art or engineering simulation. The stations are currently world objects; their dedicated interaction and machine-specific workflows remain to be implemented. The vehicle solver is still planar and does not yet model suspension travel, individual wheel contact patches, drivetrain layout or electrical/fuel circuits.

### Workshop implementation follow-up

The player yard now contains a full visual station set: workbench, trolley jack, generator, two-post lift, tool wall, parts shelf and a dedicated electronics bench. The stations use separate modular meshes and share the same restrained industrial material language.

The first station workflow is functional: at the workbench, a recovered small part can be installed into an empty compatible slot on a nearby player-owned rig. The inventory item is consumed and the rig revision increments so the renderer rebuilds its visible assembly. The electronics bench is currently a visual station only; circuit construction, probing and signal simulation remain future implementation work.

### Current test boundary

No local TypeScript check, Vite build or in-game validation has been completed for this pass. The GitHub branch is the implementation source of truth until a working local checkout is available. Treat all new handling and station changes as unverified until the player build is tested.

### Service bench interaction

The mechanical workbench now supports the full small-part exchange loop:

- Fit a recovered part into its matching service slot.
- Swap an installed part for a recovered replacement; the displaced part returns to inventory.
- Remove an installed battery, exhaust section, brake pad set or caliper into inventory when no recovered part is being carried.

The interaction remains deliberately contextual: the player must be on foot, close to the workbench, and have a player-owned rig within reach. The HUD hint describes the next available operation.

### Save integrity and build checks

- Save parsing now rejects unknown recovered-part IDs, out-of-range condition/charge values, malformed part flags and negative material counts before loading inventory into the simulation.
- Added a GitHub Actions workflow for dependency installation, TypeScript checking and production bundling on feature-branch pushes and pull requests to `main`.
- GitHub Actions run #38 completed successfully on the code commit containing this implementation: dependency installation, TypeScript check and production build all passed. In-game playtesting is still outstanding.

### Axle-specific handling refinement

The planar vehicle solver now uses rear-axle grip more heavily for lateral stability, while the handbrake shifts the response towards the front axle. Front tyre grip also limits available braking force because the current service-brake parts represent the front brake assembly. This is still an arcade-scale approximation, not a wheel-contact or suspension simulation.

### Major module recovery and fitting

The component loop now extends beyond batteries and brake parts:

- Inspecting a wreck recovers one available wheel, engine, gearbox or body shell before moving on to its small service parts.
- Recovered wheels retain their original corner index, so the player can fit them back into the corresponding position.
- The workbench fits or swaps recovered engines, gearboxes, body shells and wheels. Displaced modules return to inventory.
- With no recovered item carried, the workbench can remove installed modules and return them to inventory for later swaps.
- Inventory and HUD now track recovered modules separately from small service parts.
- Save format v4 adds module inventory and migrates existing v3 saves with an empty module bag.

Structural frames are intentionally not loose inventory items yet: they define the rig's foundation and need a dedicated chassis-building workflow rather than a quick slot swap.

### Electronics bench vertical slice

The electronics bench now has a persistent, playable circuit-building loop:

- Salvaged electronic components are consumed to fit a 12 V battery, toggle switch, 50 mA fuse, adjustable resistor and indicator LED.
- Components expose two terminals. The player selects source and target components and connects their first free terminals; repeating the same pair removes that wire.
- The circuit solver traces continuity from battery positive through the component chain and back to battery negative.
- Diagnostics distinguish incomplete boards, open circuits, short/overcurrent conditions, reversed LED polarity, discharged batteries, blown fuses and a powered circuit.
- The switch is interactive, resistor values can be changed, battery charge is separate from component condition, and the test reports voltage/current estimates. Overcurrent blows the fuse, which can be replaced using one spare salvaged component.
- Circuit components, connections, selection and last test persist in save format v6. The 3D board updates to show installed parts, terminal wiring, selected components and the powered LED. Existing v3–v5 saves migrate safely; earlier saves receive an empty circuit board and an idle generator.

This is a first electrical vertical slice, not yet a general-purpose schematic editor. Arbitrary component catalogues, pin-level electronics, voltage-drop networks and signal logic remain later stages.

### Electronics verification status

- GitHub Actions run #74 passed dependency installation, TypeScript checking and production bundling for the first complete electronics-bench implementation, including the circuit model, controls, save migration and 3D board view.
- Follow-up changes add view-resource disposal, component terminal pins, stricter save validation and wear-sensitive electrical behaviour. Those final refinements have not yet received a new workflow result.
- The CI workflow now includes `workflow_dispatch` so a fresh verification can be started manually from GitHub Actions.

### Fuse protection and resistor tuning

The initial circuit now includes a 50 mA fuse and an adjustable resistor. The player can cycle the resistor between 47 Ω, 470 Ω and 1 kΩ. A 47 Ω setting draws more than the fuse rating and blows the fuse during a test; the damaged fuse is visibly marked and can be replaced at the bench by spending one spare salvaged component. The 470 Ω setting produces a safe LED current in the current simplified DC model. Resistor value, fuse condition and wiring all persist in the v5 board save.

### Electronics regression verification

GitHub Actions run #115 passed on the electronics implementation, including the new circuit regression suite. The checks cover a powered series loop, open switch, reversed LED, fuse overload/blowout, missing wire, incomplete board and reversible wire removal. TypeScript checking and the production bundle also passed in the same run.

### Generator-powered battery charging

The yard generator now consumes salvaged fuel cans. Each can provides two in-game hours; the running generator charges the electronics-board battery, while a powered circuit slowly drains it. The generator stops when its fuel runs out or the battery reaches full charge, and a physical indicator lamp changes state. Fuel inventory and generator runtime persist in save format v6, with v3–v5 migration.

### Generator regression verification

GitHub Actions run #144 passed after the v6 generator implementation. The same CI job passed TypeScript checking, the circuit/generator regression suite and the production build. The regression suite checks fuel consumption, charging rate, powered-load drain and automatic stop at full charge in addition to circuit continuity and fault cases.

### Save migration and generator test coverage

GitHub Actions run #148 passed after adding explicit save-format regression checks. The suite now verifies migration from v3, v4 and v5 into v6, preservation of current v6 generator state, and rejection of a running generator with no fuel. TypeScript checking, electronics/generator regression tests and the production build all passed.
