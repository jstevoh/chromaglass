# 13-native-6b-6: the Mac helper runs the app's own engine and frame loop

Ships: 13-native-6b-6

Until this PR the Mac Dawn helper's engine lane stepped a look itself (6b-5's `openLook`: the
app's `FluidSimulation` on the lab's solver) and drew nothing past the step. Now the helper's
`open` mounts the app's own engine, the one the page's worker runs (`runEngine`, with
`installPageGlobals`), on a canvas facade whose frames are the helper's surfaces
(`scripts/dawnplate-app.ts`, new). Every message after `open` goes to that engine; the lane
still answers `hello` and `clock` and keeps each patch's lag and the look sent. So the helper
plays everything the frame loop plays: the cords, the hands, the bubbles, the music, the dish's
turning, the rings, evolve, the back layer, the phrase and the pace, and a look lands with the
app's own lay. `openLook`, `stepApp`, `camOf` and `takeLane` stay in `dawnplate-entry.ts` for a
side-by-side until the MacBook Pro's reading (see needs).

`npm run enginehelper` reads the app's engine through its debug report (`?lockstep=1&debug&seed=5`
as the helper's page address, `CG_HELPER_QUERY`). Cloud, Mesa's software Vulkan, 256², 12 runs
in 126 s, all ok (lane half: 14 ok):
- control: 0.00 levels from the bare run, pixel-identical (was 0.00).
- Lamp Warmth 0 to 3.75: 36.66 levels, red over blue 121.9 to 222.4 (was 36.24). It first read
  0.00: the app draws the opening's lean display, which has the lamp's test written false,
  until the whole display is built behind the show. The run now draws until the plate draws
  whole (frame 17 here) and compares with a bare run of as many frames.
- Turbulence 0 to 1: 13.01 levels over 40 frames against a second bare run's 0.09 (was 7.24).
- Speed ×5: dt 0.00059 to 0.01215, 20.58× (deriveStep's 20.58×), 1.54 levels.
- Show held: the show's clock 0.0059 s after 40 frames, under the bare run's 0.0118 s after 6
  (a still run reached 0.0768 s in 40). The bar now races the held show against the bare
  run's clock, since the app's engine steps once more after the hold lands.
- Look Classic to galaxy: the lay's dyes 7 17 18 21 20 8 (galaxy's), 125.84 levels from the
  bare run, 130.70 from Classic laid again by command (the control, 20 1 17 0 7).
- Dish turning (new, the frame loop's house stage): Rotation Speed 0.3 turns the dish 0.0539 rad
  in 40 frames (a bare run stays at 0.6836), the plate's shot 0.0513, 11.47 levels.
- Lags 2.0 to 59 ms over the pipe for nine stamps (were 0.3 to 29 for eight).

`npm run dawnplate` all ok; `npm run enginerun` all ok; `npm run quick` 1 of 1.

## Found
- **13-native-6b-7** (M, open, with 13-native-6b): the Mac app drives only 6a's frame lane;
  nothing but `npm run enginehelper` sends the engine lane its `open`. Wire `DawnPlate.swift`
  to open the engine lane with the page's settings and forward the page's messages to it.
- **13-native-6b-8** (S, open): once the MacBook Pro reads 6b-6 green, delete 6b-5's `openLook`,
  `stepApp`, `camOf` and `takeLane` from `dawnplate-entry.ts` and the host's 6b-5 path.
- **13-native-6b-9** (S, open): the helper's surfaces are 8-bit; the app's HDR plate format
  (rgba16float on the XDR) is not yet asked of the helper.
- **13-native-6b-10** (S, open): an IOSurface imported by the helper has no COPY_SRC, so the
  engine's `grabFrame` (the record button, the snapshot) cannot read it; read through a copy.
- **13-native-6b-11** (S, open): a lost device remounts the engine on a fresh device, but the
  imported surfaces belong to the old one; the helper must import them again.
- **13-native-6b-12** (S, open): Mesa's llvmpipe once printed a SPIR-V error ("Operand cannot be a type", OpFunction) on
  standard output from one of the app's pipelines in a full run; it did not repeat. The check
  now passes such lines to standard error instead of failing to parse them; find which
  pipeline's SPIR-V it was (Metal and Chrome take it).

## Notes
- **13-native-6b-5**: its needs entry is replaced by 6b-6's: the same command now reads the
  app's engine, so the Metal reading is of 6b-6.
