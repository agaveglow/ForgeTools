# Make Do (prototype 0.1: "Get it running")

You start in a junkland in a hollow on the Yorkshire moors, with a dead box-van rig, wrecks to strip and Mags in her caravan.
For now you can walk around, check your bag, inspect the van to find out what's wrong (it all goes in your job notebook),
sit in the van (it won't start: the dash tells you why) and explore the hollow, the beck, Hob Tor and the old moor road.
Scavenging, building stations and the hands-on repair come in the next steps.

## Play it on a phone

Open **https://agaveglow.github.io/ForgeTools/** and tap to start. It's rebuilt a couple of minutes after every push to main.

Or run it on your PC and open it on your phone over the same Wi-Fi:

```powershell
npm run dev -- --host
```

It prints a **Network** address (like `http://192.168.1.20:5173`). Type that into your phone's browser and tap to start.

- **Left thumb:** put your thumb anywhere on the lower-left of the screen and a stick appears: push to walk (or drive).
- **Right thumb:** **Use** (hold it, like holding E), **Look** (inspect a rig), **Tow**, **Run** (tap to switch on and off), and **Brake** while driving.
- **Tools:** tap Salvage, Grab, Weld or Bolt on the tool bar. **Bag** and **Notes** are top right.
- **Look around:** drag a finger anywhere else on the scene.
- **Inspect mode:** flick the stick left/right to move round the rig, up/down to pick a check, **Check** to do it, **Look** to finish.

To see the "3D pixel art" look test, add `?look=voxel` to the address (e.g. https://agaveglow.github.io/ForgeTools/?look=voxel).

To try the phone controls on a PC, add `?touch` to the address (e.g. http://localhost:5173/?touch).

## Run it

You need Node.js (already installed). In this folder:

```powershell
npm install
```

```powershell
npm run dev
```

Then open http://localhost:5173 in your browser and click the page to start.

- **W A S D** walk, **Shift** run, **mouse** or **← →** look, **Esc** frees the mouse.
- **I** opens your bag (your starting kit, and how much weight you're carrying). **Tab** opens the job notebook.
- **F** next to any rig (your van, a wreck, a stranded lorry) starts inspect mode. **A D** move round the rig (each wheel, engine bay, underneath, dashboard), **W S** choose a check, **E** does it, **F** again to finish. Whatever you find goes in the notebook.
- **DIY tools:** **1** Salvage, **2** Grab, **3** Weld, **4** Bolt (press the same number again to put the tool away). With **Salvage** out, stand by a wreck or junk heap and **hold E**: the part nearest you comes off (wheels need the wheel brace, the rest the socket set) and drops on the ground. Brakes sit behind a front wheel, so take that wheel off first. With **Grab** out, **E** picks up the nearest thing: small things go in your bag, heavy ones (wheels, batteries) in your hands, which slows you to a walk. **E** again puts it down.
- With **Bolt** out, stand by your van with a part in your hands or bag and **hold E** to fit it: a wheel on an empty hub (the stud pattern must match), a battery in an empty tray, an exhaust on an empty mount, brake pads then a caliper behind an empty front hub. The old part has to come off first (use Salvage on your own van).
- **Weld** needs the old buzz-box welder lying by the lean-to (Grab it into your bag first) and burns scrap bundles: from your hands, your bag, or a pile you've dropped beside you. With it out by your van, **hold E** to patch a holed exhaust (1 scrap) or weld a scrap plate onto the side (2 scrap).
- **E** next to your van gets you in (and out) when you have no tool out. With a tool out, E only ever works the tool. Driving: **W** accelerate, **S** brake then reverse, **A D** steer, **Space** handbrake.
- Towing: back the van up to the front of a stranded rig (within 4.5 m), get out, stand by the van's back or the rig's front and press **R** to hook up the rope. **R** again unhooks it. Towing caps you at 27 mph and doubles fuel use.
- `npm run check` checks the code for type errors.

## Testing shortcut

Until the repair is built, you can fix the van from the browser console (F12) to try driving:
`__makedo.sim.debugRepair('van')`

## Where things are

- `src/sim/`: the game rules (no drawing). `world/hollow.ts` is the hand-made hollow (built on the heightmap in `world/terrain.ts`), `world/rigs.ts` the starting van and wrecks, `rig.ts` works out how a rig drives from its parts, `data/modules.ts` lists frames, engines, bodies, wheels, parts and mods.
- `src/client/`: the 3D view, controls and HUD. `rigView.ts` draws a rig from its parts; `palette.ts` holds the Clear Line colours and time of day.

For testing in the browser console: `__makedo.sim.state` shows the game state, `__makedo.look(yaw, pitch)` turns the camera.
