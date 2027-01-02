# 54i-2e-straddle: hold or pass each OSC bundle as one

Ships: 54i-2e-straddle

Added `holdAll(entries)` to `makeOscLine` in `server/osc.js` (with `hold(time, due, item)` delegating to it) and updated the UDP message handler in `server/remote-server.js` to collect every valid message in a datagram before asking the line for room once. `holdAll` refuses the whole batch when `line.length + entries.length > OSC_HELD_MAX`, keeping `OSC_HELD_MAX` (256) as a hard ceiling even when one bundle is larger than the remaining space or larger than the cap itself. When accepted, every future-tagged message enters at its own time tag (so nested bundles keep their own, earlier time) carrying `receivedAt + lead` on a copy so a refused bundle leaves the original message clean for `oscHandAt`, which stamps future tags at arrival rather than with the later time they could not wait for. When refused, the whole datagram goes at arrival in written order. Removed `-- --owed=straddle` from the `oscbundle` entry in `scripts/checks.json` and documented `holdAll` in `server/README.md`.

Before (`origin/main`): `npm run oscbundle -- --owed=straddle` reported `owed` with one place left (`the drop at 1 ms, the colour at 705 ms`) and with 32 places left (`32 went at arrival and 32 waited, out 1 to 709 ms after it was sent`).

After: `npm run oscbundle` reported `all passed` with one place left (`the colour at 3 ms, the drop at 3 ms`) and with 32 places left (`64 went at arrival and 0 waited, out 3 to 5 ms after it was sent`), while keeping the cap (`256 waited, 384 went at arrival` for 640 messages, and `256 waited, 256 went at arrival, 0 cues cut` for 512 messages in twos) and nested timing (`inner tagged 250 ms ahead out at 253, outer tagged 500 out at 503 and 503`).

## Notes
- **54i-2e-straddle**: this is the show server, shared by the phone and the desk, so there is no phone part. `npm run macshell -- --core` failed one unrelated Show mode test (`655 of 656 passed`) both on this branch and on `origin/main` (`FAIL  Show mode: killed between any two of its changes, the next launch puts back what was changed by then — died at 000, 100, 110`).
