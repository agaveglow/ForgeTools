# MakeDo UI, mobile and world-management roadmap

This roadmap mixes implemented work and remaining targets. The current project is in a catch-up milestone; use [the whole-project review](whole-project-review-and-catch-up-plan.md) as the authoritative project-wide gap analysis. This document focuses on UI, input and world-management status.

## Current verified position

- The current client is a Vite/Three.js browser game.
- Startup now displays a branded loading state before the title screen.
- The title screen offers Continue, Load Game and New Game. Load Game opens the shared world-management panel. New World offers two seeded map presets: Garage Street, Graft and Moorland Service Depot.
- The shared world-management panel acts as the single-player pause menu, stops simulation updates while open, and includes Continue, Save current world, New world, Open workbench, named save-slot actions, the data-only mod library and physical network cable manager.
- Named save slots can be exported as portable JSON files and imported after save-version validation. Import creates a new independent slot; it does not overwrite the active recovery save.
- Keyboard/mouse and the touch action layer use the same input action map; the touch layer includes radio tuning/volume and CCTV actions as well as movement, interaction, survey, driving and construction.
- Named NPCs on both map presets expose proximity-based Talk prompts and authored short conversations through a responsive HUD panel. The same Interact action advances dialogue on keyboard and touch; NPC schedules, movement and service transactions remain future work. Coarse-pointer devices receive a virtual joystick, touch-drag camera look and buttons for movement-related actions, driving and construction. This implementation still needs physical Android/iOS testing; do not claim device compatibility until tested.
- Automatic recovery and named saves remain local to the current browser/device unless manually exported. There is no cloud sync.
- A strict JSON-only mod-pack validator and dependency/conflict/load-order resolver exist in `src/sim/mods.ts`. `src/sim/modLibrary.ts` provides browser-local validated installation, duplicate-ID protection, dependency-safe enable/disable and uninstall, plus deterministic enabled load order. The world-management menu exposes import, installed-pack listing, enable/disable and uninstall controls. New worlds spawn up to 12 mod-defined salvage objects using the enabled packs' validated archetypes and record the full enabled mod ID set; named save metadata includes those IDs. Loading a save checks that all required packs exist, validates their dependency order and offers to switch the browser's enabled set to match. Existing saves and slot metadata migrate safely to an empty or recovered mod list. Existing worlds can update their recorded dependency list, but adding new mod objects to an already-generated world is not implemented yet.
- PWA installation/offline flow is not implemented yet.

## Target experience

Build one coherent interface system shared by the title screen, loading flow, pause menu and in-game world menu. It should work with mouse/keyboard, touch and eventually gamepad, while keeping simulation rules out of the UI layer.

### 1. Main title and loading flow

- Branded MakeDo title screen.
- New Game, Continue, Load Game, Mods, Settings and Credits/Exit entries as appropriate to platform.
- Clear loading state with progress stages, status text and recovery from load errors.
- New Game flow: world name, world seed, map/world-generation options and starting scenario when those systems exist. The first map selector currently offers Graft and Moorland Service Depot.
- Confirm destructive actions and warn before replacing or deleting saves.
- Return to title without accidentally overwriting the active world.

### 2. Shared in-game and pause menu

- Reuse the same visual language, navigation components, buttons, panels and modal patterns across title and in-game screens.
- In-game menu opens with Escape on desktop and a dedicated touch/menu button on mobile.
- Pause simulation while the pause menu is open in single-player. Make the pause policy explicit if multiplayer is introduced.
- Resume, Save, Load, New World, Mods, Settings, Controls and Return to Title.
- Save/load screens show world name, seed, play time, last saved time and version/migration status where available.
- Ask for confirmation before loading another world or returning to title with unsaved progress.
- Keep the existing workbench accessible without making it part of the global pause/menu navigation.

### 3. World and save management

- New world creation with deterministic seed and configurable generation options.
- Multiple named save slots, duplicate, rename, delete and load.
- Clear distinction between automatic recovery and named saves.
- Import/export world saves so players can move worlds between PC and phone.
- Validate save version and mod dependencies before loading; provide useful migration and missing-content messages.
- Cloud or account-based sync is a later feature, not assumed by browser local storage.

### 4. Mod browser and loader

- Mod library screen with installed, available, enabled and disabled states.
- Load, enable, disable and unload mods; show dependencies, conflicts, version compatibility and load order.
- Mod metadata: unique ID, name, author, version, description, supported game version and dependencies.
- Per-world mod list, so loading a world restores the mod set it was created with.
- Warn when a save needs a missing or incompatible mod; never silently discard unknown mod data.
- Start with a safe, documented data/content mod format. Do not execute arbitrary downloaded JavaScript as a mod.
- Add curated local mod installation/import first; online discovery and distribution can follow once security and compatibility rules are defined.

### 5. Mobile controls and installability

- First verify the current build on an actual Android/iOS browser; do not assume mobile controls exist based on responsive layout alone.
- Touch movement joystick with dead-zone and adjustable size/position.
- Touch-drag camera look, with a separate look region so movement and camera input do not fight.
- Context-sensitive Interact, Inspect, Survey, Build and Menu buttons.
- Driving mode controls: throttle, brake/reverse, steering and handbrake, with a layout that does not obscure the vehicle or HUD.
- Construction controls adapted for touch: select piece, rotate, place, inspect, repair and dismantle.
- Prevent browser gestures/scrolling from stealing active game input while retaining accessible menu scrolling.
- Settings for left/right-handed layout, control opacity/size, sensitivity and button placement.
- PWA manifest, icons, install prompt guidance, offline asset caching and an update flow. Clearly explain that local saves are browser/device-specific unless export/sync is added.

### 6. Accessibility and input parity

- Shared action mapping so keyboard, touch and gamepad call the same game actions.
- Remappable controls and configurable touch layouts.
- Scalable UI, readable contrast, focus states, subtitles/text options and non-colour-only status indicators.
- Ensure menu navigation works without a mouse.

## Suggested implementation order

1. Audit the actual phone experience and input path; implement missing touch controls rather than duplicating controls that may already exist elsewhere.
2. Extract shared UI primitives and a central screen/state controller.
3. Add title screen, loading state and New Game / Continue / Load Game flows.
4. Make the in-game menu a true pause menu with safe save/load/new-world transitions.
5. Complete save import/export verification and add clearer save compatibility/overwrite messaging.
6. Add safe in-world placement/regeneration of mod objects for existing worlds, then expand the content schema beyond salvageable object archetypes. Preserve self-contained saved instances and block unsafe/missing dependencies. Never execute arbitrary downloaded JavaScript.
7. Add PWA install/offline support after touch interaction and save behaviour are stable.

## Acceptance criteria for the mobile playtest

- A player can start a new world, continue or load a named save using touch only.
- Player can walk, look, interact, inspect, drive and use basic construction without a keyboard or mouse.
- Menu opens reliably, pauses the single-player simulation, and resumes without losing input focus.
- Save/load/new-world actions clearly identify the target world and require confirmation when progress could be lost.
- Game can be installed from the browser as a PWA once that phase is complete, and its save limitations are explained.


## Catch-up review outcome

The title/loading and shared pause/world-management foundations exist, but the UI is not considered finished. The next pass must validate every transition and destructive action, unify modal/screen ownership, add settings and accessibility, and test the current controls on real mobile hardware. PWA installability remains unimplemented. Do not add another parallel menu or duplicate touch layer; extend the existing shared action map and screen state.
