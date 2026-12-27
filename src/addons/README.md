# src/addons: other people's scripts, walled off

An add-on is a script somebody else wrote. It hears the show and asks for dial moves and hand
gestures; it never draws, and it cannot crash, slow or reach outside a show (PLAN 61c-1). What a
script may do is written for its maker in [docs/addons.md](../../docs/addons.md); this is how the
wall is built.

**Nothing turns one on yet.** There is no file format and no panel (61c-2), and the set of scripts
that attack it (61c-5) comes before any add-on ships.

## Four walls, each for when the one before it fails

1. **QuickJS** (`sandbox.ts`): a small JavaScript engine compiled to WebAssembly. The script's world
   has the language in it and `send`, and nothing else to call. The engine's makers say their
   wrapper has not been audited, which is why there are three more.
2. **The worker** (`addonWorker.ts`): each add-on has its own, stripped of everything it does not need, and
   held by the browser to a rule the show server sends with that one file (`ADDON_CSP`,
   `server/addons.js`): load nothing, call nothing. Without the rule it does not start.
3. **The page** (`wall.ts`): believes nothing the worker says. It counts and measures the messages
   again, and ends a worker that stops answering, from outside, where no loop can hold it off.
4. **The guard** (`server/deviceGuard.js`): what gets out is one more gadget's message, with a gadget's
   dials, paces and refusals. There is no second way in.

## Files

- `limits.ts`: every number of it, with why it is that number.
- `words.ts`: `AddonEnd` (why one ended), `endWords(reason, detail)` (the same, for the performer to read), `ADDONS_MAX`, `seedOf(id)`. Apart from the rest because the app's first file needs only this, and a show with no add-on loads nothing else here.
- `sandbox.ts`: `createSandbox({ engine, seed, dials, now, clock })` gives a `Sandbox`: `start(text)`, `tick(json)`, `beat(json)`, `answer(json)`, each a `SandboxTurn` (`out`, what it sent; `end`, a `SandboxEnd` once it is over). Nothing of a browser in it, so it runs in Node as it does in the app: 61c-4's `kit try` uses this.
- `addonWorker.ts`: the worker (`AddonBoot`, `AddonTurn`, `AddonReply`, its messages). Its name is how the show server knows which file to put the rule on.
- `wall.ts`: `raiseWall(WallOptions)` gives a `Wall`: `feed`, `beat`, `answer`, `stop`. One question at a time and always the newest report, so a slow script hears less and holds nobody up.

Which are on is `src/app/addonsNow.ts`, which imports `wall.ts` only when the first is turned on.

## Check

`npm run addons` (about three minutes; `-- --part=sandbox` is three seconds). Every rule here has a line, and
is taken out of a copy to see that line fail (`scripts/addonmutants.mjs`). A script that gets round
something is one more row in `scripts/addonscripts.mjs`.
