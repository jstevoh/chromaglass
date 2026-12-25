# 54i-2d-osc: an OSC or Art-Net setting carries the time it was sent

Ships: 54i-2d-osc

**What was wrong.** `server/remote-server.js` stamped only `blow`, `drop` and `press` from OSC
with `oscHandAt` (or `receivedAt + lead` when a bundle's tag is ahead of now). An OSC
`/chromaglass/setting/*` (or mapped `OSC_IN`) `patch` went to the display with no `at`, and so did
Art-Net's `patchFromUniverse` output, so at an Input Delay above 0 a desk's fader was held the
delay from its arrival and its spacing followed the network.

**What changed.**

- `server/remote-server.js`: OSC in stamps `out.type === 'patch'` alongside `blow`, `drop` and
  `press` (`receivedAt + lead` when held ahead of now, else `oscHandAt(m.time, receivedAt,
  unixNow)`); `tilt` stays unstamped. Art-Net in reads `receivedAt = performance.now()` as the
  packet arrives and sends `{ type: 'patch', settings, at: receivedAt }`, the stamp outside
  `settings`. The display's `case 'patch':` is unchanged: a numbers-only patch is a ride
  (`rideOfPatch`) and goes to `rideSetting` with `handAt(message)`, now with a stamp to map.
- `server/README.md` says so.
- `scripts/touchtime.mjs` section 5 (added lines only): a real show server, a display socket that
  learns the server's clock, and four lines: an OSC setting in a bundle tagged 30 ms ago, a loose
  one, one tagged 120 ms ahead (held, then stamped with its due time), and an Art-Net setting.

**Measured** (local Mac, through the lab lock).

- `npm run touchtime` on `main`'s `server/remote-server.js` → `4 FAIL`, e.g. `FAIL Art-Net setting
  patch carries arrival at outside settings  (at=undefined, mapped=none, rx=2.55 ms)`; with the
  change → `all ok` (`mapped=-29.97 ms (want -30 +- 5.21)`, loose `mapped=0.48 ms (bar 10.21)`,
  ahead `held=123.4 ms, at=628.555875, mapped=120.38 ms`, Art-Net `mapped=1.44 ms, rx=2.35 ms`).
- `npm run touchtime -- --break` → `2 FAIL` (parts 2 and 3, as on `main`).
- `npm run remotestamp` → `all ok`.

## Notes

- **54i-2d-mixed** (stays open): this PR's first head (`afcd22022`) split a mixed phone patch,
  numbers to the ride with the stamp and the rest to the batch (`splitRidePatch` in
  `src/lib/ride.ts`, the `case 'patch':` in `src/app/useRemote.ts`, and mixed lines in
  `npm run touchtime`). `npm run remotestamp` pins that case to the whole-patch `else
  queuePatch(message.settings)`, so the split went red there, and it is taken back out here rather
  than move a check. What is owed is `docs/plan/needs/54i-2d-mixed-check.md`.
- **54i-2d-daw** (stays open): the DAW bridge carries no time on its wire today.
  `plugin/dawbridge/Source/PluginProcessor.cpp` sends `/chromaglass/bridge/slot` as a plain
  `juce::OSCMessage` (no bundle) with `(int32 slot, float32 value)`; `server/dawBridge.js`
  discards any `#bundle` tag and emits `{ type: 'daw-slot', slot, value }`;
  `server/remote-server.js` forwards it with no `at`; `src/lib/remoteProtocol.ts` declares none;
  `useRemote.ts` and `useMidi.ts` take `(slot, value)` only. Stamping it changes the plugin and the
  server's protocol: its own task.
- **54i-2d-batch**: untouched; at Input Delay 0 a patch is batched whole, as before.
