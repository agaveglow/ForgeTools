# Player interaction, inspection and creative engineering

## Design intent

MakeDo is an open-ended engineering sandbox. The player should work directly on objects rather than selecting upgrades from a universal crafting menu. Workshop interactions are entry points into physical, layered workspaces. Every meaningful action should change the same component instances, connections, condition and configuration used by the simulation.

The experience should feel approachable at first glance and deep when the player chooses to investigate. It should not require professional engineering knowledge to begin experimenting, but advanced tools and systems should reward curiosity.

## Interaction principles

- **Object first:** approach and select a real machine, vehicle or work surface. The interface is contextual to that object.
- **Show the work:** expose parts, fasteners, terminals, connectors, seams, ports and tool contact points as the player zooms in.
- **Layered inspection:** move between exterior, subsystem, component and connection views. Each layer should preserve spatial context and provide a clear way back.
- **Player agency:** select, rotate, move, remove, clean, repair, fabricate, connect, configure and test individual parts.
- **Consequences, not auto-correction:** incompatible or incorrectly assembled parts remain incorrect and produce believable symptoms. The game explains evidence; it should not silently fix the build.
- **One simulation:** a part manipulated in a close-up workspace is the same persistent part used by the world simulation.
- **Creative freedom with rules:** allow unusual combinations where interfaces, dimensions, power, load, heat or materials permit them. Use adapters and fabrication to expand possibilities rather than arbitrary recipe locks.

## Workshop workspace

A machine interaction should open a dedicated workspace, not only display a one-line prompt.

Suggested layout:
- **Central work area:** a close-up 3D view of the selected object or assembly.
- **Hierarchy rail:** object → system → subassembly → component → port/connection.
- **Action rail:** inspect, select, remove, fit, rotate, connect, measure, modify and test. Only show actions valid for the selected target and available tools.
- **Parts and tools tray:** inventory, compatible parts, tools and consumables.
- **Evidence panel:** condition, dimensions, ratings, readings, symptoms and recent test results.
- **Navigation:** return to previous layer, reset camera, close workspace.

Keyboard and mouse controls should remain available, with visible hints and controller support considered later.

## Layered inspection and zoom

1. **World view:** identify a machine and its broad condition.
2. **Object view:** frame the whole vehicle or machine; inspect panels and access points.
3. **System view:** focus on engine, drivetrain, suspension, power supply, cooling, control or other subsystem.
4. **Component view:** inspect individual parts, labels, fasteners, connectors and damage.
5. **Connection view:** trace a wire, hose, shaft, signal path or structural joint from endpoint to endpoint.

Zoom should be smooth and constrained by collision/occlusion. Close views should use more detailed geometry and readable labels, not merely enlarge a low-detail object. The camera should support orbit, pan, focus selection and a quick return to the previous view. Where practical, access panels and outer layers should hide or move aside to reveal internal construction.

## Repair and assembly interactions

A repair is a sequence of contextual actions, not a single confirmation button. For example:

1. Inspect the fault and identify likely causes.
2. Choose an appropriate tool.
3. Release fasteners or connectors in a sensible order.
4. Move the obstructing part or access cover.
5. Disconnect and remove the faulty component.
6. Inspect, clean, repair or replace it.
7. Check fit, orientation, ratings and compatibility.
8. Reconnect ports and secure fasteners.
9. Run a test, observe readings and verify the symptom has changed.

The first repair minigames should be short, tactile and readable: align a tool to a fastener, apply controlled torque, release a clip, unplug a connector, extract a module, seat a replacement and verify the connection. Avoid reflex-only minigames; accuracy, tool choice and component condition should matter more than speed.

## Engineering tools

Tools are simulation instruments with real inputs and outputs, not cosmetic props.

### Mechanical and vehicle tools
- Socket set, spanners, screwdrivers, pliers and torque wrench.
- Jack, axle stands and lift.
- Feeler gauges, calipers, micrometer and dial indicator.
- Compression tester, pressure gauge, leak detector and vibration analyser.
- OBD-style scanner and live sensor/diagnostic reader.

### Electrical and electronics tools
- Digital multimeter: voltage, resistance, continuity and current where safely measurable.
- Bench power supply with adjustable voltage/current limit.
- Oscilloscope for waveform, timing and signal inspection.
- Logic probe / logic analyser for digital states and buses.
- Component tester for resistors, capacitors, diodes and transistors.
- Thermal camera for heat distribution and overloaded components.
- Soldering iron, hot air, wire stripper, crimper and microscope.

### Fabrication and computing
- Drill, saw, grinder, files, vice, clamps and welding equipment.
- Breadboards, perfboards, PCB tools and cable fabrication.
- Computer diagnostic tools, firmware/programming interfaces and network test equipment.

Each instrument should have supported measurement domains, limits, uncertainty and a clear explanation of what it can and cannot reveal. Advanced devices should be introduced gradually through salvage, work orders, experimentation and fabrication.

## Ground-up construction

The long-term building model should support:
- A component library of physical and functional definitions.
- Player-created component instances with identity, condition, material and configuration.
- Typed ports and connections for mechanical, electrical, fluid, thermal, data and structural interfaces.
- Grid, snap, alignment and free-placement modes.
- Rotation, mirroring, scaling where physically sensible, and custom routing.
- Adapters, brackets, mounts, housings, cable looms and fabricated parts.
- Assemblies that can be saved, copied, dismantled and reused.
- Test rigs and simulation solvers that evaluate the resulting construction.

Do not impose one global crafting recipe system. Fabrication should depend on material, dimensions, process, tool capability and design intent. Some objects may be built from raw stock; others may be salvaged, modified or assembled from standard parts.

## Implementation sequence

### I0 — Camera inspection foundation
- Add smooth scroll-wheel zoom to the world camera.
- Keep zoom collision-aware and restore a useful default distance.
- Follow with focus-on-object and dedicated inspection camera state.

### I1 — First real workshop workspace
- Open a contextual workspace at the vehicle workbench.
- Show the selected vehicle and its actual installed modules and service parts.
- Provide subsystem selection and clear inventory/condition feedback.
- Keep existing fitting/removal rules authoritative; do not duplicate simulation logic in UI.

### I2 — First tactile repair sequence
- Choose one simple service part and implement remove → inspect → replace → secure → test.
- Represent each step as state in the simulation, not a timed animation alone.
- Add failure and recovery paths for wrong tools, missing parts and incompatible components.

### I3 — Layered component inspection
- Add component hierarchy, focused camera, detail geometry and connection highlighting.
- Expose real condition and fault evidence at each layer.
- Add the first measurement tool and a repeatable diagnostic test.

### I4 — Shared engineering component graph
- Generalise the component and typed-port model across vehicle and electronics disciplines.
- Add versioned persistence, validation and deterministic tests before broad content expansion.

### I5 — Creative construction
- Add placement, rotation, snapping, connection routing and fabrication.
- Begin with a constrained but expressive electronics/mechanical work surface, then extend into custom machines and vehicle assemblies.

## Acceptance criteria

- The player can identify what object and layer they are working on at all times.
- Every visible actionable component maps to persistent simulation data.
- Repair steps have meaningful state changes and can be interrupted and resumed safely.
- Diagnostics report measurements and evidence rather than always revealing a single answer.
- A misassembled object can be tested and produces a distinct, explainable result.
- The same tools and interaction patterns can be extended across vehicles, electronics and future engineering disciplines.
- Performance remains stable as assemblies grow; expensive solvers run on relevant changes or explicit tests rather than every render frame.
