# 63-rev-haze: imported and built-in hazers start at 0

Ships: 63-rev-haze

Imported `hold` groups (fog, haze, and fan outputs from OFL and GDTF) and both built-in hazer presets (`Hurricane Haze 4D` and `Unique 2.1 Hazer`) in `src/lib/fixtureLibrary.ts` previously defaulted to `hold: 0.3`, sending DMX 77 from the moment the rig was patched and through blackouts. They now start at `hold: 0` while remaining `hold` groups that the operator can raise (setting `hold` to `0.5` still sends 128). `docs/guide.md` now notes that a hazer imports at 0 and the built-in hazer presets start at 0. Removed `haze` from `--owed=` in `scripts/checks.json` (`npm run reviewfaults`).

Measured with `npm run reviewfaults -- --owed=cmy,bind,matrix,georef,order,past512,oscroot,oscrange,tour`: before, `haze` failed with fog channel 77 with the show up, 77 at blackout, 77 for GDTF, and `77 77` for each built-in hazer (`17 passed, 0 failed, 10 owed` on main's owed list; `17 passed, 10 failed` without `--owed`); after, `haze` passed with fog channel 0 with the show up, 0 at blackout, 0 for GDTF, and `0 0` for each built-in hazer (`18 passed, 0 failed, 9 owed`).

## Notes
- **63-rev-haze**: `src/lib/lightsRig.ts` (`hazer-hold` template and `CAPTURE_CLUB_RIG`'s `hold-1`) and `server/lightsEngine.js` (the `0.3` fallback in `normalizeFixtureGroup` and `hold-1`) were outside this item's territory and remain at `0.3`. `oflSlotForChannel` and `gdtfAttrToSlot` keep generic `Speed`/`Fan` channels from marking moving heads with cooling fans as `hold`.
