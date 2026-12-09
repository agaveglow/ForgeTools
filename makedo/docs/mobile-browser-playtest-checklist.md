# MakeDo mobile browser playtest checklist

This checklist covers the first touch-control pass. It is not a claim that the mobile build has been tested on physical hardware.

## Run on Android

1. On the PC, pull the development branch:
   `git pull origin feature/save-and-restore-foundation`
2. In the MakeDo folder, run:
   `npm.cmd install`
   `npm.cmd run dev -- --host 0.0.0.0`
3. Keep the PC and phone on the same Wi-Fi network.
4. Open the Vite Network URL shown in the PC terminal in Android Chrome.
5. Tap **Continue** to enter the current world.

## Current touch controls

| Control | Action |
| --- | --- |
| Left virtual stick | Walk; while driving, throttle/reverse and steering |
| Drag empty world area | Look around |
| USE | Interact with nearby objects, stations or vehicles |
| INSPECT | Inspect/recover components |
| SCAN | Survey the area |
| BRAKE | Vehicle handbrake |
| RUN | Hold to run on foot |
| TOW | Hook/unhook the tow rope |
| BUILD | Enter/exit construction mode |
| PLACE | Place selected construction piece |
| REMOVE | Dismantle nearest construction piece |
| PIECE | Cycle construction piece selection |
| ROTATE | Rotate selected construction piece |
| PART | Cycle inspected construction subcomponents |
| REPAIR | Repair the nearest piece |
| FIX PART | Repair selected subcomponent |
| REPLACE | Replace selected subcomponent |
| Import save file | Validate and add an exported world as a new slot |
| Export | Download a selected slot as portable JSON |

The MENU button opens world management and pauses the single-player simulation. Continue resumes play. Load game lists named browser save slots; New game asks for a seed and preserves named slots.

## Test and record

- [ ] Title screen appears after startup loading.
- [ ] Continue enters the current world.
- [ ] Load game opens save management and loads a selected named slot.
- [ ] Export downloads a portable JSON file for the selected slot.
- [ ] Import validates a JSON save and creates a new independent slot without overwriting the current world.
- [ ] New game creates a new seeded world without deleting named slots.
- [ ] Menu opens and freezes the game simulation.
- [ ] Continue from the menu resumes simulation.
- [ ] Virtual stick walks forward/back and turns left/right.
- [ ] Dragging the world rotates the camera without moving the player.
- [ ] USE and INSPECT trigger the same actions as keyboard controls.
- [ ] Driving controls steer, accelerate, reverse and handbrake.
- [ ] Build mode can select, rotate, place, inspect, repair and dismantle pieces.
- [ ] Buttons remain usable in portrait and landscape.
- [ ] Walking, driving and construction actions appear only in their relevant modes.
- [ ] No browser page scroll, text selection or accidental zoom interrupts play.
- [ ] Controls do not stick after lifting a finger or changing focus.

## Known limitations

- This is an early touch-control pass and still requires physical-device verification.
- The touch layout is fixed; controls appear contextually for walking, driving and construction. Player-customisable button placement and handedness are not implemented.
- The current map is the authored Graft prototype, not a full procedural region.
- The game is not yet an installable PWA.
- Save data is stored in the current browser on the current device. It does not automatically sync to another device.
- Mod loading/management is planned but not implemented.
