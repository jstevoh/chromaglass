# 54r-6h: show the remote as offline when the last show page closes

Ships: 54r-6h

When the show's page closed, the relay broadcast `{ type: 'displays', count: 0 }`, and
`RemoteControl.tsx` only flipped `showTalking` to hide `RemoteReady`. Because `connected`
checked only `status === 'connected' && state !== null`, the header still said `Linked`
(with the round-trip meter), Draw stayed `data-linked="true"` with the last look name and
wall picture visible, `RemotePlateLost`, `LiveRemoteChip`/`StandbyPill`, `NdiRemoteRow`,
and the Controls header track name stayed up, the wake lock stayed held, and buttons and
sliders remained enabled.

What changed:
- `src/components/RemoteControl.tsx`: fold `showTalking` into `connected` (`status === 'connected' && state !== null && showTalking`), reset `heldRef`'s version and `awaitingFull` when `displays` hits `0` (matching socket disconnect), and gate `trackName`, `RemotePlateLost`, `RemoteReady`, `LiveRemoteChip`/`StandbyPill` (and the transport padding for it), and `NdiRemoteRow` on `connected`. Last `state` values (sliders, presets, set list, songs, sequencer) are kept on purpose across a drop so sliders do not jump during a brief reload, disabled while offline.
- `src/components/DrawScreen.tsx`: pass `p.connected ? p.state : null` to `LiveRemoteChip` on both tablet and phone layouts so a closed show page does not leave `Live` or `Stand by` clickable over the waiting frame.

Measured against `server/remote-server.js` with two stand-in displays and real Controls, Draw, and Songs pages (`scratch/verify-54r-6h.mjs`, removed after the run):
- Before fix, last display closed (`displays: 0`): Controls `phase:"linked"`, `label:"Linked"`, `meter:true`, `ready:false`, `plateLost:true`, `live:true`, `standby:true`, `ndi:true`, `trackName:true`, `wallTestDisabled:false`, `blackoutDisabled:false`, `presetCometDisabled:false`; Draw `linked:"true"`, `phase:"linked"`, `label:"Linked"`, `lookName:"· Comet River"`, `waiting:null`, `picVis:"visible"`, `live:true`, `blackoutDisabled:false`; Songs `phase:"linked"`, `label:"Linked"`, `followDisabled:false`, `runDisabled:false`.
- After fix, one of two displays closed (`count: 1`): stays `phase:"linked"`, `label:"Linked"`, controls enabled, live cards shown.
- After fix, last display closed (`count: 0`): Controls `phase:"offline"`, `label:"Offline"`, `meter:false`, `ready:false`, `plateLost:false`, `live:false`, `standby:false`, `ndi:false`, `trackName:false`, `wallTestDisabled:true`, `blackoutDisabled:true`, `presetCometDisabled:true` (preset kept pressed); Draw `linked:"false"`, `phase:"offline"`, `label:"Offline"`, `lookName:null`, `picVis:"hidden"`, `live:false`, `blackoutDisabled:true`, waiting text shown; Songs `phase:"offline"`, `label:"Offline"`, `followDisabled:true`, `runDisabled:true`, waiting text shown.
- After fix, display reopened: all three views return to `phase:"linked"`, `label:"Linked"`, live cards back, controls enabled.
- `npm run remotesongs`: `ok: 31 of 31 checks passed` before and after.
- `npm run remotedelta`: `44/44 checks passed`.
- `npm run draw`: `147/147 checks passed`.
- `npm run touchtime`: `all ok`.

## Found

- **54r-6i** (new, S): when the remote is offline (`!connected`, whether the socket dropped or the last display closed), `MixerPanel`, `PhoneLookBuild`, `PhoneCutGels`, `PhoneSlitScan`, `PhoneVideoLoop`, `PhoneVideoSignal`, and `SongScore` on `RemoteSongs` do not receive a `disabled` prop, so their controls remain clickable while the rest of the remote is disabled.

## Notes

- **54r-6h**: check owed — `scripts/remotesongs.mjs` checks that `remote-ready` disappears when the display closes and returns when it reopens, but does not yet assert that `remote-link-banner` moves to `data-phase="offline"` / `"Offline"`, Draw sets `data-linked="false"` with `draw-picture` hidden, live/NDI/plateLost cards hide, and controls disable (nor the 2-displays-to-1 case).
