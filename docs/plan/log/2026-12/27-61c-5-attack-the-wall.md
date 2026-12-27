# Attack the add-on wall, and close what gets through
Ships: 61c-5

The wall around other people's scripts (61c-1) was attacked on its own code, in a cloud session, to
break each promise it makes: no constructors or host objects, no reach through a prototype, no promise
that outlives a tick, no message too big, no tick too long. Nothing turns an add-on on for a user yet
(no file format, no panel, 61c-2), so none of this is reachable by anyone today, and no hole was live.
Most attacks ended the way the wall says they should: a constructor or a prototype walk finds only the
language and `send`; a `TypedArray`/`ArrayBuffer` resize race while a view is held comes back detached or
out of bounds; a `Proxy` whose trap loops is cut at the tick deadline and ends `slow`; JSON a hundred
thousand deep is a `memory` end; the recent QuickJS CVE shapes (resize-after-free, Atomics on a shrunk
buffer) all ended safely on the pinned engine. Two attacks got through, and both are closed in this PR.

**A fault read past the deadline, and steerable.** An add-on that threw an error whose `name` or
`message` it had sized to megabytes — or threw a bare string that long — had the whole thing copied out
of the engine by the host (`vm.getString`) before anything cut it short. That is host work the 20 ms
tick deadline does not bound: a sized name took 81 ms, a sized bare throw 18 ms, where a plain error
takes 0. Worse, the host read the fault by running a fresh reader built from the script's own
prototypes, so a script that rewrote `String.prototype.slice` could steer or bloat what the page was
told its add-on died of. Now the fault is read by a `fault` function captured in the prelude, before
the add-on's code runs, using a pristine `Reflect.apply` and `String.prototype.slice`, and it truncates
to 200 characters *inside* the engine, so the host copies at most 200 back. The new row
`an error that hides what it is` poisons `slice` and throws `TypeError("real boom")`: it ends `failing`
with the words `TypeError: real boom`, worst tick 0 ms. `post()` already guarded its side by length;
`read()` did not, and now does.

**A holey list that counted as all text.** A compromised worker could answer with `out: new Array(100)`
— a length of a hundred, not one index set. The wall's "every one is text and short enough" check used
`Array.prototype.every`, which walks only the indices an array *has*, so an empty length passed as if
there were nothing to test, and `say(undefined)` fired a hundred times down the line. The list is now
spread (`[...m.out]`) before it is walked, so each hole is `undefined` and fails the text test; such a
worker is ended `broke` before it says anything. The new lie `a list with a hole in it` holds that.

Both attacks are kept as checks so a later change cannot reopen the hole: two scripts/lies and two
mutants (`scripts/addonscripts.mjs`, `scripts/addons.mjs`, `scripts/addonmutants.mjs`), each mutant
reverting its fix in a copy and failing its own line. `npm run addons --node` now runs 27 harm scripts
and 53 mutants, all green (138 of 138); the browser part stays 20 of 20 with the rebuilt worker.

No screen changes, so no phone version. 61c-2's panel can ship now.

## Notes
- **61c-2**: the panel can ship; the wall's two late holes are closed. The attack scripts live in
  `scripts/addonscripts.mjs` (the SCRIPTS table) and the worker lies in `scripts/addons.mjs`
  (`wallRows`); a new attack is a row there plus a mutant in `scripts/addonmutants.mjs`.
- **61c-1**: the fix for the fault read is in `createSandbox` (`src/addons/sandbox.ts`), the prelude's
  `fault` reader and the host `read()`; the holey-list fix is `readReply` in `src/addons/wall.ts`.

## Found
- **61c-5a**: a fault whose `name` or `message` is a getter that throws now reads back as
  "an error with nothing in it" rather than surfacing the other, non-throwing field. Safe (at most 200
  chars still cross, the slice stays pristine), only less informative in that one adversarial case;
  nothing tests it. A per-field fallback inside `fault` would restore the non-throwing field if it is
  ever worth the lines.
