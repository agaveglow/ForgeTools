# First-Person Crafting and Creation System

## Purpose

MakeDo's crafting system is a first-person, hands-on creation environment. The player physically builds functional objects from components, tools and materials at appropriate workstations. It is not a recipe menu that converts an ingredient list into a finished item.

The system must support simple improvised tools through to complex electronic gadgets, remote devices, instruments, machines and custom equipment. It should be extensible: new objects should emerge from reusable component types, connection rules, fabrication operations and simulation systems rather than one-off crafting scripts.

## Core design principles

1. **Function before appearance.** Establish a working core, then customise its casing, colour, material, shape and finish. Cosmetic changes must not silently change functional behaviour unless the chosen material or geometry genuinely affects it.
2. **Hands-on first person interaction.** The player sees the workpiece, tools and hands-on operations in the world. Menus and overlays support the process but do not replace it.
3. **Blueprint as guidance, not a recipe lock.** A blueprint describes intended structure, dimensions, components, connections and functional targets. It can show missing steps and tolerances, but should not prevent experimentation or unusual assemblies.
4. **Tools and stations define capability.** The available operations depend on the player's tools, station attachments, materials and skill. A universal crafting station is explicitly avoided.
5. **Components remain real objects.** Parts have identity, dimensions, ports, properties, condition and compatibility. They are assembled, positioned, fastened and connected.
6. **Test the result, don't assume success.** The simulation evaluates what the player actually built. Incorrect polarity, weak fasteners, poor alignment, unsuitable materials or bad code create symptoms and faults rather than being automatically corrected.
7. **Shared foundation, specialised disciplines.** Mechanical, electrical, electronic, software, fabrication and finishing workflows share inventory, component, blueprint and interaction foundations, but retain discipline-specific rules.

## Player workflow

### 1. Start a design

The player can:
- Select a discovered or purchased blueprint.
- Duplicate and modify an existing design.
- Start from a blank workpiece or project.
- Save a personal design as a reusable blueprint once it has been documented.

A blueprint can contain:
- Intended purpose and functional targets.
- An assembly tree and component instances.
- Required interfaces, terminals and connection types.
- Suggested dimensions, tolerances and material properties.
- Wiring or signal diagrams where relevant.
- Fabrication drawings and operation notes.
- Optional appearance references.

Blueprints should support substitutions. A suggested component may be replaced by another part if its actual properties and interfaces make the design viable.

### 2. Prepare the workpiece

The player selects a suitable workstation and physically prepares the material or base object. Depending on the task, this may involve measuring, marking, clamping, cutting, drilling, shaping, stripping, cleaning or mounting.

The workstation checks capability, not recipe membership. For example, a basic bench may hold and assemble parts but lack the precision tooling required for a fine PCB operation.

### 3. Build the functional core

The player creates the object's essential structure and function:
- A basic multitool might begin with a handle, pivot, tool elements and locking mechanism.
- A remote device might begin with a power source, controller, input controls and output interface.
- A sensor gadget might begin with a sensor, circuit, power regulation and a housing that protects its components.

The player places and aligns individual components, then fastens or connects them using the appropriate method. Operations should be visible and tactile: selecting a tool, positioning it, applying it and seeing the result.

### 4. Integrate and configure

Add optional or advanced systems:
- Batteries and power regulation.
- Switches, buttons, dials and displays.
- Sensors, actuators, motors and indicators.
- Individual wires, terminals, connectors and circuit boards.
- Microcontrollers, processors, firmware and configuration.
- Mechanical linkages, gears, springs, pivots and fasteners.

Connections are typed and explicit. A part that physically fits is not necessarily electrically, mechanically or logically compatible.

### 5. Test, diagnose and refine

The player uses appropriate test equipment and performs functional checks. The game reports observations and symptoms rather than simply saying the recipe failed.

Examples:
- A multitool opens but its locking mechanism slips under load.
- A remote powers on but its transmitter is misconfigured or its antenna connection is poor.
- A gadget draws too much current, overheats or has an intermittent connection.
- A casing is attractive but blocks a sensor or prevents access to a serviceable component.

The player can return to the assembly, replace parts, rework joints, adjust settings and test again.

### 6. Finish and customise appearance

Once the functional core exists, the player can personalise its appearance:
- Change colours and surface finishes.
- Apply paint, coatings, decals, labels and markings.
- Select casing panels, grips, handles and covers.
- Add decorative elements, trim, lights and non-functional attachments.
- Adjust supported geometry and proportions within fabrication limits.

Appearance is a separate layer in the design model. It should not overwrite component identities or functional connections. Cosmetic shells may still have physical consequences where appropriate: mass, heat insulation, impact protection, water resistance, dimensions or blocked vents/sensors.

## Workstations and specialist methods

Workstations are modular environments with tool slots, fixtures, power/data utilities and capability levels. Their capabilities should be data-driven so new stations and upgrades can be added without rewriting the crafting system.

| Workstation | Typical operations | Example creations |
|---|---|---|
| General assembly bench | Measure, clamp, hand-fit, fasten, basic assembly | Simple tools, handles, brackets, enclosures |
| Mechanical workshop | Drill, cut, tap, file, press, align, lubricate | Multitools, mechanisms, hinges, compact machines |
| Electronics bench | Strip, crimp, solder, desolder, test continuity, assemble circuits | Remote devices, controllers, sensors, gadgets |
| PCB/fine electronics station | Prepare boards, place components, inspect traces, rework fine joints | Custom circuit boards and compact electronics |
| Fabrication station | Cut, bend, form, machine and join materials | Frames, housings, custom brackets and panels |
| Computer/programming station | Write, flash, configure and debug software/firmware | Programmable remotes, smart devices, controllers |
| Finishing station | Paint, coat, texture, label and apply surface treatments | Custom appearance and protective finishes |
| Test and calibration bench | Measure electrical, mechanical, thermal and signal behaviour | Validation and fault diagnosis |

A station's capability should depend on installed equipment and utilities. Upgrades may add precision, supported material types, work area, clamping options, extraction, power, diagnostic instruments or automation.

## Tools and operations

Tools are functional equipment, not just unlock tokens. A tool has a purpose, interaction method, condition and capability range.

