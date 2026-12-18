# 13-native-6b-8: the Mac helper drops 6b-5's own step

Ships: 13-native-6b-8

Since 6b-6 the helper's engine lane mounts the app's whole engine (`openApp` in
`scripts/dawnplate-app.ts`), so 6b-5's path was unreachable: no run set `run.app`, and
`openLook`, `stepApp`, `camOf` and `takeLane` in `scripts/dawnplate-entry.ts`, the host's
`takeLane` call in the 6a draw and its `appOf` were dead. They go, with the lab's render
option `cellClock` that only `openLook` passed (`scripts/lab-entry.ts`; the typecheck proves no
other caller). The 6a frame lane keeps `stepOver` and draws as it did: `npm run dawnplate` all
ok (100% lit, 35 colours; control 0% lit), `npm run enginerun` 10/10, `npm run enginewire`
98/98, `npm run enginehelper -- --lane-only` all ok.

The gate was the owner's MacBook Pro reading 6b-6 on Metal (12 runs at 256² in 17 s, the GPU
otherwise idle). Every line read ok but one: control 0.00 levels; the lamp 41.07 levels, red over
blue 104.8 → 218.1, the whole display at frame 391 (twin 397); Turbulence 1.37 levels (second
bare 0.15); Speed ×5 20.58× against 20.58×, 1.44 levels; galaxy's dyes 7 17 18 21 20 8, 125.52
levels, Classic laid again 130.41; the dish turning 0.0182 rad, shot 0.0174, 3.96 levels; lags
0.3 to 1.4 ms; ready 100% lit, 45 colours. The red was the show held from the desk: held right
(6 steps, clock 0.0059 s, under the bare run's 12 steps and 0.0118 s), but its bar wanted the
forty-frame bare clock at four times the six-frame one, a multiple set on software Vulkan,
where slow frames ramp the pace's dt (46 steps, 0.0797 s). On Metal the pace sits at its floor
and 40 steps reached 0.0394 s, 3.3×. The bar now reads how far a running clock gets from the
steps: at least 0.8 of the six-frame run's time a step over the forty-frame run's steps, over at
least twice its steps (Metal's numbers pass it; a clock that ran on through the hold still
fails the hold's own terms). The owner chose this bar (12-18) over keeping the four. No phone version: this is the Mac helper's plumbing.

## Found
- **13-native-6b-16** (S, open): `npm run enginehelper` on Mesa's software Vulkan fails one line
  in about half the runs, on main as on this branch: Speed ×5 once read 41.15× (the bare run's
  dt halved, 0.00118 → 0.00059), the control once 1.86 levels (bar 0.5), and 6b-12's stray
  SPIR-V line once failed the no-fault line. Find what in the pace's real dt makes two bare runs
  differ there and pin it, or read those lines against a twin run.

## Notes
- **13-native-6b-6**: read on Metal on the owner's MacBook Pro (numbers above); its needs file
  is met and removed.
- **13-native-6b-12**: the stray SPIR-V line on llvmpipe came back once in two cloud runs here.
