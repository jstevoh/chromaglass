# 63-3: load-in Venue Rig patch editor, `.chromaglass-rig.json`, and phone/MIDI Rig controls

Ships: 63-3

Added `src/lib/lightsRig.ts` with the small-club Venue Rig model, eight one-click small-club templates (RGB/RGBW/RGBAW-UV pars, 6-cell LED pixel bars, 11ch RGBW and 12ch CMY moving heads, 1ch blinders, and 30% hazer hold), `CAPTURE_CLUB_RIG` (Universe 0, Ch 1–120), channel auto-addressing (`nextFreeChannel`), and bounded `.chromaglass-rig.json` serialization/validation (`serializeRigFile`, `parseRigFile` through `openFile` in `strangerFile.ts`).

Added `src/components/ui/LightsRigEditor.tsx` inside `LightsOutRow.tsx` (shared by desktop Settings → Stage → Wall, Stage sheet, Wall desk panel, and phone Wall & Mapping sheet) with per-group **Locate** flash, mover pan/tilt safe-box sliders + **Mirror L/R**, Flash Limit ≤ 3 Hz toggle, and Save/Load `.chromaglass-rig.json`, plus a **Rig Energy** slider alongside **Rig Ceiling**.

Wired phone remote (`src/components/ui/RemoteLightsCard.tsx` in `RemoteControl.tsx`) and `server/remote-server.js` + `server/artnet.js` so connected phone remotes receive `lights-out` state and can adjust **Rig Ceiling**, **Rig Energy**, and **Locate** live without changing network host/patch settings. Added MIDI-learnable `{ kind: 'rig', param: 'ceiling' | 'energy' }` targets across `src/lib/midi.ts`, `src/lib/midiTouch.ts`, `src/hooks/useMidi.ts`, `src/app/useControllers.ts`, `src/components/MidiPanel.tsx`, and `src/components/ControllerSurface.tsx` so performers can ride Rig Ceiling and Rig Energy from any MIDI fader or encoder. Filed `docs/plan/needs/63-3-venue-rig-check.md` (`Need: check`).
