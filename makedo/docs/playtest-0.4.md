# MakeDo 0.4 — Major Playtest Checklist

## Build and launch

1. Check out `feature/makedo-settlement-catchup`.
2. Install dependencies with `npm ci`.
3. Run `npm run check` and `npm run build`.
4. Run the full test set listed in `package.json` (the GitHub Actions workflow runs the same suite).
5. Start the local game with `npm run dev`.

## Title screen, world menu and saves

- [ ] Confirm the boot/loading screen appears before the game.
- [ ] Confirm Continue, Load game and New game are available on the title screen.
- [ ] Start New game; confirm the shared world menu opens and the title-screen Mods & content entry is available.
- [ ] Approach the generator, electronics bench and vehicle/device workbenches; confirm the contextual station panel appears only at the relevant station.
- [ ] Use the on-screen station actions and confirm they trigger the same authoritative simulation actions as the keyboard controls.
- [ ] Generate Garage Street and Moorland Service Depot using both a fixed seed and a random seed.
- [ ] Confirm the same map preset and seed reproduce the same district.
- [ ] Confirm named save slots survive new-world generation while the automatic recovery save is replaced.
- [ ] Load a named save, continue a current world, save manually, export and import a save.
- [ ] Press Escape during play; confirm the same world menu pauses the simulation and can be resumed.

## First customer recovery contract

This is a new catch-up feature. Job status is stored in save format v11; v10 and earlier saves are migrated.

- [ ] Talk to Nell in Graft and accept Tomasz's recovery contract.
- [ ] Confirm the active job tracker explains the correct target, destination and reward.
- [ ] Hook the player's van to Tomasz's cab and tow it through the yard gate.
- [ ] Confirm the job completes only when the correct cab is inside the player's plot and still attached to the van.
- [ ] Confirm the reward is delivered once (4 scrap and 2 components) and cannot be claimed repeatedly.
- [ ] Save with the job active, reload and complete it; also save after completion and confirm it remains completed.

## NPC conversations

- [ ] Visit Ada, Ray, Nell and Wilf in Graft; confirm each has a contextual Talk prompt and authored dialogue.
- [ ] Continue and finish a conversation using the interaction key and the dialogue panel buttons.
- [ ] Walk away during a conversation and confirm it closes safely.
- [ ] Start a Moorland world and talk to Mara and Eli; confirm both map presets have people and local information.
- [ ] Save and reload; confirm NPC dialogue content remains available.

## Mods

- [ ] Import a valid data-only JSON mod pack through the local mod library.
- [ ] Enable it and create a new world with the selected pack.
- [ ] Confirm the world records the mod ID and mod-authored objects appear.
- [ ] Disable the pack and confirm it is not silently injected into a new world.
- [ ] Try an invalid or executable-content pack and confirm it is rejected.

## Radio and power

- [ ] Recover radio components and assemble the required power, RF, audio and control paths.
- [ ] Confirm missing or faulty parts prevent full receiver operation.
- [ ] Deploy with a recovered battery, tune through local seeded stations and adjust volume.
- [ ] Confirm signal quality changes with distance and obstruction.
- [ ] Switch the radio off and recharge it beside the running generator.
- [ ] Pick it up and confirm component identity and remaining battery charge are retained.

## Security camera and recorder

- [ ] Assemble and deploy the security camera with its mount, optics, image, network and PoE paths.
- [ ] Confirm the coverage sector, detection, wall occlusion, pan, tilt, zoom and event history.
- [ ] Switch it off, recharge it and recover it without duplicating components.
- [ ] Assemble and deploy the network video recorder with a recovered battery.
- [ ] Open the remote CCTV console and cycle through reachable cameras.
- [ ] Confirm camera events are mirrored to recorder storage and survive save/load.
- [ ] Switch off a relay or recorder and confirm dependent feeds disconnect.

## Physical network

- [ ] Collect Ethernet patch leads from the cable salvage coils in each map.
- [ ] Approach the starter-yard eight-port switch; check its visible port bank and bridge antenna.
- [ ] Power the switch down, open its housing and recover a component; confirm it stops forwarding while open.
- [ ] Use MENU → Physical network to connect recorder, switch and camera through free ports.
- [ ] Confirm occupied ports are labelled CONNECTED and cannot be selected again.
- [ ] Confirm cable runs render between devices and remote CCTV follows the wired route beyond wireless range.
- [ ] Unplug a lead and confirm the downstream route disappears; reconnect it and confirm service returns.
- [ ] Save and reload; confirm cable endpoints, ports, cable lengths and remaining lead inventory persist.

## Regional technology and construction

- [ ] Assemble the regional controller from recovered components and confirm its structural readiness report.
- [ ] Run the regional operation planner in survey/restore/reconstruct/repurpose/clear/terraform modes where the machine capability allows it.
- [ ] Select a local radius and inspect the preview, costs, diagnostics and preservation rules.
- [ ] Confirm planning is non-mutating: the current prototype produces a reviewable change plan; it does **not** yet execute an in-world radius regeneration job. Record execution as a known missing feature, not a failed playtest step.
- [ ] Test construction placement, stability, connections and dismantling.
- [ ] Test survey scans and confirm scan history survives save/load.

## Mobile controls

- [ ] Use a mobile-sized viewport and verify the movement stick and contextual action buttons.
- [ ] Confirm radio tuning and volume controls are present and respond.
- [ ] Confirm CCTV open/history/next-camera controls work.
- [ ] Confirm the shared menu remains usable on a narrow screen and touch controls do not duplicate keyboard actions.
- [ ] Confirm station panels fit within the viewport, their buttons are tappable, and they do not cover the movement stick or essential contextual controls.

## Known limits to record, not treat as regressions

- Radio reception/output is simulated as state and level; audible station playback is not implemented.
- CCTV history stores timestamped detection metadata, not replayable video files.
- The network switch has an experimental wireless bridge as well as physical Ethernet ports; routers, automatic cable wear and detailed port diagnostics are not implemented.
- Device repositioning is currently performed by recovering and redeploying/reassembling the device, not by a direct move command.
- Mod packs are data-only; they do not execute arbitrary code.

## Playtest report

Record the map preset and seed, device assemblies used, any missing/faulty component, save/load steps, and exact reproduction steps for bugs. Include whether the issue occurred on desktop, touch/mobile, or both.
