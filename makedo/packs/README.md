# Content packs

Everything you can find, carry, fit or build in Make Do comes from a content pack, not
from the game's code. The base game is the pack in `base/`. The format is described at
the top of `src/sim/content.ts`.

## Make a mod pack

1. Make a folder in `public/packs/` named after your pack, e.g. `public/packs/my-mod/`.
2. Add a `pack.json`: `{ "id": "my-mod", "name": "...", "version": "0.1.0" }`.
3. Add only the files you want to change: `items.json`, `modules.json`, `parts.json`,
   `mods.json`, `stations.json`, `jobs.json`, `sizes.json`. Copy an entry from `base/`
   and change it (same id = replace it), or give it a new id to add a new thing.
4. Try it: open the game with `?packs=my-mod` on the end of the address.
5. To switch it on for everyone, add its name to `public/packs/index.json`, e.g. `["my-mod"]`.

`public/packs/example/` is a working example: open the game with `?packs=example` and
the scrap heaps are twice as deep, and the pile of car seats gives copper wire.
