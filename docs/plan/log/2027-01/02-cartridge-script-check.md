# 34a-31: a check for a small script that runs beside a cartridge's shader

Ships: none

Checks and docs only. Nothing in `src/` changes, so no look draws or starts differently.

**What it holds today** (`npm run cartridgescript`, 8 s). A cartridge with no script starts no worker, loads none of the add-on wall, is asked for with the same fields, and is compiled from the same text behind the same one group. A file with no script reads as it did.

**What it waits for** (fourteen owed lines, 34a-31, Antigravity's to build): `file`, `studio`, `where`, `starts`, `hears`, `sets`, `late`, `ends`, `stops`, `shader`, `passes`, `swap`, `wired`, `sealed`, each explained at the top of `scripts/cartridgescript.mjs`. An owed line that misses in any other way than it does with nothing built fails, and so does one that passes.

**How a stranger's script is kept from harm.** It runs where an add-on's does: QuickJS in a worker of its own, which the browser refuses the network. It can hand back numbers it declared, held to the ends it declared, to the one cartridge it came with, and anything else it says is ignored. One that loops, throws, floods, takes memory or falls silent is ended, its last numbers stay where they were, the row says what happened, and the picture plays on.

**How it was proved.** A trial build of the whole feature was made outside the branch and thrown away: 18 of 18 lines pass on it, and `npm run cartridge` (96) stays green. Fifty-six faults planted in it one at a time each turn a line red, and a right build written another way passes. Thirteen of them came out of a review of the first version, which had passed on ten: among those, the script run in the page itself when its worker would not start, the file's reader running it to see whether it could, a worker with no seal, a script ended and started again by a timer three seconds later, and every cartridge's dials handed to a stranger's script.

**Three checks changed on the way.** `scripts/lab.mjs` and `scripts/cartridge.mjs` can now build a page that reaches a `…/wasm?url` import, because once the shelf can reach `src/addons/wall.ts` every lab that bundles the shelf fails to build without it. `scripts/cartridgepasses.mjs` asks that the app reads level 2 or higher, where it asked for exactly 2, since 34a-31 and 34a-33 each raise it by one.

## Found

- **34a-31**: the design, as the check now holds it. In the file, `"script": { "code": "…", "values": [{ "name": "swell", "min": 0, "max": 1, "value": 0.2 }] }`, up to sixteen values and 200,000 characters; `code` may be a list of lines. In the script, `tick({ t, sound, bands, bpm })` about twenty times a second, `beat({ t, n })` on a kick with `n` the kicks so far, `dials` by name, and `send({ swell: 0.4 })`. In the shader and its passes, `cg_values.swell`.
- **34a-31**, a trap the first trial fell in: a page that is busy for a moment can find three kicks between two ticks. Counting one for each tick loses two, and a script that opens on the eighth kick opens late.
- **34a-31b** (idea): the values step twenty times a second. Gliding between two ticks would hide the step on a big slow shape.
- **34a-31c** (idea): the Cartridge Studio plays a cartridge's script too. 34a-31 only makes it keep one when it saves.
- **34a-31d** (S, open): a browser slows a hidden page's timers to about one a second, so a script behind a hidden desk hears less often. Kicks are still counted. Whether a show is ever run from a hidden desk decides if this matters.
- **19ag-2**, before the page's rule is enforced: `script-src` in `firebase.json` has no `'wasm-unsafe-eval'`, and `src/addons/wall.ts` compiles QuickJS in the page. Enforced as it is written, no add-on and no cartridge script would start, and no check would say so. Read, not tried.

## Notes

- **34a-31**: the design and its check are done; the build waits for 34a-30 to merge, since both change the same files.