### General and mechanical
- Tape measure, ruler, square, calipers and marking tools.
- Vice, clamps, jigs and alignment fixtures.
- Screwdrivers, spanners, pliers, cutters and files.
- Drill, taps, dies, saws and presses.
- Riveting, fastening, joining and bearing-installation tools.

### Electrical and electronics
- Wire cutters and strippers.
- Crimping tools and connector dies.
- Soldering iron, hot air and desoldering tools.
- Multimeter, continuity tester, bench power supply.
- Oscilloscope, logic analyser and signal generator.
- Magnification and inspection equipment.

### Fabrication and finishing
- Cutting, bending, drilling and shaping tools.
- Material-specific joining tools.
- Sanding, polishing and surface preparation.
- Paint application, masking and coating equipment.

The operation model should capture the action, target, tool, material, parameters and outcome. Tool quality, wear, player technique and workpiece condition can influence precision and reliability.

## First-person interaction and UI

Keep the physical workpiece central and visible. Use contextual interaction prompts and restrained overlays.

Suggested layout:
- **World view:** first-person view of the bench, workpiece, hands and tools.
- **Blueprint overlay:** optional ghosted geometry, dimensions, labels and connection paths.
- **Part selection:** nearby tray, inventory or assembly tree for choosing a component.
- **Operation prompt:** current tool, target surface/port, required action and relevant control.
- **Inspection overlay:** dimensions, material, condition, ports, compatibility and test readings.
- **Progress/evidence panel:** completed operations, outstanding blueprint targets and detected faults.

Interaction should be contextual:
- Pick up, place, rotate and align components.
- Clamp or fixture a workpiece before precision operations.
- Select a tool and target a surface, fastener, terminal or feature.
- Perform an operation through a short, readable interaction sequence.
- Inspect at close range and zoom in for precision work.
- Undo only where physically plausible; otherwise allow disassembly, rework or replacement.

Do not turn every action into a long repetitive minigame. Use interaction depth where it changes the outcome: alignment, soldering, crimp quality, drilling accuracy, fastening torque and calibration are meaningful candidates.

## Data and simulation architecture

The crafting system should build on the existing MakeDo component and connection direction.

### Core data concepts

- **Blueprint:** reusable design intent, assembly hierarchy, constraints and optional appearance data.
- **Craft project:** a player's in-progress instance of a blueprint or blank design.
- **Workpiece:** the physical object currently being modified.
- **Component instance:** unique part with type, dimensions, material, condition, properties and ports.
- **Port/interface:** typed attachment, electrical terminal, fluid connection, data interface or mechanical coupling.
- **Connection:** explicit relationship between compatible ports, with relevant properties such as fastening method, wire gauge, resistance or signal type.
- **Operation:** a recorded fabrication, assembly, finishing, programming or test action.
- **Workstation:** available operations, tool slots, fixtures, utilities and capability parameters.
- **Tool instance:** supported operations, precision/capacity, condition and installed consumables.
- **Appearance layer:** colours, finishes, decals, cosmetic geometry and optional physical effects.

### Important separation

Keep three concerns distinct:
1. **Design intent:** what the blueprint proposes.
2. **Physical construction:** what components and connections the player actually made.
3. **Observed behaviour:** what the simulation determines from the real construction.

The blueprint must never be treated as proof that the player built the intended object. The physical assembly is authoritative.

### Persistence

Save project identity, blueprint reference/version, component instances, placements, orientations, connections, material usage, operation history where needed, component condition, firmware/configuration and appearance data. Introduce versioned save migrations and regression tests before adding persistent crafting state to existing saves.

## Suggested first playable slice

Start with a small but expressive creation loop rather than a large catalogue.

**Prototype object: a simple handheld remote device.**

1. Open a small electronics workbench in first person.
2. Select a blank project or a basic remote blueprint.
3. Choose and mount a simple base/board.
4. Add a power source, controller, button and transmitter module.
5. Connect the required terminals with individual wires or a simple board connection.
6. Fit a basic casing and check that the controls and ports remain accessible.
7. Flash or configure basic firmware at a computer station.
8. Test power, button input and transmission at the test bench.
9. Diagnose and correct a deliberate fault.
10. Apply colours, casing panels and decals without rebuilding the functional core.

This prototype proves the important architecture: blueprint guidance, physical component instances, workstation-specific operations, explicit connections, functional testing and a separate appearance layer.

## Implementation phases

- **C0 — Interaction foundation:** first-person workbench mode, workpiece focus, pickup/place/rotate, contextual tool selection and inspection.
- **C1 — Blueprint and project model:** create/open projects, blueprint ghosting, assembly tree, component requirements and progress evidence.
- **C2 — Physical assembly:** component instances, ports, alignment, fasteners and disassembly.
- **C3 — Crafting operations:** tool capabilities, material operations, operation outcomes and workstation capability checks.
- **C4 — Electronics prototype:** remote device, power, controls, terminal-level wiring, firmware/configuration and test equipment.
- **C5 — Appearance layer:** colour, finish, casing variants, decals and cosmetic attachments.
- **C6 — Expansion:** multitools, sensors, handheld gadgets, mechanical devices, PC/electronics builds and more advanced fabrication.

## Acceptance criteria

The first playable crafting slice is successful when:
- The player performs creation in first person at a physical workstation.
- A blueprint guides but does not dictate the final object.
- Components are individually selected, positioned and connected.
- Workstation and tool capabilities affect which operations are possible.
- The object can be assembled incorrectly and produce understandable faults.
- The player can inspect, test, diagnose, rework and retest it.
- Appearance can be customised independently of the functional core.
- The project can be saved and restored without losing component identity or connections.
- The architecture supports new object families without a bespoke crafting menu for each one.


## Resource gathering and essential tool progression

Tools are a primary progression system. They should let the player reach, recover, process and understand resources that were previously inaccessible. Progression should come from acquiring capabilities and learning processes, not simply reaching a level or collecting enough generic currency.

### Core loop

