# 63-rev-oscroot, 63-rev-oscrange: OSC query answers at each OSC address and reports each learnable setting's true range

Ships: 63-rev-oscroot, 63-rev-oscrange

Fixed both OSC query faults from `docs/plan/log/2027-01/02-review-briefs.md` in `server/oscquery.js`.

`oscQueryRespond` previously answered only requests under `/oscquery` (and `/?HOST_INFO` / `/oscquery?HOST_INFO`), so an OSCQuery client asking directly for `GET /chromaglass/setting/dimmer` received nothing. It now answers `/chromaglass` and `/chromaglass/...` with the same tree lookup and attribute-query path as `/oscquery/...`, matching `OSC_ROOT` exactly so `/`, `/index.html`, `/latest/`, `/chromaglass-icon.png`, and `/chromaglassy/setting/dimmer` still return `null` and are left to the web app.

In `SETTING_NODES`, all thirteen learnable settings carried `0` to `1` even when `LEARNABLE_SETTINGS` (`src/lib/midi.ts`) uses wider or narrower units. Updated the five mismatched entries to match `LEARNABLE_SETTINGS` (`globalSpeed` `0..0.3`, `dyeBudget` `0.1..1.2`, `plateRock` `0..3`, `hueJourney` `0..30`, `macroZoom` `1..2`) and left the five non-learnable entries (`turbulence`, `saturation`, `evolveSpeed`, `oilBeads`, `blackout`) unchanged.

Removed `oscroot` and `oscrange` from the `--owed=` list on the `reviewfaults` entry in `scripts/checks.json`, kept `oscQueryAnswers` in `server/remote-server.js` unchanged in front of every response (`npm run oscdoor` remains green), updated `server/README.md` and `docs/guide.md`, and regenerated `public/help.html` via `npm run helppage -- --write`.

## Notes

- **63-rev-oscdead**: the five entries not in `LEARNABLE_SETTINGS` (`turbulence`, `saturation`, `evolveSpeed`, `oilBeads`, `blackout`) were left unchanged as specified in the brief.
- **63-rev-oscdoor**: `server/remote-server.js` was not touched, so every path answered at `/chromaglass/...` passes through `oscQueryAnswers` with no `Access-Control-Allow-Origin` header.
- **63-rev-oscport**: still open separately; not touched here.
