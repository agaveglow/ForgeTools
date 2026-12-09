# MakeDo: Piece-by-Piece Assembly and Deep Wiring

## Design direction

MakeDo is an open-ended engineering sandbox. Construction should feel like assembling a physical kit from individual pieces: closer to a mechanical LEGO system than a recipe-based crafting game.

The player should manipulate the actual parts that make up a machine. A finished machine is the result of correct physical assembly, connections and configuration, not a menu output.

### Non-negotiable principles

- **Parts are objects:** every meaningful component has identity, dimensions, condition, compatibility and attachment points.
- **Assembly is spatial:** parts are placed, aligned, rotated, fastened and removed individually.
- **Connections are explicit:** mechanical joints, electrical terminals, fluid fittings and data ports are distinct typed connections.
- **No automatic correction:** incorrect assemblies remain incorrect and produce believable symptoms.
- **Inspection reveals detail:** zooming and layered inspection expose progressively finer information.
- **Tools have purposes:** tools measure, loosen, cut, crimp, solder, probe, test or fasten; they are not generic interaction keys.
- **Creative freedom:** players can make unusual assemblies. The simulation evaluates what they built rather than forcing a fixed recipe.
- **Shared foundation, separate disciplines:** vehicles, electronics, computing and fabrication share component/connection infrastructure, but each has its own physical rules and focused solver.

## 1. The assembly model

### Component instance

A component instance should eventually carry:

- Unique persistent ID and component definition ID
- Position and orientation relative to its parent assembly
- Physical dimensions, mass and mounting geometry
- Condition, wear, damage and temperature where relevant
- Compatibility metadata
- Available attachment points / ports
- Installed fasteners and connection state
- Configuration values (for example gear ratio, resistance or switch state)

Definitions describe what a component is. Instances describe this particular physical component in the world.

### Attachment points

Components expose named attachment points with a type and local transform. Examples:

- Vehicle: engine mounts, gearbox bellhousing, hub, suspension pickup, body mounts
- Electronics: screw holes, PCB pads, component leads, terminal blocks
- Computing: motherboard standoffs, CPU socket, DIMM slots, PCIe slots, SATA and power connectors
- Fabrication: workholding faces, hinges, rails, shafts and brackets

A component can only be attached when the relevant points are compatible and aligned within tolerances. The player should be able to attempt a poor fit; the game should explain the mismatch rather than silently snapping it into a valid state.

### Physical assembly interaction

The intended interaction loop:

1. Select a component or tool.
2. Pick up or remove the component.
3. Move it in 3D and rotate it in controlled increments or freely.
4. Inspect alignment, dimensions and compatibility.
5. Snap to a valid attachment point when close enough, while retaining manual placement.
6. Fasten or secure it using the appropriate tool.
7. Inspect the joint and test the resulting assembly.

Snapping is an aid, not an automatic assembly action. It must never hide what is being connected.

## 2. Connection system

Use one shared connection framework with strongly typed connection families. Do not treat every connection as a generic link.

### Mechanical connections

Examples: bolts, clips, bearings, shafts, belts, gears, hinges, welds and press fits.

Track fit, fastener presence, tightness, alignment, play and damage. A missing bolt or misaligned shaft should affect the machine.

### Electrical connections

Examples: wire-to-terminal, crimp, solder joint, connector pin, fuse contact and PCB pad.

Each terminal has a defined electrical role and rating. Connections retain endpoint identity and can have resistance, condition, polarity and insulation state.

### Fluid and thermal connections

Examples: hose, pipe, coolant channel, fuel line, seal and heat sink contact.

Track compatible media, flow capacity, leaks, restrictions and thermal contact.

### Data and signal connections

Examples: USB, Ethernet, serial, GPIO, logic pins and sensor signals.

Track pin identity, direction, protocol or signal type, and whether the endpoints can communicate.

## 3. Deep wiring system

Wiring deserves its own hands-on workflow rather than a single connect button.

### Wire creation and routing

- Choose a wire from a spool or cable stock.
- Select its gauge, conductor material, insulation and colour where relevant.
- Choose a start terminal and end terminal explicitly.
- Route the cable through space using visible intermediate control points.
- Add clips, ties, conduit or strain relief.
- Cut to length; excess and insufficient length both matter.
- Strip insulation to a suitable length.
- Crimp or solder the terminal using the correct tool.
- Connect and secure each end.
- Inspect the completed run.

The first implementation can use simplified routing points, but the data model must preserve endpoint identity and cable length so more detailed routing can be added without replacing the system.

### Electrical properties

A wire definition / instance should support:

- Gauge or cross-sectional area
- Conductor material
- Insulation rating and condition
- Length
- Resistance
- Current capacity
- Temperature limit
- Endpoint terminal IDs
- Route points and support clips
- Damage, exposed conductor and short-to-ground state

A connection should not become valid merely because two objects are close together. Both ends must be attached to compatible terminals.

### Terminal-level interaction

The player must be able to select terminal 1 or terminal 2 on a component. The UI should show:

- Terminal label and function
- Polarity or signal direction
- Existing connection
- Rating / expected range
- Whether the terminal is free, occupied, damaged or incompatible

A wiring overlay should show the full circuit, individual wire runs, endpoint labels and fault locations. The player should be able to trace a circuit from source to load.

### Testing and diagnosis

Tools should have distinct jobs:

- Multimeter: voltage, resistance and continuity
- Clamp meter: current without breaking the circuit
- Test lamp: basic live supply check
- Oscilloscope: signal shape and timing, introduced later
- Insulation tester: insulation faults, introduced later

Faults should emerge from the actual assembly: open circuit, high resistance, reversed polarity, overload, short circuit, poor earth, damaged insulation and incorrect component ratings.

## 4. Layered inspection

Inspection should progressively reveal more detail:

1. **World view:** machine silhouette, state and obvious damage.
2. **Assembly view:** major systems and their physical arrangement.
3. **Subsystem view:** individual components, mounts, connectors and fasteners.
4. **Component view:** labels, condition, dimensions and specifications.
5. **Connection view:** individual terminals, pins, joints, wire routes and readings.

The camera zoom is already available. Inspection layers should build on it with focused highlighting, selection and contextual information, rather than replacing the 3D world with a flat crafting screen.

## 5. Workshop interaction layout

The workshop interface should support the physical scene, not dominate it.

- **World centre:** the actual machine or work surface remains visible.
- **Parts tray:** available components, fasteners, cable and tools.
- **Assembly tree:** a navigable hierarchy of systems and installed parts.
- **Action/tool rail:** pick up, rotate, align, fasten, cut, strip, connect, inspect and test.
- **Evidence panel:** specifications, measurements, compatibility and faults.
- **Connection overlay:** optional view of wires, terminals and signal paths.

Controls should be contextual. Do not expose actions that cannot apply to the selected object.

## 6. First implementation sequence

### Phase A — Vehicle workshop foundation

- Open a focused workshop when approaching the workbench and selecting a vehicle.
- Show the vehicle's real existing modules and service parts in an assembly tree.
- Select a specific part rather than automatically removing the next available part.
- Remove and install one selected part at a time.
- Display condition, fit and compatibility before installation.
- Preserve existing inventory and vehicle simulation rules.
- Rebuild the 3D vehicle after a successful change.

### Phase B — Physical placement and fastening

- Introduce component transforms and attachment-point definitions.
- Add pick-up, rotate, align and place interactions.
- Add fasteners and joint state.
- Persist component placement and connection identity.
- Add focused regression tests and save migrations.

### Phase C — Terminal-level wiring

- Replace component-pair auto-selection with explicit terminal selection.
- Display terminal labels and occupied/free states.
- Add wire instances with endpoint IDs, length and route points.
- Add wire stock, cutting, stripping and termination actions.
- Add continuity and voltage diagnosis against the actual wire graph.

### Phase D — Electronics construction

- Assemble a board from individual components.
- Place parts and connect individual pins.
- Support component ratings, polarity and damaged joints.
- Simulate electrical behaviour from the built graph, not a fixed demonstration sequence.

### Phase E — General fabrication and computing

- Reuse the assembly foundation for custom mechanisms, tools, machines and PC builds.
- Add new connection families and focused solvers as needed.
- Avoid a universal recipe system or a single generic crafting station.

## 7. Architecture and persistence requirements

- Simulation owns all rules; the client only renders and sends player actions.
- Component definitions are separate from persistent component instances.
- Connections reference stable component and port IDs, never array positions.
- Save data is versioned and migrated; existing saves must continue to load.
- Invalid or dangling connections are validated during load.
- Rendering signatures should update only the affected assembly where practical.
- Every new interaction needs deterministic simulation tests.
- Keep the existing working vehicle and circuit prototypes functional while migrating toward this model.

## 8. Acceptance criteria

A feature is not complete merely because a panel appears. It is complete when the player can perform the physical action, see the result in the world, inspect the changed state, test its behaviour, save, reload and find the same assembly.

The guiding test is simple: if the player can see a meaningful part, MakeDo should work toward letting them select it, understand it, remove it, modify it, connect it or build with it.