1. **Scavenge by hand:** collect loose scrap, timber, basic fasteners, discarded containers and visibly accessible components.
2. **Make or find basic tools:** use recovered materials to create simple hand tools, or discover usable tools in the world.
3. **Unlock new recovery methods:** cut, pry, dismantle, drill, strip, extract, test and separate materials.
4. **Process raw resources:** turn recovered material into usable stock such as cut lengths, sheet, rods, wire, sorted components and prepared blanks.
5. **Build better tools and stations:** use processed materials and recovered specialist components to access more demanding operations.
6. **Reach new resource sources:** tackle sealed equipment, larger machinery, industrial scrap, electronic waste and hazardous or difficult environments using suitable equipment.

A tool should unlock an operation, not a fixed loot table. The same tool may be useful on many different objects, while the object's material, construction and condition determine the result.

### Essential early tools

| Tool | Core use | New opportunities |
|---|---|---|
| Pry bar | Lever apart nailed, wedged or clipped objects | Pallets, crates, panels, basic dismantling |
| Hammer | Drive, loosen and shape simple materials | Fasteners, basic fabrication and repair |
| Screwdriver set | Remove screws and access covers | Appliances, electronics housings, equipment panels |
| Pliers | Grip, bend, twist and pull | Wire recovery, clips, small mechanisms |
| Wire cutters/strippers | Cut and prepare conductors | Reusable wire, electrical repair and custom wiring |
| Adjustable spanner/socket set | Undo nuts and bolts | Mechanical assemblies, vehicle parts and machinery |
| Hand saw/hacksaw | Cut timber, plastic and suitable thin metal | Stock preparation and controlled dismantling |
| Utility knife | Cut packaging, insulation and soft materials | Cable preparation, material trimming |
| Measuring tape/ruler and marker | Measure and mark workpieces | Accurate fabrication and repeatable builds |
| Multimeter | Measure voltage, resistance and continuity | Identify reusable electronics, diagnose faults and verify circuits |

The first tool set should be compact. Avoid requiring a large inventory of near-identical tools before the player can make anything useful.

### Mid-stage specialist tools

- Cordless drill and bit set: drilling, driving fasteners and controlled disassembly.
- Rotary tool: grinding, trimming, sanding and precision material removal.
- Soldering iron: repair boards, join wires and build simple circuits.
- Crimping tool and connector dies: make reliable cable terminations.
- Bench vice and clamps: hold workpieces for accurate operations.
- Heat gun: controlled heat-shrink, softening and selected repair operations.
- Bench power supply: power and test electronic assemblies safely.
- Calipers and square: precision measurement and alignment.
- Tap and die set: create and repair threaded holes and fasteners.

### Advanced equipment

- Drill press, pillar drill and milling equipment.
- Metal cutting, bending and forming equipment.
- Welding or specialist joining equipment.
- PCB rework station, hot air and magnification.
- Oscilloscope, logic analyser and signal generator.
- Material separation and recovery equipment.
- Diagnostic scanners and programmable test rigs.

Advanced equipment should require suitable workstations, utilities, consumables, safety fixtures and operator capability. Owning a tool alone should not make every operation possible.

### Resource families

Use meaningful material families with distinct recovery and processing behaviour:

- **Timber:** boards, planks, dowels, handles and structural blanks.
- **Ferrous metals:** steel sections, fasteners, plates, shafts and tool stock.
- **Non-ferrous metals:** copper wire, aluminium sheet, brass fittings and heat sinks.
- **Polymers:** plastic housings, insulation, flexible parts and printable stock.
- **Electrical materials:** cable, connectors, switches, fuses, terminals and power supplies.
- **Electronic components:** resistors, capacitors, diodes, transistors, sensors, controllers and displays.
- **Mechanical components:** bearings, springs, gears, shafts, hinges and motors.
- **Consumables:** solder, flux, abrasive sheets, drill bits, cutting discs, adhesives and coatings.

Avoid reducing all recovered material to generic scrap. A damaged device may contain a reusable motor, connector, copper wire, fasteners and a casing, each recovered through different operations.

### Resource recovery is physical

A target object should expose meaningful construction and material clues. The player chooses an approach based on what they can see and inspect.

Examples:
- Unscrew an access panel to preserve its fasteners and avoid damaging the casing.
- Pry it open quickly but risk bending or breaking clips.
- Cut a cable to recover it quickly, but lose reusable connectors.
- Desolder a component carefully to preserve it, or remove the board destructively for faster bulk recovery.
- Strip a machine down in stages to recover valuable subassemblies before separating raw materials.

Tool choice, target material, access, technique and tool condition influence speed, damage and recovery quality. Do not make every object yield the same resources regardless of how it is dismantled.

### Tool condition, consumables and repair

Tools can wear, become blunt, lose calibration or fail. Wear should be legible and repairable:
- Cutting edges dull and may need sharpening or replacement.
- Drill bits wear or break under poor technique.
- Batteries discharge and can be swapped or charged.
- Soldering tips oxidise and need cleaning or replacement.
- Measuring instruments can lose calibration.
- Consumables are consumed by relevant operations, not by arbitrary timers.

Basic hand tools should be repairable with accessible materials. Specialist tools may require replacement parts, calibration or a more capable station. Avoid excessive durability micromanagement: wear should create meaningful maintenance decisions, not constant busywork.

### Progression without hard recipe locks

- Show why an operation cannot currently be performed: missing tool, insufficient reach, unsuitable material, no fixture, unavailable station capability or missing consumable.
- Allow alternative methods when physically plausible. A hacksaw may substitute for a powered metal saw, but take longer and produce a rougher cut.
- Let players improvise. A makeshift tool can work with lower precision, higher effort or greater risk.
- Make discoveries useful: inspecting an unfamiliar object can reveal material, fastener type, hidden access points or likely recoverable components.
- Do not gate basic creativity behind arbitrary character levels. Progression is primarily about tools, knowledge, resources, workstations and player experimentation.

### First progression milestone

The initial playable resource loop should support:
1. Collect loose timber, scrap and discarded components by hand.
2. Find or assemble a basic pry bar, hammer and screwdriver.
3. Dismantle a crate and a discarded appliance using different approaches.
4. Recover fasteners, wire, a motor, a switch and useful casing material.
5. Use pliers and wire cutters to recover and prepare conductors.
6. Build a simple workbench fixture and a basic electronics tool setup.
7. Assemble and test a rudimentary remote device.
8. Discover that better tools and careful recovery preserve more valuable components.

