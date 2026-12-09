# Workshop disciplines: vehicles and technology

## Design direction

MakeDo has two distinct workshop disciplines:

1. **Vehicle workshop** — recover, restore, fabricate, assemble and install vehicle parts and complete rigs.
2. **Technology workshop** — diagnose, repair, modify and build computers and other electronic equipment, including component-level and motherboard-scale upgrades.

They share the game's underlying systems for inventory, recipes, machine interaction, time, progression and saving. They must not be collapsed into one generic crafting menu. Each discipline has its own physical equipment, workflows, parts and specialist progression.

## Shared machine framework

A machine is a physical object in the world. The player approaches it, loads or presents an item, performs a job, and collects the result. A contextual interface may show compatible jobs and detailed information, but the machine itself remains present and important.

A future machine definition should describe:

- Stable machine ID and discipline: `vehicle` or `technology`.
- Machine category and display name.
- Physical footprint, interaction point and visual model.
- Accepted input item/part types and output types.
- Available jobs/recipes, required materials and tools.
- Processing duration and any power, fuel or consumable requirements.
- Skill, workshop tier or equipment requirements.
- Lifecycle state: idle, loaded, processing, output-ready, blocked or broken.
- Condition, maintenance needs and upgrade hooks where appropriate.

Keep the simulation rules in `src/sim/`; client-side code should render machines and send player actions rather than implement crafting rules.

## Vehicle workshop

Vehicle jobs are about mechanical assemblies and physical installation.

### Equipment families

**Restoration and diagnosis**
- Parts cleaning station
- Component inspection / test bench
- Engine rebuild stand
- Hydraulic press
- Sandblasting cabinet

**Manufacturing and fabrication**
- Metal lathe
- Milling machine
- Welding and fabrication bay
- Sheet-metal forming tools
- Paint preparation and spray booth

**Crafting and assembly**
- General mechanical workbench
- Engine assembly bench
- Electrical repair bench
- Tyre fitting and balancing machine
- Upholstery and trim bench

**Installation**
- Vehicle lift or inspection pit
- Engine hoist
- Transmission jack
- Wheel alignment equipment

The vehicle workflow should eventually support recovering a part from a wreck, cleaning and inspecting it, repairing or machining it, assembling it into a larger unit, then installing and testing it on a vehicle.

## Technology workshop

Technology work is a separate discipline focused on electronic components, circuit boards, computing hardware and custom devices.

### Equipment families

**Diagnosis and testing**
- ESD-safe electronics workbench
- Multimeter and component tester
- Bench power supply
- Oscilloscope / signal analyser
- PC diagnostic test bench

**Repair and board work**
- Soldering station
- Hot-air rework station
- PCB inspection microscope
- Board cleaning station
- Precision tool and component storage

**Computer building and upgrades**
- PC assembly bench
- Motherboard test fixture
- Firmware / BIOS programming station
- Cable preparation and crimping station
- Thermal testing station

**Advanced fabrication (later progression)**
- PCB prototyping equipment
- 3D printer / enclosure fabrication
- CNC or precision milling for cases and brackets
- Electronics production line

### Technology build scope

The player should be able to work at several scales:

1. **Component replacement:** cables, connectors, capacitors, fans, storage devices and other replaceable parts.
2. **PC upgrades:** RAM, CPU, GPU, storage, PSU and cooling.
3. **Motherboard-level work:** diagnose faults, replace damaged components, repair traces or sockets where the game supports it, and handle firmware compatibility.
4. **Custom builds:** assemble a complete computer or specialist electronic device from compatible recovered and manufactured components.
5. **Testing and commissioning:** verify power, compatibility, stability, temperatures and function before using or selling the build.

Compatibility should matter. For example, a CPU must match the motherboard socket and firmware support; memory must match the board's supported generation and configuration; the PSU must provide suitable capacity and connectors; and cooling must be adequate for the installed hardware. These should be represented as game rules, not just descriptive flavour.

Custom technology can later extend beyond PCs into communications equipment, networking devices, sensors, control systems and other useful electronics.

## Progression and economy

The two disciplines can share broad workshop ownership progression while retaining separate specialist unlocks.

- **Makeshift yard:** hand tools, a basic workbench, salvaged parts and simple repairs.
- **Basic workshop:** dedicated vehicle bench and ESD-safe electronics bench.
- **Established workshop:** engine equipment, solder/rework tools, diagnostic instruments and reliable power.
- **Specialist facility:** precision machining, motherboard repair, advanced diagnostics and fabrication.
- **Advanced operation:** specialist production equipment and larger custom builds.

Unlocks should come from a combination of recovered equipment, money/materials, practical jobs and demonstrated capability. Avoid making every machine available from the start.

## Implementation order

Build this incrementally. Do not attempt to implement every machine at once.

1. Stabilise the existing save, salvage and recovered-part foundation.
2. Introduce shared machine definitions and physical station interaction.
3. Implement one small vehicle job end-to-end.
4. Implement a separate electronics workbench and one component-level repair/build job.
5. Add PC assembly and motherboard compatibility as a deeper technology progression.
6. Expand specialist machines only when their jobs are supported by actual simulation rules.

The first technology milestone should be a physical electronics bench that can inspect a recovered electronic component and perform a simple, clearly modelled repair or test. The first vehicle milestone can use the existing recovered `PartRef` inventory and should lead toward fitting parts to a rig.

## Design constraints

- No universal crafting menu that replaces physical workshop equipment.
- No arbitrary upgrades that ignore component compatibility.
- Machines need clear inputs, outputs and visible states.
- The player should understand why a job is blocked: missing part, incompatible component, missing tool, insufficient power or damaged machine.
- Persist machine contents and job progress in saves once machines become stateful.
- Keep the first playable implementation small and testable; expand through complete working workflows rather than a large list of empty props.


