# 13-native-6c-5, 6c-6, 6b-3c: the engine door's worker leftovers

Ships: 13-native-6c-5, 13-native-6c-6, 13-native-6b-3c

Three small pieces of waste left over from moving the engine behind a door (the Mac app's
helper) and into a worker, each measured before it was cut.

- **6c-5.** Under the Mac app's door the page's thread (`plateWorker.ts`, the same code that
  posts to a worker) still posted `resize`, `frame`, `calls`, `visibility` and `license`,
  and `wireOf` dropped each one at the door. Measured in Chromium with a stand-in door
  (`npm run metalpage`), before: all five reached the door and were kept there. Now the
  thread posts none of them while a door is open (one guard in `post`, and the resize,
  visibility and licence listeners are not registered for the door); the page still reads
  the canvas's rectangle on a resize, which the pointer mapping needs (rect 2 after the
  resize). `wireOf`'s drops stay as a backstop. The same page without the door
  (`?engine=worker`) still posts all five to its worker (resize 1, visibility 1, licence 1,
  frame 4, calls 1).
- **6c-6.** Under `?engine=worker` the page asked for a GPU adapter as it started
  (`requestGpuEarly`), and nothing took it: the worker asks for its own device. New
  `workerEngineAsked()` (`src/lib/engineAddress.ts`) answers whether the address asks for
  the worker and this browser can give it one; `main.tsx` skips the early ask then, and
  `engineInWorker` reads the same function. Before: 1 adapter ask under the worker address;
  after: 0 (the plain address still makes its 1).
- **6b-3c.** A playing film made one `{bitmap, w, h}` box per decoded frame on the worker,
  one size pair per frame and one pour box per poured frame. Now one film box is refilled
  (the old picture closed, the new one in, `n` counted up) and the draw takes a frame by
  its count, not by a new box. `npm run enginewire` over 120 frames, before: 120 film boxes,
  120 size pairs, 120 pour boxes; after: 1, 2 (the first size and one change), 1; none lost,
  120 of 120 frames stepped, 60 of 60 drawn at half rate, and by the box alone the draw
  would take 1 of 60 (the control that shows the count is what carries it).

Checks: `npm run metalpage` 18 of 18 (2 red on the code before: the worker's adapter line
and the door's small-words line), `npm run enginewire` 129 of 129 (4 red before),
`npm run engineworker`, lint, sizes.

## Found

## Notes

- **13-native-6c-6** Whether the page's early ask warmed Chromium's GPU for the worker's own
  device on a cold start is not measured: `npm run startup` has no worker address, and the
  software GPU in a cloud session cannot show it. If a cold `?engine=worker` start on the
  Mac shows the worker's device arriving later than the page's used to, put the early ask
  back for that address and measure both.
