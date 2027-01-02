# 63-rev-holdzero: hazers and held groups with no level start at 0

Ships: 63-rev-holdzero

Five places defaulted a `hold` fixture group (a hazer) to `0.3`, sending DMX 77 from the moment lights turned on and holding it through blackouts. All five now start at `0`, the editor fallback follows, the template label no longer promises 30%, `docs/guide.md` and `public/help.html` note that these hazers start at 0 and are raised by hand, and `holdzero` is removed from `--owed=` on `npm run reviewfaults` in `scripts/checks.json`:

- `server/lightsEngine.js`: `normalizeFixtureGroup` defaults missing or unreadable `hold` values to `0` instead of `0.3`; `CAPTURE_REFERENCE_RIG`'s `hold-1` starts at `hold: 0` (comment updated).
- `src/lib/lightsRig.ts`: `RIG_TEMPLATES` `hazer-hold` uses label `'Hazer Hold'` and `hold: 0`; `CAPTURE_CLUB_RIG`'s `hold-1` starts at `hold: 0`; `normalizeRigGroup` defaults missing or unreadable `hold` values to `0` instead of `0.3` (interface doc comment updated).
- `src/components/ui/LightsRigEditor.tsx`: both `group.hold ?? 0.3` fallbacks follow to `group.hold ?? 0`.
- `docs/guide.md` and `public/help.html` (`npm run helppage -- --write`): note that the Hazer Hold template, the club rig and any held group with no level also start at 0 and are raised by hand.
- `scripts/checks.json` line 3150: `"run": "npm run reviewfaults -- --owed=holdzero,past512"` → `"run": "npm run reviewfaults -- --owed=past512"`.

Levels explicitly set (including saved rigs with `hold: 0.3` and `holdValues` per-channel bytes) are kept as written and still ignore master, blackout and ceiling.

Measured (plain node, no browser):
- Before (`node scripts/reviewfaults.mjs`): `35 passed, 2 failed` (`holdzero` failed with `77` up and dark in all five places, cleaner filing `0.3`, template `"Hazer Hold (30%)"`).
- Before (`npm run reviewfaults -- --owed=holdzero,past512`): `35 passed, 0 failed, 2 owed`.
- Before (`npm run lights`): `98/98 checks passed`.
- After (`node scripts/reviewfaults.mjs`): `36 passed, 1 failed` (`holdzero` passed with `0` up and dark in all five places, cleaner filing `0`, template `"Hazer Hold"`; only `past512` still fails).
- After (`npm run reviewfaults -- --owed=past512`): `36 passed, 0 failed, 1 owed`.
- After (`npm run lights`): `98/98 checks passed`.
- After (`npm run panel`): `287/287 checks passed`.
- After (`npm run lint`): `exit 0`.
- After (`npm run sizes`): `all passed`.
- After (`npm run helppage`): `helppage: all ok`.

## Notes
- **63-rev-holdzero**: `LightsRigEditor.tsx`'s `group.hold ?? 0` fallback was not rendered in a browser (plain-node run), and `holdValues` is still dropped by `normalizeRigGroup` (pre-existing, noted in `02-63-rev-holdzero.md`).