This gives the player a reason to explore, salvage, craft, maintain tools and improve their workshop before expanding into larger machines and advanced engineering.

## Speculative and science-fiction engineering

### Design direction

MakeDo should eventually let players move beyond present-day engineering into experimental and science-fiction technology. Real engineering remains the foundation: materials have properties, systems need energy, structures need support, signals need interfaces and devices must be tested. The game can then introduce fictional discoveries that extend those rules in consistent, learnable ways.

The goal is not a conventional technology tree that awards finished futuristic gadgets. Players should discover unfamiliar phenomena, build instruments to investigate them, develop processes to manipulate them and construct devices from the parts they understand.

**The player invents the machine; the game simulates the consequences.**

### A progression from known engineering to the unknown

1. **Known technology:** hand tools, mechanical assemblies, electronics, motors, sensors, computers and fabrication.
2. **Experimental engineering:** unusual alloys, high-density energy storage, advanced materials, autonomous control, precision field measurement and unconventional power conversion.
3. **Breakthrough technology:** discovered materials or phenomena that cannot be explained by ordinary components alone, but can be investigated and reproduced.
4. **Applied speculative engineering:** devices that use those discoveries for new capabilities, with clear operating limits, failure modes and resource costs.
5. **Player-led invention:** combine established and experimental subsystems into original machines, tools, vehicles, infrastructure and remote equipment.

These are capability bands, not level gates. A player may discover an advanced component early but lack the tools, knowledge, energy supply or manufacturing capability to use it reliably.

### Fictional technology families

Treat the following as potential design spaces, not promises that every feature must ship.

| Technology family | Possible discoveries | Creation opportunities |
|---|---|---|
| Exotic materials | Metamaterials, self-healing composites, programmable matter, unusual conductive or thermal properties | Adaptive casing, resilient structures, tunable components |
| Field engineering | Electromagnetic shaping, containment fields, directed force and shielding | Manipulators, field tools, protective barriers, contactless couplings |
| Energy systems | High-density storage, unconventional generation, exotic conversion and containment | Compact power packs, experimental generators, long-duration devices |
| Photonics and signals | Coherent light, unusual waveguides, high-bandwidth or non-standard signal behaviour | Scanners, optical links, precision sensors and communication devices |
| Robotics and autonomy | Distributed control, adaptive actuators, swarms and machine perception | Drones, robotic helpers, automated workshop equipment |
| Spatial engineering | Fictional localised mass, inertia or spatial effects with strict constraints | Experimental lifting, stabilisation, transport and precision positioning |
| Synthetic biology | Engineered organic materials, bio-electrical systems and grown structures | Living sensors, repairable bio-composites and hybrid devices |
| Computation | Unconventional processors, neuromorphic systems and novel data substrates | Adaptive controllers, simulation tools and autonomous machines |

Each family needs a distinct set of physical interactions and engineering constraints. Avoid making every futuristic item a reskinned battery, circuit board or generic energy crystal.

### Discovery should be an engineering process

A breakthrough should create a chain of playable problems:

1. **Encounter:** find an unfamiliar device, material, signal, structure or environmental effect.
2. **Observe:** use ordinary instruments first. Record measurable behaviour, temperature, field strength, mass, emissions, response or instability.
3. **Contain and handle:** build suitable fixtures, shielding, isolation, cooling or remote manipulation equipment where necessary.
4. **Experiment:** vary one parameter at a time, compare samples and test hypotheses. Poor experiments can damage samples or equipment.
5. **Characterise:** establish repeatable properties, operating ranges, compatibility and failure conditions.
6. **Reproduce:** create a controlled process or component that produces the effect reliably.
7. **Apply:** design a prototype around the new capability, integrate it with conventional systems and test it under load.
8. **Industrialise:** build better stations, tooling, supply systems and safety equipment to make the technology practical.

Discovery records should preserve observations and test results. A blueprint may describe a working arrangement, but the player should still understand and construct the physical system.

### Experimental components and interfaces

Speculative components must use the same extensible component architecture as conventional parts. They can introduce new port types and simulation behaviours without bypassing assembly.

Potential interface categories:
- Conventional electrical power and signal.
- Optical, radio-frequency or other wave-based interfaces.
- Thermal transfer and active cooling.
- Mechanical force, torque and motion.
- Field generation, sensing and containment.
- Material feedstock and transformation.
- Biological, chemical or other specialised exchange.
- Data, control and synchronisation.

A component should declare what it consumes, produces, senses, stores, transforms and requires to operate. Connections must remain explicit. Two components may physically mount together while remaining incompatible at the functional interface.

### Make futuristic technology powerful but not effortless

Every speculative capability needs constraints that make engineering choices meaningful:
- Energy demand, storage capacity and conversion losses.
- Heat generation, cooling requirements and thermal limits.
- Range, precision, stability and environmental interference.
- Material scarcity, purity, fatigue and degradation.
- Calibration, containment and maintenance.
- Start-up time, control complexity and safe shutdown.
- Failure states with observable symptoms and recoverable consequences.

For example, a field manipulator should not simply move anything at any distance. Its effect could depend on target mass, distance, geometry, field alignment, available power, stability and interference. A prototype might lift a small object but become unstable when overloaded. Better coils, sensors, cooling and control loops could improve performance through real construction choices.

Fictional physics can break today's limits, but it must not break the game's internal consistency.

### Experimental workshop equipment

Advanced creation should require purpose-built tools and facilities:
- Material analysers and sample preparation equipment.
- Field probes, spectrum analysers and environmental sensors.
- Shielded test enclosures and remote operation fixtures.
- High-energy power supplies, pulse equipment and containment rigs.
- Precision deposition, synthesis or programmable fabrication equipment.
- Thermal management, vacuum or controlled-atmosphere facilities.
- Simulation and control computers for modelling and tuning experimental systems.

These facilities should themselves be constructed and upgraded from physical modules. A new discovery can therefore create an entire workshop progression rather than a single unlock.

### Example invention path: a field-assisted salvage tool

