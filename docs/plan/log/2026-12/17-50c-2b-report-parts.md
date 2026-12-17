# 50c-2b: the report's parts named, and its calls carried across the worker seam

Ships: 50c-2b

The `?debug` report (`engine/debug.ts`) wrote `window`, made `markTest`'s canvas from
`document` and handed out live objects and functions; under `?engine=worker` the worker's
answer went through `cloneable`, which dropped every function without a word, so a check that
called `throwFrames`, `plateStats()` or `tool()` on the page found nothing there. Now every key
of the report is one named part in `engine/reportParts.ts` (`value`, `live`, `read`, `act`,
`page`), held to the report both ways by `satisfies Record<ReportKey, unknown>` (a bogus key
fails `npm run lint`, tried). The seam carries them in 50d's message shape beside 50c-1a's
`shot`: `Ask` `debug` for the values, a new `debugCall` (`key: ReportCall`, `args: ReportArg[]`)
for the reads and acts, which the worker checks against the named parts before it calls. On
the page a read answers stale by one ask like every ask there; an act is sent each call.
`markTest` draws on an `OffscreenCanvas` where there is no `document`. `npm run enginewire`
46/46 with the new variant's examples; `npm run engineworker` gains line 6b (the page's
`tool()` answers the worker's tool across the seam), which needs a display and runs on main's
deploy on the Mac.

## Found
- **50c-2c** (S, Claude, open) *The live objects' own calls across the seam.* `fluids[i].gpu.readField`,
  `readAir()`, the governor's methods and `crash`'s cross only as copies with their methods
  gone, so the checks that call them (`regrid`, `crash`, the readField harnesses) still need
  `?engine=worker` off. Name each as a `read` under its object (e.g. `fluids.0.readField`) in
  `reportParts.ts` and answer it as a `debugCall`, or move those checks to the worker's own
  global as `engineworker` reads it.

## Notes
- **50d**: the message shape grew one additive `Ask`/`AnswerValue` variant (`debugCall`); no
  existing variant changed, so the owner's 2026-12-12 OK of the shape covers it.