## Core sandbox philosophy: system-level manipulation

The long-term ambition is a systemic engineering sandbox with the freedom and physical experimentation associated with games such as Garry's Mod. The player should not be limited to a fixed list of approved upgrades. They should be able to take systems apart, move and connect components, alter configurations and discover useful or disastrous outcomes.

This is an aspirational design target, not a claim that every real-world physical or electrical phenomenon will be simulated. The world should use a consistent set of understandable rules that create a wide range of emergent outcomes.

### Granularity and construction

Represent complex objects as assemblies of smaller functional parts:

- Assemblies contain subassemblies; subassemblies contain components.
- Components have attachment points, dimensions, mass, material, condition and functional properties where relevant.
- Connections have types and constraints: mechanical fasteners, welds, belts, hoses, fluid lines, electrical wires, data links and wireless links.
- The player can detach, reposition, rotate, replace, fabricate and reconnect supported components.
- Tools determine what operations are possible: hand tools, cutters, soldering tools, welding equipment, diagnostic probes, lifting equipment and precision machinery.
- Physical placement and connection should matter. A component that is nearby but not correctly mounted or connected should not silently count as installed.

A visual assembly editor can help with precision, but should manipulate the same world objects and connections as the hands-on interaction. It must not become a separate abstract upgrade screen.

### Vehicle systems: functional does not mean good

A vehicle should be evaluated across independent systems and behaviours rather than a single health or quality number.

Examples:

- An engine can start and run but lack power, overheat, misfire or vibrate.
- A gearbox can select gears but slip, have poor ratios or fail under load.
- A vehicle can move but pull to one side because of alignment, suspension or brake issues.
- It can steer but handle badly because of geometry, tyres, weight distribution, steering ratio or worn joints.
- Brakes can work but fade, bind, pull unevenly or provide insufficient stopping force.
- Suspension can be assembled but have incorrect spring rates, damping, travel or geometry.
- A chassis can be driveable but flex excessively or have poor structural integrity.

The simulation should derive handling and reliability from the installed parts, their properties, geometry, connections, condition and setup. A successful start-up test must not imply that the vehicle is safe, reliable or pleasant to drive.

### Technology systems: down to the circuit

Technology construction should be capable of moving from complete devices down to board and circuit level.

- Boards contain identifiable components such as resistors, capacitors, diodes, transistors, integrated circuits, connectors and sockets.
- Components expose relevant properties: value/rating, tolerance, polarity, pinout, voltage/current limits, power dissipation, logic family or supported protocol as applicable.
- Traces and wires form electrical connections; connectors and buses carry defined signals or power.
- The player can inspect a circuit, probe points, trace a fault, remove a component, replace it, reroute a connection or create a new circuit.
- Circuit layouts can be prototyped on a breadboard and later transferred to a fabricated PCB.
- A circuit can be electrically connected yet still be wrong: incorrect values, reversed polarity, missing pull-ups, incompatible logic levels, bad grounding, overloaded traces or timing issues should produce meaningful symptoms.
- Firmware and software introduce another layer: hardware may power on while failing to initialise, communicate or perform its intended function.

The simulation should model the important electrical behaviours needed for gameplay, such as continuity, shorts, open circuits, voltage, current, resistance, power, signal states and basic timing. It should avoid pretending to be a full professional circuit simulator unless that level of fidelity is deliberately implemented.

### Tools for freeform manipulation

The player should gain increasingly capable tools rather than being restricted to a single interaction button:

- Inspect: identify components, labels, condition and connections.
- Probe: measure or test a specific point or subsystem.
- Remove: detach supported parts using the appropriate tool.
- Place and rotate: position components with snapping and alignment aids.
- Connect: create valid mechanical, electrical, fluid or data connections.
- Modify: cut, solder, weld, machine, configure or reprogram.
- Test: energise or operate a system and observe its behaviour.
- Diagnose: follow symptoms through connected systems to locate likely faults.

Support deliberate experimentation. Incorrect assemblies should be allowed when physically possible, with consequences such as no function, degraded performance, overheating, short circuits, mechanical failure or damage. Use clear warnings for destructive tests, but do not automatically prevent every risky experiment.

### Simulation architecture implications

This direction favours a reusable graph-and-assembly model:

- **Entity/part nodes:** physical components with properties and behaviours.
- **Connection edges:** typed links with compatibility rules and state.
- **Assemblies:** named groupings of parts that can be moved, inspected, tested and saved together.
- **System solvers:** focused evaluators for mechanical, electrical, thermal, fluid and data behaviours.
- **Diagnostics:** observable symptoms and measurements derived from the system state.
- **Construction tools:** player actions that change nodes, properties, placement and connections.

Do not build one giant all-purpose physics or electronics solver. Add focused, testable simulation layers and connect them through shared components and typed interfaces. For example, electrical power can drive a motor; the motor can apply torque to a mechanical assembly; heat generated by electrical resistance or friction can affect component condition.

Save files must eventually preserve component identity, placement, connections, configuration and damage. Versioned migrations will be needed as the assembly model evolves.

### Development strategy

Keep the first playable loop small while ensuring the architecture does not block this ambition:

1. Establish component identities, attachment points and typed connections.
2. Allow one vehicle assembly to have individually replaceable parts and meaningful setup values.
3. Add derived vehicle behaviour so a running vehicle can still handle poorly for understandable reasons.
4. Add a technology workbench with inspection and measurement of a small set of electronic components.
5. Build a simple circuit from individual components and wires; test continuity, shorts and basic power behaviour.
6. Expand into motherboard-scale assemblies, firmware, signal logic and more advanced fabrication.

The measure of success is not the number of machines or parts in a catalogue. It is how many different valid and invalid constructions emerge from the same consistent rules.