1. The player discovers a damaged device producing an unusual local force response.
2. A basic sensor detects a repeatable effect but cannot identify its source.
3. The player builds a shielded test rig and records the effect under controlled conditions.
4. Recovered coils, conductors, sensors and an unfamiliar core are assembled into an experimental field generator.
5. The first prototype can move only small, nearby metal objects and overheats quickly.
6. The player improves alignment, feedback control, cooling and power delivery.
7. A refined handheld tool can retrieve heavy objects from awkward spaces, hold components during assembly or manipulate parts without direct contact.
8. New applications emerge from the same underlying system, including remote fixtures, robotic tools and specialised machinery.

The same principle should support inventions the designers did not explicitly list, provided their components, interfaces and simulated properties make them viable.

### Protect creative freedom

- Do not reserve all futuristic devices for fixed recipes or one-click unlocks.
- Let players combine conventional and speculative subsystems.
- Let experimental parts be repurposed outside their original intended use.
- Allow incomplete, unstable and inefficient prototypes to function partially.
- Reward measurement, documentation and repeatable experiments.
- Support player-authored blueprints and shareable designs.
- Keep the simulation authoritative: the game evaluates the actual construction, not the name the player gives it.
- Add new technology families through data-driven components, interfaces, operations and simulation modules wherever possible.

### Architecture requirement

The simulation must support extension without turning the core crafting system into a collection of special cases. New technology should be introduced through:
- New component definitions and properties.
- New typed ports and connection rules.
- New operations and workstation capabilities.
- New material behaviours and processing methods.
- New simulation systems for the phenomenon being modelled.
- New diagnostics, instruments and failure modes.
- Versioned persistence for any new state.

The conventional engineering layer must remain playable and useful throughout the game. Advanced technology should expand what can be built, not make basic tools, mechanics, electronics and fabrication obsolete.

## Item Creator: functional requirements and open construction

### Core contract

Every buildable item has a **functional specification**: a description of what the item must do, the minimum capabilities required to do it, and the conditions under which it is expected to work.

The specification is not a fixed ingredient list. It defines outcomes and constraints. Players may choose different components, layouts, materials, mechanisms and technologies as long as the actual construction satisfies the required capabilities.

The item creator must keep these separate:
1. **Intended function:** what the player wants the item to do.
2. **Minimum requirements:** the capabilities and constraints needed for that function.
3. **Chosen implementation:** the actual components, geometry, materials, connections and software.
4. **Measured performance:** what the completed construction can really do.

A blueprint is a proposal for an implementation. The physical build and its measured behaviour are authoritative.

### Functional specification model

An item definition should describe:
- Purpose and one or more functional behaviours.
- Required capabilities, expressed as testable conditions rather than exact part names.
- Required interfaces and compatible connection types.
- Structural and geometric constraints.
- Power, energy, thermal and material constraints where relevant.
- Operating envelope: load, range, speed, precision, duration, environment or other applicable limits.
- Safety and failure constraints where appropriate.
- Test procedures and measurable acceptance thresholds.
- Optional capabilities and upgrade targets.
- Appearance guidance, kept separate from functional requirements.

Requirements should be composable. A remote control might require power delivery, user input, processing and signal transmission. A drone might require a structure, propulsion, control, sensing, power and stable flight. A speculative device can add new capability types without changing the overall creator contract.

### Requirements are capability-based, not ingredient-based

A requirement should ask for a capability such as:
- Supply a stable voltage and enough current for the intended load.
- Detect a specified physical input within a defined range.
- Convert electrical power into controlled rotational motion.
- Transmit a signal that a compatible receiver can detect at the required range.
- Support a specified load without unacceptable deformation.
- Maintain an operating temperature within component limits.
- Provide a valid control path from input to output.

It should not demand a particular named component if multiple implementations are viable. A player might satisfy a motion requirement with a conventional motor, a geared actuator or a fictional field-based mechanism, provided the implementation exposes the necessary interface and passes the relevant tests.

Exact parts may still be required where the design genuinely depends on a unique interface, material or discovered technology. Such restrictions must be explained by the engineering, not arbitrary recipe rules.

### Three validation layers

**1. Structural validation**
- Are components physically placed and attached?
- Do dimensions, clearances and mounting points make sense?
- Are fasteners, joints and supports adequate for the expected loads?
- Are access, serviceability, ventilation and moving-part clearances acceptable?

**2. Functional validation**
- Are the required capabilities present?
- Are interfaces compatible and correctly connected?
- Can energy, force, signals, materials or data flow through the required system?
- Are the control and software paths complete?
- Are operating limits and dependencies satisfied?

**3. Operational validation**
- Does the assembled item actually perform its intended behaviour?
- Does it pass the specified tests under representative loads and conditions?
- Does it remain stable over time?
- What are its measured range, output, efficiency, precision, reliability and failure modes?

Passing structural validation does not imply functional success. Passing a static functional check does not guarantee operational performance under load.

### Build states and feedback

The creator should communicate the build state without hiding the reasons:

- **Incomplete:** one or more minimum requirements are absent.
- **Invalid construction:** components or connections conflict with physical or interface constraints.
- **Prototype:** the item can perform some behaviour but has not passed its acceptance tests.
- **Functional:** all minimum acceptance criteria are met.
- **Degraded or unstable:** it works, but performance is below target or faults emerge under certain conditions.
- **Enhanced:** the minimum function works and additional capabilities or performance targets are achieved.

The player should see which requirement is unmet, the evidence behind the result and a useful diagnostic path. Avoid a single opaque percentage or a generic red/green recipe indicator.

### Performance envelopes and emergent results

Minimum requirements establish the point at which an item can fulfil its intended purpose. They do not define its maximum potential.

Performance should emerge from the actual build:
- Component specifications and condition.
- Material properties and geometry.
- Connection quality and resistance.
- Mechanical losses, friction, backlash and structural flex.
- Power availability and conversion efficiency.
- Thermal behaviour and cooling.
- Firmware, control logic and calibration.
- Environmental conditions and operating load.

A remote that passes its basic transmission test might have a short range. A better antenna, cleaner power supply, improved receiver compatibility or different signal technology could extend that range. An actuator may technically work but be slow, weak or inefficient until its gearing, power delivery and control are improved.

