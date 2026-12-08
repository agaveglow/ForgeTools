# MakeDo local persistence QA

Status: implementation present; real-browser and phone verification still required.

The local save system stores one world/profile snapshot in IndexedDB for the current browser origin. It is not an account save and does not sync between devices or browsers.

## Test the feature branch

The GitHub Pages link currently publishes from `main`, so it does not contain unmerged feature-branch changes. To test this implementation, check out `feature/makedo-freeform-building` and run:

```sh
cd makedo
npm install
npm run dev
```

Open the local Vite address printed in the terminal.

## Core save/restore test

1. Start a new world. The HUD should show `New game`.
2. Walk to a recognisable position away from the spawn point. Pick up or move an item if convenient.
3. Open the pause menu (Esc on desktop, the menu control on touch) and select **Save now**.
4. Confirm the HUD and pause-menu note report a successful save with a time.
5. Refresh the page. The game should restore the same world, player position, inventory, notebook and changed vehicle/world state. The HUD should report `Loaded`.
6. Change something and wait 30 seconds. Confirm the save status updates automatically.
7. Hide the tab, return to it, then repeat a save and reload test.

## Content-pack test

1. Open the local game with `?packs=example`.
2. Save the world, refresh with the same query string and confirm the pack remains loaded.
3. Check that the pack's extra salvage content is still available.

A world records its pack IDs, but this is not a content-pack installer. The same packs must be available when the save is loaded.

## Failure and device checks

- Test on desktop Chrome or Edge and on a real Android phone.
- On mobile, save, switch apps or lock the screen, return, then reload.
- Confirm the save status reports errors if IndexedDB is unavailable or a write fails; it must never show success after a failed write.
- If stored data is unrecognised, automatic saves are blocked so it is not silently overwritten. The player can deliberately choose **Save now** to replace it.
- Do not clear browser site data during the test until you are happy to lose the local world.

## Current limitations

- One local world slot; no multiple save slots or world selection.
- No account, cloud backup, cross-device sync or multiplayer server persistence.
- No user-facing export/import or recovery tool yet.
- Real phone background/close behaviour remains to be confirmed.

Record any issue with device/browser, exact steps, expected result and actual result before changing the storage format.
