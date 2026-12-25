# 54i-2d-mixed, 54i-2d-osc: split mixed phone patches and stamp OSC/Art-Net settings

Ships: 54i-2d-mixed, 54i-2d-osc

**What was wrong.** Three kinds of remote setting still reached the plate without the time the
hand moved, so Input Delay held them from arrival and their spacing followed the network:

1. **Mixed phone patch (`54i-2d-mixed`).** `rideOfPatch` (`src/lib/ride.ts`) refused any patch
   carrying a non-numeric value whole, so a phone tile that set a toggle or pick beside a number
   sent the numbers through the 50 ms batch (`queuePatch`) to land on arrival.
2. **DAW bridge slot (`54i-2d-daw`).** `onDawSlot` writes the ride unstamped. Checked below
   under `## Found`: the bridge's line carries no time, so this one is left untouched.
3. **OSC and Art-Net settings (`54i-2d-osc`).** `server/remote-server.js` stamped only `blow`,
   `drop` and `press` with `oscHandAt` (or `receivedAt + lead` when held ahead of now); an OSC
   `/chromaglass/setting/*` (or mapped `OSC_IN`) `patch` went out unstamped, and Art-Net's
   `patchFromUniverse` output went out unstamped as well.

**What changed.**

- `src/lib/ride.ts`: added `splitRidePatch(patch, delay)` (sharing `rideDelay` with
  `rideOfPatch`, leaving `rideOfPatch` and its signature/behaviour intact for `npm run inputstamp`
  and existing callers). At Input Delay above 0 (and not on a fixed clock), finite-number keys go
  to `rides` and non-numeric or non-finite keys go to `rest` (`null` if none); at delay 0 or on a
  fixed clock nothing rides and `rest` holds the whole patch so the default (`54i-2d-batch`) is
  unchanged.
- `src/app/useRemote.ts`: `case 'patch':` calls `splitRidePatch(message.settings, inputDelay)`,
  sends `rides` through `rideSetting(k, v, handAt(message))`, and queues only `rest` through
  `queuePatch(rest)`.
- `server/remote-server.js`: OSC in stamps `out.type === 'patch'` alongside `blow`, `drop` and
  `press` (with `receivedAt + lead` when held ahead of now, otherwise
  `oscHandAt(m.time, receivedAt, unixNow)`), keeping `tilt` unstamped. Art-Net in reads
  `receivedAt = performance.now()` on packet arrival and sets `at: receivedAt` on the emitted
  `{ type: 'patch', settings, at: receivedAt }` message (outside `settings`).
- Updated `src/lib/README.show.md`, `src/app/README.md` and `server/README.md` to document the
  new export and stamping behaviour.
- Added section 5 to `scripts/touchtime.mjs` (added lines only, +279/-0) covering
  `splitRidePatch`, `SettingRide` hold timing for a mixed patch, comment-stripped `useRemote.ts`
  wiring plus three standing controls, and a real `server/remote-server.js` run checking past-tagged,
  loose, and 120 ms future-held OSC settings plus an Art-Net setting patch. Uses
  `process.hrtime.bigint()` in part 5 so part 3's frozen `performance.now` mock does not hide real
  server timings.

**Measured.**

- Before changes (`origin/main`, with section 5 added to `scripts/touchtime.mjs`):
  - `npm run touchtime` → `8 FAIL` (4 mixed-patch checks missing `splitRidePatch` / split wiring;
    OSC past-tagged `at=undefined, mapped=none (want -30 +- 5.23)`, OSC loose
    `at=undefined, mapped=none (bar 10.23)`, OSC +120 ms `held=122.8 ms, at=undefined, mapped=none`,
    Art-Net `at=undefined, mapped=none, rx=2.44 ms`).
  - `npm run remotestamp` → `all ok` (before changes); `npm run inputstamp` → `all ok`;
    `npm run lights` → `30/30 checks passed`; `npm run lint` → `exit 0`; `npm run sizes` → `all passed`.
- After changes:
  - `npm run touchtime` → `all ok` (OSC past-tagged `mapped=-29.20 ms (want -30 +- 5.11)`, loose
    `mapped=0.16 ms (bar 10.11)`, +120 ms `held=122.6 ms, mapped=120.12 ms`, Art-Net
    `mapped=0.75 ms, rx=1.18 ms`, mixed patch `arrival=0.2, +29=0.2, +30=0.8, rest={"bloom":true}`).
  - `npm run touchtime -- --break` → `2 FAIL` (parts 2 and 3 still catch dropped `touchAt`).
  - `npm run inputstamp` → `all ok`.
  - `npm run remotestamp` → `3 FAIL` (only the three `useRemote.ts` `case 'patch':` matcher lines
    at `scripts/remotestamp.mjs:219-222` pinning `rideOfPatch` + `else queuePatch(message.settings)`).
  - `npm run ridewire` → `ridewire: all ok`.
  - `npm run link` → `32/32 Link checks pass`.
  - `npm run lights` → `30/30 checks passed`.
  - `npm run oscout` → `31/31 checks passed`.
  - `npm run oscwall` → `22/22 checks passed`.
  - `npm run checks` → `all ok`.
  - `npm run readmes` → `ok   26 code files changed since 68aa651 under src/ and server/: 0 exports its README does not match`.
  - `npm run lint` → `exit 0` (`linthypot: ok`).
  - `npm run sizes` → `all passed`.
  - `npm run phone` → `PHONE_EXIT=1`: timed out on `locator.tap: Timeout 60000ms exceeded` for
    `phone-tool-magnet` (intercepted by `phone-sheet-sound`), and printed
    `FAIL  two places on the screen keep their mirrors clear, so the dye can be told from a wrong hand's — 1 places read`.

## Found

- **54i-2d-daw** (stays open, untouched): the DAW bridge carries no timestamp on its wire today.
  `plugin/dawbridge/Source/PluginProcessor.cpp:346-352` sends `/chromaglass/bridge/slot` as a plain
  `juce::OSCMessage` (not a timestamped bundle) with `(int32 slot, float32 value)`;
  `server/dawBridge.js:68-78,302-305` discards any `#bundle` timetag and emits
  `{ type: 'daw-slot', slot, value }`; `server/remote-server.js:1406-1421` throttles and forwards
  it with no `at`; `src/lib/remoteProtocol.ts:598` declares no `at`; `src/app/useRemote.ts:820`
  and `src/hooks/useMidi.ts:912` accept `(slot, value)` only. Stamping DAW moves from the plugin
  requires changing the native bridge and server protocol, which is left for its own task.

## Notes

- **54i-2d-batch**: not done (left untouched as requested; default Input Delay 0 still batches
  whole patches through `queuePatch`).
- **54i-2d-mixed** check move owed: `scripts/remotestamp.mjs:219-222` pins `rideOfPatch` and
  `else queuePatch(message.settings)` for mixed patches; `54i-2d-mixed` replaces that with
  `splitRidePatch` so numeric keys ride with `handAt(message)` and non-numeric keys stay in
  `queuePatch(rest)`.
- **54i-2d-mixed / `npm run phone`**: `phone.mjs` opens no relay and runs at default Input Delay 0,
  so the `phone-tool-magnet` / `phone-sheet-sound` timeout and the mirror-place line are unrelated
  to these changes; `main`'s `npm run phone` was not re-run because the Mac queue was busy (17m39s
  for this single run) and disk free was 31.5 GB.
- **54i-2d-mixed** / `npm run quick`: `npm run quick -- --dry` selected 265 checks (180 Mac-only /
  SwiftShader lab) because `src/app/README.md` changed; the directly reached logic and relay
  checks above ran individually instead.