The creator should show measured performance and relevant bottlenecks so players can improve a design through engineering rather than arbitrary quality tiers.

### Substitution, improvisation and alternative implementations

- Accept any component combination that genuinely satisfies the required interfaces and tests.
- Explain why a proposed substitution is unsuitable: voltage mismatch, insufficient load rating, incompatible signal, poor fit, inadequate thermal tolerance or another concrete reason.
- Permit improvised alternatives where the physics allows them, while modelling the trade-offs in reliability, precision, time, wear or risk.
- Allow optional subsystems to improve performance without being mandatory for the minimum function.
- Let a player meet the same functional requirement through conventional or speculative technology.
- Do not silently auto-correct polarity, wiring, geometry, code or assembly errors.

### Example: handheld remote

**Intended function:** a user presses a control and a compatible receiver detects the command.

Minimum capabilities:
- A power source and suitable power delivery.
- A physical input that produces a readable state.
- A controller or equivalent logic path that interprets the input.
- A compatible signal-generation and transmission path.
- A working antenna or other transmission interface.
- Complete connections and valid configuration/firmware.
- A successful end-to-end transmission test with a compatible receiver.

The player may choose different batteries, controllers, switches, transmitter modules, antenna designs, layouts and casings. The blueprint can recommend a known-good design, but it must not require those exact parts when another implementation can meet the same specification.

Possible measured outcomes:
- Passes basic command transmission but has limited range.
- Works intermittently because of a poor connection.
- Transmits reliably but consumes excessive power.
- Passes the basic test and gains extended range after antenna and power-system improvements.
- Gains new functions through additional controls, sensors or experimental signal technology.

### Data and implementation boundary

Keep item specifications separate from physical item instances.

- **Item specification:** functional requirements, acceptance tests, optional targets and descriptive metadata.
- **Blueprint:** proposed assembly tree, parts, placements, connections, materials and operations.
- **Build instance:** the actual physical components, geometry, connections, condition and configuration.
- **Validation report:** requirement-by-requirement evidence, test readings, failures and measured performance.
- **Appearance configuration:** cosmetic and finish choices, with only genuine physical effects influencing simulation.

Validation should be deterministic and testable. Requirement evaluators should consume the build instance and simulation observations, then return structured evidence. The client presents that evidence but never decides whether the item works.

This separation allows the same creator to support tools, vehicles, electronics, robots, machines and science-fiction inventions without a separate recipe system for every item family.

## Procedural worlds, buildings and recoverable object ecosystems

### World-generation direction

MakeDo should grow from the current authored Garage Street prototype into a seeded, procedurally generated world. Generation should create places that feel coherent and explorable rather than scattering unrelated buildings and loot containers across a map.

The seed should determine a reproducible world layout. The same seed and generation version should recreate the same region, while different seeds produce different layouts, building combinations, object populations, damage patterns and discoveries. Important authored locations, story locations and player-owned property can remain deliberately placed where narrative or gameplay requires them.

Generation should be layered:

1. **Region layout:** terrain, roads, paths, waterways, boundaries, settlements and industrial zones.
2. **District planning:** residential streets, commercial centres, industrial estates, rural properties, service yards, research sites and abandoned areas.
3. **Building placement:** choose building footprints, orientation, construction style, access points and surrounding space appropriate to the district.
4. **Building construction:** assemble buildings from reusable structural modules rather than treating every building as one opaque block.
5. **Interior layout:** generate rooms, corridors, stairs, doors, windows, service spaces, furniture and infrastructure that fit the building's purpose.
6. **Object population:** place plausible furniture, equipment, tools, appliances, machinery, personal effects, containers and loose materials.
7. **Condition and events:** determine wear, damage, repairs, abandonment, contamination, power state, missing parts and signs of previous activity.
8. **Discovery and persistence:** keep generated identities stable so a visited, searched, dismantled or modified location remains changed after saving and reloading.

Generation should use reusable modules and constraints. A warehouse needs loading access, storage space and structural supports; a house needs rooms and domestic infrastructure; a workshop needs work areas, power and equipment. Randomness chooses among plausible arrangements, not whether basic architectural logic exists.

### Buildings are assembled systems

Buildings should be made from individually represented structural and service elements:
- Foundations, floors, walls, partitions, ceilings and roof sections.
- Doors, windows, shutters, stairs, ladders and access hatches.
- Structural beams, columns, supports, braces and damaged sections.
- Electrical supply, distribution boards, wiring, sockets, lights and backup power.
- Plumbing, heating, ventilation, drainage and environmental controls.
- Security systems, cameras, alarms, locks, access panels and network equipment.
- Furniture, fixtures, storage, work surfaces and installed machinery.

Not every element needs full simulation from the beginning. The data model should nevertheless allow an element to be inspected, damaged, repaired, removed or replaced independently where gameplay calls for it. Structural and service dependencies should matter: removing a support can destabilise a structure; cutting power can disable equipment; breaking a pipe can affect nearby spaces.

Interiors must be real navigable spaces with meaningful access and occlusion. A building should not be an inaccessible box with a loot menu behind its door.

### Every recoverable object has an identity

The world should populate with object instances, not generic loot containers. An object instance is based on an archetype but receives its own identity and state.

An object instance should support:
- Archetype and model/geometry definition.
- Unique instance ID and world location.
- Manufacturer, model, age or provenance where relevant to the fiction.
- Materials, dimensions, mass and physical properties.
- Installed component instances and their assembly relationships.
- Condition per component, not just one overall health value.
- Specific faults, damage, missing parts and modifications.
- Power state, stored energy, configuration, firmware or data where relevant.
- Fasteners, access panels, connectors and dismantling methods.
- Recovery history and whether components have already been removed.

An archetype describes a family, such as a portable radio, cordless drill, desktop computer, generator, camera, vehicle, weapon or industrial controller. It does not dictate the exact state of every instance. Two radios can have different circuit boards, batteries, speakers, aerials, casing materials, faults and levels of wear.

### Custom parts and component-level recovery

Objects should be assembled from reusable component definitions and unique component instances. Components should expose their real properties and interfaces to the simulation.

