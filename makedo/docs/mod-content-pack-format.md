# MakeDo content mod format v1

MakeDo mods begin as **data-only JSON packs**. A mod file is never executable code: the loader must not evaluate JavaScript, import modules, run scripts, or trust HTML supplied by a pack.

## Current supported content

Format v1 supports additional world-object archetypes. It does not yet add maps, quests, NPC behaviour, scripts, models, sounds or UI. Those need separate reviewed data contracts.

## Example

```json
{
  "manifest": {
    "format": 1,
    "id": "radio-pack",
    "name": "Field Radio",
    "author": "Example Author",
    "version": "1.0.0",
    "gameVersion": "0.3.x",
    "description": "Adds a recoverable field radio.",
    "dependencies": [],
    "conflicts": []
  },
  "content": {
    "worldObjects": [
      {
        "id": "radio-pack:field-radio",
        "name": "Field radio",
        "family": "gadget",
        "description": "A portable receiver assembled from recovered components.",
        "dimensions": { "width": 0.24, "height": 0.16, "depth": 0.09 },
        "materials": ["plastic", "circuit-board"],
        "components": [
          {
            "slot": "receiver",
            "required": true,
            "options": [
              {
                "def": "radio-pack:receiver-board",
                "name": "Receiver board",
                "material": "circuit-board",
                "interfaces": ["power.dc", "signal.receive"],
                "condition": [0.2, 1],
                "possibleFaults": ["corroded contacts"]
              }
            ]
          }
        ],
        "possibleDamage": ["cracked casing"]
      }
    ]
  }
}
```

## Validation rules

- Manifest format must be `1`; IDs use lowercase letters, numbers, dots and hyphens.
- Pack versions use `major.minor.patch`; supported game version is currently `0.3.x`.
- Every added archetype ID and component definition ID must be namespaced with the mod ID followed by a colon.
- Archetype dimensions are finite and between 0.01 m and 5 m.
- Component slots and definition IDs must be unique within the pack.
- Materials, object families, condition intervals, interface strings and fault lists are checked against bounded allow-lists.
- Unknown manifest/content fields are rejected. This prevents packs from smuggling executable/script fields into the supported schema.
- Dependencies must be enabled, installed and meet their declared minimum version. Conflicts and dependency cycles prevent activation.
- Dependency-first load order is deterministic.

## Security and compatibility

A JSON pack can still contain misleading names or descriptions, so imported content should be treated as untrusted text and rendered with text nodes rather than HTML. Keep import size limits in the UI. Do not fetch remote code or assets automatically.

The validator and dependency resolver are implemented in `src/sim/mods.ts` and covered by `npm run test:mods`. The in-game mod library, import/export UI, per-world enabled-mod list, and application of mod content to world generation are still future work. A save that depends on a missing mod must be warned about rather than silently loaded with missing content.


## In-game library status

The world-management menu includes a local mod library. Use **Import mod pack** to install a `.json` pack, then enable or uninstall it from the list. Packs are stored in the current browser's local storage, not synced between devices. Enabling currently records and validates the dependency-first load set; it does not yet inject content into the active world or persist a per-world mod list. Export/backup of the mod library is a later task.


## Current world-generation behaviour

When a **new world** is created, enabled packs are resolved in dependency-first order and their world-object archetypes are added to the seeded Graft generator. The first integration spawns at most 12 mod-defined salvage objects per new world to keep scene size bounded. Their component variants and condition values are deterministic for the world seed. The generated instances are stored directly in the world save, so loading an existing world does not need to regenerate them.

The world's `modIds` list records the full enabled pack set, including packs that currently contribute no object archetypes. Named save metadata exposes these dependencies. Loading a save checks that the required packs are installed and compatible, then offers to restore the save's enabled set. Adding mod objects to an already-generated world, removing spawned mod objects, and extending the schema to other content types remain future work.
