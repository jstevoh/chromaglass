# 13-native-6b-5: the helper's app step read on the MacBook Pro's Metal

Ships: none

The need 13-native-6b-5-enginehelper-mbp asked whether the helper's new lines (Speed ×5, the
held show, the look laid by applyPreset, Turbulence over 40 frames) read the same on Metal as on
Mesa's software Vulkan in the cloud, since Metal's own rounding and frame pacing are what the
helper meets in the app. They do. `npm run enginehelper` on the MacBook Pro (Apple M5 Max, Metal
driver on macOS 27.3) at `main` `8b380ab`, under maclock, plugged in, screen awake and unlocked,
another app holding the GPU at 22 to 23%: exit 0, 24 ok, no FAIL, 10 runs in 17 s at a 256² grid
and frame. Its need file is deleted here.

Metal against the cloud's numbers from #1672's entry (same seed, same frames):

| line | Metal (MacBook Pro) | software Vulkan (cloud) | bar |
|---|---|---|---|
| control (same Lamp Warmth, desk patch, clock ping) | 0.00 levels, every pixel the same | 0.00, pixel-identical | ≤ 0.5 |
| Lamp Warmth 0 → 3.75 | 36.62 levels, red over blue 122.2 → 222.2 | 36.24, 122.6 → 222.2 | > 4 and 4× control |
| Turbulence 0 → 1, 40 frames | 7.22 levels (second bare run 0.00) | 7.24 (0.00) | > 1 and 4× bare |
| Speed ×5 | dt 0.00059 → 0.01215, 20.58× of 20.58×; 1.65 levels | same dt; 1.51 levels | within 10%; > 1 |
| show held from the desk | clock stays 0.0833 s, bare reaches 0.1833 s | 0.0833 vs 0.1833 s | 0.0833 |
| Classic → galaxy laid | dyes 7 17 18 21 20 8; 126.23 levels from bare, 130.02 from Classic relaid | 7 17 18 21 20 8; 126.55 from bare, 130.27 from Classic relaid | > 4 and 4× control |
| Classic relaid by command | dyes 20 1 17 0 7, as open laid | 20 1 17 0 7 | Classic's |
| stamped patch lags | 0.0, 0.3, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0 ms | 0.3 to 29 ms | 0 to 250 ms |

The step's derived numbers (dt, the hold clock, the dyes laid) are the same to the last printed
digit on both; the frame differences move by under 0.4 levels, which is most likely the two drivers' float
rounding in the plate shader and the solver, not the lane. Speed ×5 is the closest pass on both
(1.65 against a bar of 1): it is a dt change read after six frames, so it stays small by nature,
and Metal reads it a little further from the bar than the cloud. The lags are lower on Metal than
on the cloud's software rasterizer, which spends its frames on the CPU the pipe also needs.

## Notes
- **13-native-6b-5**: answered on Metal, nothing to fix. Log and machine state are kept on the
  MacBook Pro in `~/cg-scratch/13-native-6b-5-mbp/`. The adapter line names the driver, not the
  GPU; a later helper line could print `adapter.info.device` so readings name their chip.