Examples:
- A radio can contain a casing, speaker, antenna, tuning controls, circuit board, capacitors, resistors, integrated circuits, wiring, battery contacts and fasteners.
- A damaged power tool can contain a motor, gearbox, trigger, battery pack, switchgear, chuck, bearings, casing and damaged cable.
- A computer can contain a motherboard, processor, memory, storage, power supply, cooling system, connectors and expansion devices.
- A vehicle can contain the existing modular rig components plus additional electrical, interior, control and body systems.
- A weapon or other specialised device can be treated as a complete engineered object with its own component definitions, condition, interfaces, maintenance and safe handling rules, rather than a generic inventory icon.

Recovery should preserve the identity and condition of the actual component instance. Removing a corroded motor should give the player that motor, with its measured condition and faults; it should not award a generic "motor part". If the player repairs or modifies it, those changes remain attached to that instance.

Component definitions should be reusable across different object families. A switch, bearing, connector, motor or power cell may appear in many different devices. Compatibility should be based on properties and interfaces, not only matching names.

### Damage should create different engineering problems

Damage is localised and descriptive. Possible states include:
- Cracked, bent, dented, warped or missing structural pieces.
- Corrosion, contamination, moisture ingress and worn surfaces.
- Burnt traces, failed components, damaged insulation and broken conductors.
- Seized bearings, stripped threads, broken gears and worn mechanisms.
- Flat, degraded, leaking or unstable power sources.
- Broken displays, controls, sensors, connectors and protective covers.
- Missing fasteners, improvised repairs, mismatched replacement parts and previous modifications.

Damage must have consequences. A cracked casing may reduce protection; a bent shaft may introduce vibration; a burnt circuit may interrupt a signal; a seized bearing may prevent movement. Cosmetic damage can remain cosmetic, but any functional effect should be represented explicitly.

The same damage should influence recovery choices. A careful dismantling approach may preserve a fragile board or connector, while prying or cutting may make the operation faster but damage nearby parts. Tools, access, skill, material and object condition determine the outcome.

### Loot is the result of the world, not a reward table

Object populations should follow the location's purpose, history and condition. A domestic property, repair shop, research laboratory, vehicle depot and abandoned factory should have different object ecosystems.

Use generation rules to determine plausible object families and then construct individual instances. Avoid a generic crate that randomly awards unrelated high-value items. A container can hold objects, but those objects should have a reason to be there.

Variation can come from:
- Different manufacturers, product generations and component revisions.
- Alternate component suppliers and quality grades.
- Different material choices and construction methods.
- Unique wear, faults, modifications and missing components.
- Different contents, storage arrangements and signs of previous occupants.
- Rare experimental devices or unusual materials placed in locations that support their discovery.

Weapons, tools, gadgets, machinery and everyday objects should all follow the same instance/component framework. Their gameplay roles differ, but they should not require separate abstract loot systems.

### Generated content must be reproducible and persistent

Procedural generation must be deterministic for a given seed and generation version. Use stable sub-seeds or deterministic ID derivation for districts, buildings, interiors and object populations so adding a new decorative detail does not reshuffle every object in the world.

Once the player interacts with a generated location, save its changed state:
- Removed or recovered components.
- Opened, locked, broken or repaired access points.
- Moved or modified objects.
- Damage, power and environmental state.
- Player-built structures and installed equipment.
- Discovered information and experimental observations.

Use a generation version alongside the world seed. Save migrations should preserve existing authored worlds and player progress when the generation system evolves.

### Implementation sequence

Build this as a set of playable vertical slices:

- **W0 — Seeded region variation:** deterministic terrain features, roads, district boundaries and points of interest while preserving the current Garage Street as a known test location.
- **W1 — Modular building generator:** reusable shells, footprints, entrances, windows, roof variants and collision.
- **W2 — Navigable interiors:** room graphs, partitions, doors, stairs, furniture and interior visibility.
- **W3 — Object archetypes and instances:** unique IDs, component trees, condition, damage and world placement.
- **W4 — Physical dismantling:** inspect, access, remove fasteners, open covers, disconnect and recover individual components with tool-dependent outcomes.
- **W5 — Persistent generated world:** save changed buildings and object/component states with versioned migrations.
- **W6 — Population and discovery depth:** larger object families, unusual gadgets, weapons, machinery, rare materials, environmental stories and experimental finds.

The first end-to-end proof should be a generated workshop or small industrial building containing a damaged electronic device. The player enters, inspects the device, chooses how to open it, removes and tests individual components, then reuses a recovered component in a player-built device. This single loop validates world generation, interiors, object identity, damage, physical recovery, component simulation and creative construction together.

## First in-world component salvage slice

The first componentised object is now placed in the player yard as a damaged portable radio. It is a real simulation instance, not a generic pickup reward.

### Current playable interaction

- Approach the radio in the yard work area.
- Press **E** to open it for inspection. Press **E** again to close it.
- While it is open, press **F** to recover one component at a time.
- Each recovered component keeps its own instance ID, definition, material, interfaces, condition and fault list.
- The source object's component is marked recovered, so it cannot be collected twice.
- The radio becomes dismantled when all of its components have been recovered.
- The inventory HUD reports the number of recovered world-object components.
- The opened/dismantled state and recovered component instances are included in save snapshots.

### Engineering notes

The initial implementation deliberately uses the existing action-driven simulation boundary: the client sends interaction/inspection actions, and the simulation owns all state changes. This keeps the feature compatible with future multiplayer authority and avoids UI-side inventory mutation.

The object catalogue already defines several object families, but only the portable radio is currently placed in Garage Street. The visual is a temporary world prop; detailed per-archetype meshes, physical fastener removal, tool requirements, component-by-component access order, and actual component reuse in player-built devices remain follow-on work.

### Acceptance checks

- Seeded object generation produces repeatable component variants.
- The starter world contains a uniquely identified radio instance.
- Opening a nearby radio changes its persistent state.
- Each inspection action recovers exactly one component.
- Recovered components retain their data and are not duplicated.
- Save validation accepts the opened object and recovered inventory state.
- Older saves without object/component fields load with empty defaults.



## Current implementation status (0.2 playtest candidate)

The prototype has the first data and salvage foundations, not the full hands-on construction workflow.

