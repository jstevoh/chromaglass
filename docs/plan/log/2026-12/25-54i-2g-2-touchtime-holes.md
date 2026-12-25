# 54i-2g-2: close seven holes in touchtime's source wiring and register it

Ships: 54i-2g-2

**What was wrong.** Part 4 of `scripts/touchtime.mjs` (added by 54i-2g, `7d29c93b4`) read the app's
source as raw text without stripping comments, accepted `padSends.length >= 6` matching only
`send({`, never checked `const at = e.timeStamp;` inside `padSend` or `stamp(e)` at `PhonePlay`'s
call sites, derived its expected hand types from `HAND_MESSAGES` itself, and did not list the
phone's `patch` send added by 54i-2d. Seven planted faults — (f), (g), (h), (i), (l), (j) and (k) —
all left `npm run touchtime` green on `main`, and the check was not registered in
`scripts/checks.json` or `docs/checks-map.md`.

**What changed.**

- Hardened part 4 of `scripts/touchtime.mjs` with the app's source untouched (parts 1 to 3
  unchanged; `RIDE_MESSAGES` added to the import from `src/lib/relayClock.ts`):
  - Copied `code()` from `scripts/rowfade.mjs` so block and line comments are stripped before every
    source match (fixes (g), (h) and commented-out decoys).
  - Required `/const at = e\.timeStamp;/` inside `padSend`'s body (fixes (f)).
  - Counted every `/\bsend\(/g` in `padSend`'s body and matched `/\bsend\([^;]*\);/g`, requiring
    exactly 7 calls (`PAD_SEND_COUNT = 7`) and every one ending `, at);` (fixes (i) and (l)).
  - Required `const now = stamp(e);` inside `PhonePlay`'s `onStart` body and `f.dragAt = stamp(e)`
    inside `onMove` (fixes (j)).
  - Compared `HAND_MESSAGES` against the literal list of its 13 types (`blow`, `drop`, `spray`,
    `splatter`, `pour`, `streak`, `press`, `finger`, `magnet`, `spin`, `stirbar`, `rings`,
    `pad-hold`) and used that literal list for `padSend`'s 11 types (fixes (k)).
  - Listed 54i-2d's `patch` send: `RIDE_MESSAGES` must equal `['patch']`, `stampHand` must gate on
    `HAND_MESSAGES.has(message.type) || RIDE_MESSAGES.has(message.type)`, and `RemoteControl.tsx`'s
    `patch` callback must send `{ type: 'patch', settings: partial }` through `send`.
  - Added 10 standing controls inside part 4 that mutate a copy of each source (or clone and edit
    `HAND_MESSAGES` / `RIDE_MESSAGES`) and require the matcher to fail.
- Registered `npm run touchtime` in `scripts/checks.json` beside `remotestamp` (shard `logic`,
  listing the paths it reads in `why`) and added its row to `docs/checks-map.md`.

## Found

- **54i-2g-2** (S, open): Close the seven source-wiring holes in `scripts/touchtime.mjs` part 4
  (comment stripping, `const at = e.timeStamp;` in `padSend`, exact 7 `send(` calls ending
  `, at);`, `PhonePlay`'s `onStart`/`f.dragAt` stamps, literal 13-type `HAND_MESSAGES`, 54i-2d's
  `patch` send, and standing controls) and register `npm run touchtime` in `scripts/checks.json`
  and `docs/checks-map.md`.

## Notes

- **54i-2d-touch**: `RemoteControl.tsx` still sends `{ type: 'patch', settings: partial }` with no
  event `at` argument, so `touchtime` part 4 verifies the send-time wiring (`RIDE_MESSAGES` equals
  `['patch']`, `stampHand` stamps it, and `patch` calls `send`) while allowing an optional second
  argument once `54i-2d-touch` passes the fader touch's `e.timeStamp`.
