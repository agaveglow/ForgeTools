# MakeDo 0.3 Playtest Candidate

> **Historical milestone record.** This document describes an earlier development snapshot and its controls, save version and known limitations may be obsolete. Use [the current whole-project review](whole-project-review-and-catch-up-plan.md) and [0.4 major playtest checklist](playtest-0.4.md) for the current branch status. Do not use this historical checklist as evidence that the current build has passed a playtest.


## Purpose

This milestone extends the 0.2 world-management and salvage prototype with a persistent, multi-project recovered-component workbench. Players can move recovered components into device assemblies, connect compatible interfaces, inspect diagnostic findings, and save multiple build drafts as part of a world.

## Run locally

From the repository folder in Windows PowerShell:

```powershell
git pull origin feature/save-and-restore-foundation
npm.cmd install
npm.cmd run dev
```

Open the Vite URL shown in the terminal, normally `http://localhost:5173/`.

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
| Escape | Open world management |

Walk to the separate **device assembly workbench** near the tool wall and press **E**. The workbench panel opens automatically. You can also open it from MENU → Open workbench.

## Suggested playtest route

1. Start a new world and explore the yard.
2. Open the portable radio with E. Recover its components one at a time with F.
3. Repeat with the cordless drill, desktop computer and security camera.
4. Run a local survey with V and check that the scan reports componentised objects and their materials.
5. Walk to the separate device assembly workbench near the tool wall and press E.
6. Add the radio receiver board, speaker, aerial, controls, battery contacts and casing to one assembly.
7. Connect the radio parts using the guide below.
8. Run component diagnostics, then run structural bench tests and validate the assembly. A clean structural/continuity result is not an operational test.
9. Return one component to inventory. Confirm its connections are removed and it can be added to another project.
10. Create a second build, switch between projects, then delete the second build. Confirm its parts return to inventory.
11. Save the world in a named slot, reload it, and confirm assemblies, component identities, connections and loose inventory are preserved.
12. Rename, duplicate and delete save slots. Start a new world and confirm named saves remain available.
13. Re-enter the same custom seed and check that the generated district dressing and object variants repeat.

## Radio assembly connection guide

| Receiver board interface | Connect to |
|---|---|
| `audio.output` | Speaker `audio.input` |
| `signal.receive` | Aerial `rf.receive` |
| `power.dc` | Battery contacts `power.input` |
| `input.analog` | Tuning controls `input.analog` |
| `mounting.surface` | Casing `mounting.surface` |

The workbench offers exact interface matches and a small explicit compatibility registry. The radio should become one connected structural assembly when all six components are installed and all five links are made.

## What should work

- Multiple named assembly projects per world.
- Recovered components move from loose inventory into an assembly; the same identity cannot be installed twice.
- Returning a component removes its attached links and returns that component identity to loose inventory.
- Connections require both components to be installed and the interface pair to be compatible.
- Disconnected components and invalid links are reported by structural validation.
- Build capability evidence is only available when the relevant interface is connected and its component is fault-free.
- Component diagnostics classify known fault descriptions, report condition bands and suggest inspection checks.
- Supported bench service consumes one unit of workshop components stock, clears one supported contamination/minor mechanical fault and restores up to 0.12 condition.
- Unsupported electrical, structural, severe mechanical and unknown faults are not cleared by the bench-service action.
- Assembly projects and component ownership are stored in save format v8 and survive automatic and named save/load.
- Existing save formats v3–v7 migrate with an empty assembly list.
- The previous 0.2 features remain available: named world slots, seed-based dressing, componentised objects, survey records, vehicle salvage, electronics circuit and generator.

## Known limitations

- The radio assembly is structural only. Radio reception, amplification, audio output, voltage drop and power draw are not simulated.
- Diagnostics classify authored fault descriptions; they are not live electrical or mechanical measurements.
- Generic component repair, physical fastener removal and tool requirements are not implemented.
- Assemblies are saved design drafts, not yet deployable physical devices in the world.
- The broad Graft / Garage Street landmark layout remains authored. Seeds vary district dressing, object condition and component variants, not entire towns.
- Interiors are not yet procedurally generated.
- Regional reconstruction still produces a non-mutating plan; it does not execute machine jobs or alter terrain/buildings.
- Saves use browser local storage on the current device and browser. Export/import and cross-device sync are not implemented.

## Regression checks

Run from PowerShell:

```powershell
npm.cmd run check
npm.cmd run test:electronics
npm.cmd run test:item-creator
npm.cmd run test:device-assembly
npm.cmd run test:assembly-bench
npm.cmd run test:component-diagnostics
npm.cmd run test:component-repair
npm.cmd run test:world-objects
npm.cmd run test:save-slots
npm.cmd run test:regional-reconstruction
npm.cmd run test:survey
npm.cmd run build
```

## Playtest acceptance checklist

- [ ] No console errors during the suggested route.
- [ ] Recovered components leave loose inventory when installed in a build.
- [ ] Returning a component removes its connections and restores it to inventory.
- [ ] The radio component topology validates as one connected assembly.
- [ ] An incompatible interface pair is rejected.
- [ ] A faulty component is identified by diagnostics and is not treated as functional.
- [ ] Structural bench tests report connection integrity and available power/RF/audio paths without claiming operational performance.
- [ ] Service a corroded contact using one components stock unit; confirm the fault clears and condition increases.
- [ ] Confirm a burnt trace or unknown fault cannot be cleared by routine bench service.
- [ ] Multiple projects survive save/load with their identities and connections intact.
- [ ] Deleting a project returns its installed components to inventory.
- [ ] Named save operations do not lose assembly state.
- [ ] Legacy saves still load and migrate.
- [ ] Existing electronics, vehicle, salvage and survey systems continue to work.
