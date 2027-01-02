# 63-rev-bind, 63-rev-order: ArtPollReply bind offsets and own-property order lookup

Ships: 63-rev-bind, 63-rev-order

Two small stage-light fixes from the review of the week of 2026-12-27 (`docs/plan/log/2027-01/02-review-briefs.md`):

- **63-rev-bind** (`server/artnet.js`): `encodeArtPollReply` wrote `BindIp` at bytes 212 to 215 and `BindIndex` at byte 216, five bytes late (landing inside `Status2` and `GoodOutputB` and leaving `BindIp` zero). In Art-Net 4 the fields after `Style` (200) are the MAC (201 to 206, left zero here), `BindIp` (207 to 210), `BindIndex` (211), `Status2` (212) and `GoodOutputB` (213 to 216). `BindIp` is now written at bytes 207 to 210 and `BindIndex` (`1`) at byte 211; bytes 212 to 216 remain zero. Verified against the Art-Net 4 field order and widths; no real node or Capture 2026 capture was at hand in this plain-node run.
- **63-rev-order** (`server/lightsEngine.js`): `normalizeFixtureGroup` looked `raw.order` up directly on the plain `LEGACY_ORDERS` object, so inherited property names (`constructor`, `toString`, `hasOwnProperty`) resolved to functions (throwing `rawSlots.map is not a function`) and `__proto__` resolved to `Object.prototype` (dropping the group). It now checks `Object.hasOwn(LEGACY_ORDERS, orderKey)` and falls back to `LEGACY_ORDERS.rgbw` (`r g b w`).

Removed `bind` and `order` from the `--owed=` list of `npm run reviewfaults` in `scripts/checks.json` (line 3018). No other check file, script, bar, input, or export changed.

Measured on `origin/main` (`cb2ef8619`) before and after:
- Before (`node scripts/reviewfaults.mjs`): `24 passed, 8 failed` (`bind`: `bytes 207 to 211 are 0 0 0 0 0, bytes 212 to 216 are 10 0 0 42 1`; `order`: `"constructor": rawSlots.map is not a function; "__proto__": no group`).
- Before (`npm run reviewfaults -- --owed=holdzero,bind,matrix,georef,order,past512,oscroot,oscrange`): `24 passed, 0 failed, 8 owed`.
- After (`node scripts/reviewfaults.mjs`): `26 passed, 6 failed` (`bind`: `bytes 207 to 211 are 10 0 0 42 1, bytes 212 to 216 are 0 0 0 0 0`; `order`: `4 words tried`).
- After (`npm run reviewfaults -- --owed=holdzero,matrix,georef,past512,oscroot,oscrange`): `26 passed, 0 failed, 6 owed`.
- `npm run lights`: `98/98 checks passed` before and after.
- `npm run panel`: `287/287 checks passed` before and after.
- `npm run lint`: `exit 0` after; `npm run sizes`: `all passed` after.

## Notes
- **63-rev-bind**: `Status2` (byte 212) stays `0` because no `Status2` capability bit is claimed here. Comparing against a real node or Capture 2026 capture remains open on hardware.
- **63-rev-order**: `rigFromArtnetConfig` in `server/lightsEngine.js` (line 264 after this edit) uses `in LEGACY_ORDERS`, and `server/artnet.js` (`buildUniverse`, `artnetConfig`, `configure`) uses `ORDERS[order]` / `in ORDERS`; both were left unchanged here to keep this fix inside `normalizeFixtureGroup`.
