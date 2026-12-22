# 50d-5e-1b: the cover glass's press is an engine message

Ships: 50d-5e-1b

**What was wrong.** The engine's message set (`src/engine/messages.ts`, the owner's OK
2026-12-12) had no word for the cover glass pressed by a hand. The web worker carried it on its
own lane as a stand-in (`{ type: 'cover' }` in `workerLane.ts`'s `ToWorker`), and the Mac helper
had to name it in `MAC_WORKER_WORDS` and send it past the engine's reader by hand. The Metal week
needs every input the engine acts on as a message of the set, so a host is the set's reader and
nothing else.

**What changed.** `CoverMsg { type: 'cover'; layer: number | null; hand: number }` joins
`EngineIn` beside `hands`, as the plan proposed it (the owner's word, 50d-5e-1b), at 60 a second
in `ENGINE_IN_RATES`. Its comment says why it is its own word (a held level the cover's ledger
integrates, not a moving sample or a one-off act) and why it carries no `at` (the newest level is
read whole by the next step). The lane's stand-in is gone; the page still posts the same
`{ type: 'cover', layer, hand }` (`plateWorker.ts`) and the worker still applies it to
`FluidSimulation.coverHand` (`workerHost.ts`), now as the engine's. `MAC_WORKER_WORDS` is
`tilt`, `retry`, `film`: the Mac helper's reader reads `cover` like any engine message and its
host forwards it to the app's engine with the rest, so the Mac does what it did. Phone: no touch
path moves (the pinch and its post are unchanged), so the phone version is the same code.

**Measured** (`npm run enginewire`): 129/129 before, 130/130 after (the new line: `cover`
survives JSON unchanged). Host-to-engine types 16 → 17; the worker acts on 13 of 17 (was 12 of
16); the Mac helper's lane counts the other 10 (was 9); `cover` is 37 B at 60 a second, 2.2 KB/s,
lane total 369.5 → 371.9 KB/s under the 512 KB/s bar. `cover` still crosses to the helper
unchanged, and the page thread still posts `open, settings, desk, rect, cover` in order. `npm run
quick -- --only engine` 6 of 6 green; `nativefingers` all ok.

## Notes
- **50d-5e-2b** the film's kind (`film`) and the poured video's frames (`pour`) are now the only
  stand-ins left on the worker's lane waiting on a word of the set.