Implemented:
- Data-driven archetypes for a portable radio, cordless drill, desktop computer, security camera and fictional field sidearm.
- Seeded object instances with individual component IDs, materials, interfaces, condition and possible faults.
- Four componentised objects placed in the starter yard and rendered as distinct first-pass props.
- Open an object, inspect its next recoverable component and recover one component at a time.
- Recovered components are stored in player inventory and persist through save/load.
- Inspection exposes component material, condition, reported faults and functional interfaces.
- Capability-based item specifications and validation, including a bridge that converts recovered component interfaces into build evidence. A component with reported faults is not assumed functional.

Not yet implemented:
- A first-person assembly/workpiece mode, component placement or physical fastening.
- A player-facing project/blueprint UI.
- Repair, cleaning, calibration or bench testing of generic recovered components.
- Arbitrary assembly of recovered components into a new device.
- Physical dismantling operations with tool requirements, fasteners and access order.
- A functional test harness that measures real behaviour of a player-built generic device.

The next meaningful integration step is to let the player select recovered components at a specialist bench, connect compatible interfaces in a build instance, and run a diagnostic/acceptance test. The capability validator should evaluate that actual assembly rather than a preset recipe.


### Recovered-component assembly model (next implementation slice)

The simulation now has a renderer-independent assembly model in `src/sim/deviceAssembly.ts`:

- Create a named device assembly and add recovered component instances by their stable IDs.
- Reject components that are still installed in a source object and prevent duplicate component identities.
- Connect two installed components only when both expose the exact same interface identifier. The model does not guess that `power.input` and `power.dc`, for example, are interchangeable.
- Remove a component and automatically remove its attached connections.
- Validate that every component belongs to one connected assembly graph; report disconnected parts and invalid connections.
- Adapt the assembly to the existing item specification validator, retaining component condition and faults and exposing no invented capacity measurements.

This is the first data/logic layer for a workbench. It is not yet wired to an in-game bench UI, save format or physical connection visuals. Interface direction, voltage/load compatibility and measured operating behaviour still need richer component metadata and simulation tests before an assembly can be considered operational.


### In-game workbench prototype

The first player-facing assembly panel is available from **MENU → Open workbench**. It reads the recovered component inventory and supports:

1. Naming the current draft.
2. Adding recovered component instances to the draft.
3. Selecting two installed components and choosing an interface identifier they both expose.
4. Creating an explicit connection.
5. Validating the draft for recovered status, component identity, connectivity, condition and reported faults.
6. Clearing the current draft.

The panel is deliberately a structural prototype. It does not consume inventory, persist an unfinished draft into a save, create a deployable world object, or prove that a device operates. A structurally valid assembly still requires electrical/mechanical compatibility checks and functional bench tests. The panel is accessible from the world menu while the simulation is paused; a physical in-world workbench station and proximity interaction are still planned.


### Component diagnostics

The workbench now includes **Run component diagnostics**. The diagnostic model in `src/sim/componentDiagnostics.ts` reports:

- A condition band: good, serviceable, degraded or critical.
- Known faults classified as electrical, mechanical, structural, optical, contamination or unknown.
- Severity and suggested inspection checks for each finding.
- Whether a fault is a potential candidate for routine bench service.

Diagnostics are advisory and do not modify the component. A clean report is not proof of operation; the relevant functional test must still be run. The fault classifier is deliberately conservative and uses the fault descriptions currently generated by world-object archetypes. It is not yet a live electrical measurement system or a repair simulator.


### Persistent assembly drafts and inventory ownership

Save format v8 stores workbench assemblies in the world state. Adding a recovered component to the active draft moves that component out of loose inventory; it cannot be added twice. Returning a component removes its connections and places the same component identity back into inventory. The assembly draft and its connections are included in automatic and named saves. Older v3–v7 saves migrate with an empty assembly list.


The workbench supports multiple named assembly projects in one world. Use **New build** to create another draft, the project selector to switch between them, and **Delete build** to remove a draft and return its installed components to inventory. Deleting a project does not destroy its parts. The save validator enforces unique component ownership across loose inventory and all saved assemblies.


### Explicit interface compatibility

Connections now support a small, explicit compatibility registry rather than requiring every endpoint to have identical labels. Current pairs include DC power to a power input, receiver signal to an RF aerial, and audio output to speaker input. All other pairs still require an exact shared interface identifier; the system does not infer compatibility from vague labels. The starter radio component definitions expose the interfaces needed to create a connected structural radio assembly. This validates topology only: it does not yet simulate reception, amplification, audio output, voltage drop or power draw.


Build capability evidence now also depends on topology: a recovered, fault-free component does not advertise an interface as available to a build unless that interface is actually connected in the assembly. This prevents a loose or dangling interface from satisfying a device requirement. The test suite includes a connected radio component topology as a structural example.


## First bench-service operation

The workbench now supports one conservative service action for recovered components. A service operation consumes one unit of the player's generic workshop **components** stock, clears one explicitly supported contamination or minor mechanical fault, and restores up to 0.12 condition. Supported examples include corroded contacts, dirt/contamination, dry bearings or grease, loose contacts and intermittent contacts.

This is intentionally not a universal repair button. Burnt traces, failed capacitors, broken structures, stripped gears, unknown faults and other unsupported failures remain unresolved and require specialist repair workflows. One operation clears only one supported fault, so a component with multiple faults must be inspected and serviced repeatedly. Service results and remaining stock persist through the existing world save.


## Physical device assembly station

The yard now has a dedicated device assembly workbench, separate from the vehicle service bench. Approach it and press **E** to open the assembly panel. This keeps device fabrication tied to a physical location rather than making it a universal menu action. The existing MENU shortcut remains available for convenience and recovery.


## Structural and continuity bench testing

The workbench can now run a repeatable set of structural and continuity checks and store the results in the assembly draft. Checks include connected assembly structure, connection endpoint/interface integrity, component inspection, and declared power, RF and audio connection paths when those interfaces are present. Any assembly change or component service invalidates previous results.

These are deliberately limited checks. A passed power connection path does not prove voltage/current suitability; a passed RF path does not prove reception; a passed audio path does not prove sound output. Functional behaviour requires the later device simulation layer.
