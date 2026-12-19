# 30c-1: the laptop remote's phone gets the Pads grid

Ships: 30c-1

Added the `pad-hold` message (`hit`, `press`, `lift`, `pick`) and its pure validator `parsePadHold` to `src/lib/remoteProtocol.ts`, handled incoming `pad-hold` messages (and automatic lift on controller disconnect/unmount) through `padDoor()` in `src/app/useRemote.ts`, extended `src/components/phone/PhonePads.tsx` with optional `door` and `disabled` props instead of forking it, and mounted `<PhonePads testId="remote-pads" />` inside `src/components/RemoteControl.tsx`'s Motion section (`remote-pads-section`).

Measured over `server/remote-server.js` with `scratch/measure-30c-1.mjs`: sending `pad-hold` (`do: 'hit'`, Pour, squeeze `0.8`) enters `holds=1` and emits `4` Pour gestures across hit + 3 ticks (`amount=0.8`), `do: 'press'` updates the held squeeze (`amount=0.4`), `do: 'lift'` drops `holds=0` with `0` gestures emitted afterward, `do: 'pick'` forwards the Track Select target (`{"kind":"dye","paletteIndex":5}`), and malformed `pad-hold` messages are rejected (`null`).

## Notes
- **30c-1**: `docs/plan/needs/30c-1-pad-hold-check.md` records the check line owed in `scripts/` for `pad-hold` press and release on the plate's side.
