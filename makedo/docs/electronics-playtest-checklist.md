# Electronics bench playtest checklist

Use this once the development build is ready to run. It covers the first circuit and generator loop without using developer console shortcuts.

## Collect materials

- Collect the two fuel cans beside the yard generator.
- Collect the two electronics-component salvage piles in the wreck field (six components total: five for the board and one spare fuse).
- Return to the electronics bench in the yard.

## Assemble the board

Press **E** five times to fit the components in order:

1. 12 V battery
2. Toggle switch
3. 50 mA fuse
4. 470 Ω resistor
5. Indicator LED

The selected component is shown by the cyan ring; the target is shown by the rust-coloured ring.

## Wire the series loop

Use **Q** to cycle the source component, **G** to cycle the target and **H** to connect the selected pair. The first free terminal on each part is used.

Connect these pairs in order:

1. Battery → switch
2. Switch → fuse
3. Fuse → resistor
4. Resistor → LED
5. LED → battery

Press **F**. A correct loop should report approximately 10 V and 21.3 mA through the LED, and the LED should glow.

## Test faults and repair

- Select the switch with **Q** and press **E** to open it; **F** should report an open circuit. Press **E** again to close it.
- Select the resistor with **Q** and press **E** twice to cycle from 470 Ω through 1 kΩ to 47 Ω. Press **F**; the 50 mA fuse should blow.
- Select the fuse with **Q** and press **E** to replace it using the spare salvaged component.
- Select the resistor again and press **E** once to return to 470 Ω. Press **F** to confirm the circuit powers the LED again.
- To undo a wrong wire, select the same component pair and press **H** again.

## Test the generator

- Run the circuit until its battery charge drops below full.
- Collect a fuel can if one is not already in inventory.
- Stand beside the generator and press **E**. Its indicator lamp should turn cyan while running.
- The generator should charge the board battery and stop when the battery is full or its fuel is exhausted.
- Close and reopen the game to confirm the board, wiring, battery charge, fuel inventory and generator state persist.
