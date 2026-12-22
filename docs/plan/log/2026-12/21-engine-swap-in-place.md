# The Mac app takes the plate back without reloading the page

Ships: 13-native-6b-14i

When the Metal helper behind the page ends or freezes mid-set, the app takes the plate back
(13-native-6b-14e): it stops drawing under the page and the page draws its own plate again.
Until now it did that by reloading the page without the door's script, and the reload lost
everything the page held only in memory: the set's place, the open desk and tab, a playing
film. The page now changes engines in place. The app fires `chromaglass:plate-taken-back`
(cancelable) at the page; the page shuts its doors for the rest of its life (a word of its own
that `macEngineDoor` reads first, since `engine.js` makes the door itself undeletable), mounts
the plate again by key on its own WebGPU engine, and cancels the event. The app then removes
its clearing style and puts up its note; a page from before this change, or one with no door,
leaves the event uncancelled and the app reloads it as before.

- **Page.** `src/components/plateMac.ts`: `PLATE_TAKEN_BACK` and `onPlateTakenBack(draft, fn)`.
  `src/components/LiquidVisualizer.tsx`: the exported component is now a thin wrapper that
  remounts the inner plate (`LiquidPlate`) by key when its door is taken back; App() and its
  state are untouched, which is what keeps the desk and the set's place.
- **App.** `PlateFallback.takeBackScript` (the event, then the clear style by its new id
  `cg-plate-clear`) and `PlateUnderPage.takePlateBack`, which reloads only when the page
  answers false. The door scripts still come out first, so any later load stays on the page.
- **Checks.** `npm run metalpage` 15 → 20 lines (23 in all with its phases), every one ok: with
  the door, the event is cancelled, a window mark and the chosen desk tab survive, the canvas is
  a new one, the page asks for an adapter (0 → 1), the door hears the old plate's `close` (0 → 1)
  and no second `open`; a second fire is taken and mounts nothing (asks 1 → 1). With the Preview
  up, both plates come back: new wall and Preview canvases, asks 0 → 2, each door's `close`
  0 → 1, the Preview's `open` held at 1. The control loads the plain address with no door: the
  event goes uncancelled, the canvas is the same one and asks stay 1 → 1 (on the worker address
  no ask is made either way, so it could not fail there). With the remount stubbed out, the
  remount line goes red (new canvas false, asks 0 → 0, close 0 → 0). `npm run enginestate`
  now renders the plate itself, `LiquidPlate`: the exported `LiquidVisualizer` is a wrapper
  holding one number, and rendering it read a floor (1.2 KB a render, 88 hook calls) and
  failed; the plate reads 11.8 KB a render against the control's 777.6 KB (66×), 2156 calls
  against 9548, 19 of 19. `npm run macshell -- --core` 219 of 219, with the script run
  against a page that takes the event (true, style removed once) and one that does not (false,
  style kept), and the app's wiring read from its source, the reload held inside the answer's
  closure (a reload moved out of it fails the read).
- **Phone.** Not applicable: the take-back exists only in the native Mac app, as 6b-14e's did.

## Found

- **13-native-6b-14i-2** (S, open): a film playing on the plate stops at the take-back (the
  remount starts a fresh plate; the reload stopped it too). Hand the film's file and time to
  the new plate as the remount mounts it.
- **13-native-6b-14i-3** (S, idea): the liquid on the plate is lost at the take-back (the new
  engine starts from a still plate, as the reload's did). The helper's last fields could be
  read back over the door before it shuts, when the helper froze rather than died.

## Notes

- **13-native-6b-14i**: the plan's pointer was wrong: `src/engine/start.ts` never reads the
  Mac door; the engine is chosen once in `LiquidVisualizer` at mount (`engineInWorker`, then
  `makeWorkerPlate` or `mountEngine`), so the swap is a remount there, not a change to the
  start. The MacBook Pro reading is owed: `docs/plan/needs/13-native-6b-14i-mbp.md`.
- **13-native-6b-14k**: with no reload, an open projector window no longer has a reload to
  follow; whether it picks up the page's own plate is part of the owed reading.
