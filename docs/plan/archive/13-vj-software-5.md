# Archive: 13. ChromaGlass in popular VJ software (continued)

The closed items of [`docs/plan/13-vj-software-5.md`](../13-vj-software-5.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## 13.8 The native renderer, in steps (the owner asked 2026-11-28: "as native Metal as possible")

- **13-native-film-1b** — **Shipped** 2026-12-24, #2097 (`docs/plan/log/2026-12/24-mbp-readings.md`). (S, Claude, open): the MacBook Pro run of `npm run nativefilm` (docs/plan/needs/13-native-film-1-mbp.md). First run 12-23 on 633b99b: the stepping held (kept 430, held 0; take appended 430, dropped 0, stepped; ffprobe 430 frames at 60/1, HEVC Main 10, `arib-std-b67`, `bt2020`, 1024x1024), but the page-mode wall drew at 8.4 Hz (3.7 frames a second, 9 ms GPU and 3.6 ms encode a frame) and the old stall cap, ten times the show time, ended the film at 430 of 600 though it would have been whole in 196 s. This PR's second commit makes the stall watch wait on progress (no frame for 15 s) and the harness's backstop allow one frame a second. Second run 12-23 on c094853: whole, kept 600 of 600 after 120 warm, held 0; take appended 600, dropped 0; ffprobe 600 frames at 60/1, HEVC, `arib-std-b67`, `bt2020`, 1024x1024; the app quit 0 after 218 s with the wall at 7.93 Hz; `npm run watch` exit 0, no hitches, jitter 0 ms. The harness failed one line, the take's `stepped` compared against the rate though the recorder writes a flag; the third commit reads it as a flag and takes the rate from `steppedFilm.fps`. Left open only for one green harness run on the fixed line.
- **13-native-film-1f** — **Shipped** 2026-12-23, #2332 (`docs/plan/log/2026-12/23-native-film-step.md`). (M, Claude, open): a stepped film from the native app runs at the page-mode wall's rate, 8.4 Hz on the MacBook Pro (the same slow page plate as 13-native-6b-22; `--app` holds about 119 fps there). A 10 s take costs about 3 min; a 60 s YouTube film would cost about 16. Films want either that fix or a stepped path that asks frames as fast as the helper draws them instead of on the wall's refresh.

- **13-native-film-1c** — **Shipped** 2026-12-23, #2332 (`docs/plan/log/2026-12/23-native-film-step.md`). (S, Claude, open): a page's automations (tours, timed looks, `?look=` journeys) still run on the wall's clock, so a stepped film of one is not stepped. Put them on `showNow()`.
  - 2026-12-23, #2332: No phone version: this is a Mac filming tool. The one shared change, the look fades' timer on `showInterval`, behaves as the `setTimeout` it replaces on a live clock (web, phone, Mac).

- **13-native-film-1e** — **Shipped** 2026-12-23, #2332 (`docs/plan/log/2026-12/23-native-film-step.md`). (S, Claude, open): `--film` pictures (the page's own film frames) are still timed by the app, not stepped.
