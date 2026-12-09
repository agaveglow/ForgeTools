# MakeDo 0.2 Playtest Candidate

> **Historical milestone record.** This document describes an earlier development snapshot and its controls, save version and known limitations may be obsolete. Use [the current whole-project review](whole-project-review-and-catch-up-plan.md) and [0.4 major playtest checklist](playtest-0.4.md) for the current branch status. Do not use this historical checklist as evidence that the current build has passed a playtest.


## Purpose

This is the next coherent playtest target after the 0.1 workshop prototype. It brings together named world saves, a world-management menu, local surveying and a more populated component-salvage yard.

## Run locally

From the repository folder in PowerShell:

```powershell
git pull origin feature/save-and-restore-foundation
npm.cmd install
npm.cmd run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173/`).

## Controls

| Control | Action |
|---|---|
| W A S D | Walk / steer |
| Shift | Run |
| Mouse | Look around |
| E | Interact, open objects, collect salvage, enter/exit vehicle |
| F | Recover one component from an opened object or wreck |
| V | Survey the local area |
| R | Hook/unhook the tow rope |
| Q / G | Select circuit source / target |
| H | Connect selected circuit terminals |
| Space | Handbrake |
| Escape | Open world management while playing |

The MENU button in the top-right also opens world management.

## Suggested playtest route

1. Start the game and walk around the yard.
2. Open the radio with E and recover components individually with F.
3. Repeat with the cordless drill, desktop computer and security camera.
4. Open MENU → Open workbench. Create a build, add recovered parts, test compatible connections and run component diagnostics.
5. Try assembling the radio components into one connected structural assembly; return one component to inventory and confirm its links disappear.
6. Create a second build, switch between projects, then delete the second build and confirm its parts return to inventory.
7. Press V in different parts of the yard and check the survey summary.
8. Open MENU and save the world under a new name.
9. Move or recover another component, then load the named save and confirm the earlier state returns, including assembly projects and component ownership.
10. Rename the save, duplicate it, create a second slot, and delete a disposable slot.
11. Start a new world with a chosen seed, then confirm the named save slots remain available.
12. Start another world with the same seed and check that its generated dressing and object variants are identical.

## What should now work

- Named save slots are separate from the automatic recovery save.
- Save slots can be listed, loaded, renamed and deleted.
- Loading a named save replaces the automatic recovery snapshot before the page reloads.
- Starting a new world accepts a chosen seed or generates one at random; it clears the automatic recovery save but preserves named slots.
- Existing save versions 3–7 migrate to version 8.
- The hand scanner indexes local terrain, solid structures, stations, objects, vehicles and available salvage.
- Scan findings include object condition, damage notes, component counts, material families and confidence levels.
- Opening a componentised object exposes its component material, condition, faults and functional interfaces before recovery.
- Up to 20 survey records are stored in the world save.
- The starter yard contains a radio, cordless drill, desktop computer and security camera, each with individual component instances.
- World dressing and object variants are deterministic for a given seed and differ between seeds.

## Known limitations

- The broad Graft / Garage Street landmark layout is still authored. Seeds currently vary district dressing, object condition and component variants; they do not yet create wholly different towns.
- Interiors are not yet procedurally generated.
- World-object meshes are first-pass representations, not final detailed models.
- Recovered components can be assembled in the workbench draft, with matching interface connections and structural validation. This is not yet a deployable physical device.
- Component diagnostics classify known faults and suggest inspection checks. Physical fastener removal, tool requirements, measured component tests and repair are not yet implemented for generic objects.
- Survey results are local intelligence records, not a full map overlay or a live sensor network.
- Regional reconstruction currently produces a non-mutating plan only. It does not yet execute machine jobs or alter terrain/buildings.
- Save slots use browser local storage. Export/import and cross-device saves are not implemented.

## Playtest acceptance checks

- [ ] Existing save loads without losing vehicles, inventory, circuits or world-object state.
- [ ] New named save appears in the menu after saving.
- [ ] Loading a named save does not get overwritten by the shutdown autosave.
- [ ] Rename, duplicate and delete affect only the selected slot and its copy.
- [ ] New World does not delete named save slots.
- [ ] Recovered components remain recovered after saving and loading.
- [ ] Components moved into a workbench assembly are no longer in loose inventory.
- [ ] Assembly drafts, connections and component condition survive named save/load.
- [ ] Returning a component to inventory removes its attached connections.
- [ ] Component diagnostics report faults without changing component state.
- [ ] Survey records survive saving and loading.
- [ ] Repeated generation with the same seed is identical.
- [ ] Different seeds produce visibly different district dressing and object variants.
- [ ] Re-entering the same custom seed reproduces the same generated dressing and object variants.
- [ ] No console errors or broken interactions during the route above.


### Suggested radio assembly connection guide

Use the radio parts recovered from the portable radio. Add the receiver board, speaker, aerial, controls, battery contacts and casing to one assembly. Connect:

| Receiver board interface | Connect to |
|---|---|
| `audio.output` | Speaker `audio.input` |
| `signal.receive` | Aerial `rf.receive` |
| `power.dc` | Battery contacts `power.input` |
| `input.analog` | Tuning controls `input.analog` |
| `mounting.surface` | Casing `mounting.surface` |

The workbench offers only exact or explicitly registered compatible interface pairs. This should produce one connected structural assembly if all six parts are present and recovered. It does not make the radio operational yet.
