# 63-3: automated check for Venue Rig patch editor, `.chromaglass-rig.json`, and phone/MIDI Rig controls
Need: check
Item: 63-3
Waits: permanent regression checks covering `src/lib/lightsRig.ts` (`parseRigFile` / `serializeRigFile` round-trip and untrusted-file rejection via `strangerFile.ts`, `groupFromTemplate` / `nextFreeChannel`, `CAPTURE_CLUB_RIG`), `MidiTarget` `{ kind: 'rig', param: 'ceiling' | 'energy' }` parsing/dispatch/touch keys, and `server/remote-server.js` controller-role `lights-out-config` (`ceiling`/`energy` allowed, `host`/`rig`/`on` ignored) + per-group `lights-out-locate`
Added: 2026-12-28

PR for `63-3` left existing check scripts untouched (per `docs/handoff.md`, checks are authored by Claude Code) and verified all invariants with a standalone Node test suite plus `npm run lights`, `npm run readmes`, `npm run showkit`, `npm run strangerrest`, `npm run panel`, `npm run panelkinds`, `npm run desklayout`, `npm run sizes`, `npm run planlog`, and `npm run lint`. Also move `'chromaglass-rig'` from `LEFT_OUT` in `src/lib/showKit.ts` to `NOT_STORES` in `scripts/showkit.mjs` (matching `'chromaglass-midi'` and `'chromaglass-addon'`).
