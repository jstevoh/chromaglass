# 8-tabs-b: draw desk-own panels in place on the phone's Tabs sheet

Ships: 8-tabs-b

The phone's `More › Tabs` sheet (`PhoneTabsBody.tsx`) previously drew every desk-own panel (`bottles`, `dyes`, `tools`, `cues`, `rides`, `recipe`, `score`, `mixer`) as a button that opened its own phone sheet instead of rendering the panel itself. Now all eight render in place with touch-sized bodies (`≥ 44–48 px` targets, sliders only on the phone per `panelkinds`) via a new module `src/components/phone/PhoneOwnPanels.tsx`, sharing the desk's libs and components (`PickList`, `MixerPanel`, `SongScore`, `LookChip`, `TipPad`, `VideoShelf`, `Bottle`/`LiveBottle`, `PicturePaletteButton`, `DESK_TOOLS`).

- `src/components/phone/PhoneOwnPanels.tsx`: new module providing `renderPhoneOwnPanel`, `PhoneOwnDeskData`, and `PhoneOwnHost` for `bottles`, `dyes`, `tools`, `cues`, `rides`, `recipe`, `score`, and `mixer`. `phone` (QR link from laptop) and `live` (Mac app stream) stay `"On the laptop's desk."`.
- `src/components/phone/PhoneTabsBody.tsx`: renders `t.render(id) ?? renderPhoneOwnPanel(...)` instead of the `OWN_SHEET` redirect button.
- `src/components/phone/PhoneStage.tsx`: passes `PhoneStage`'s live props as `host` into `PhoneTabsBody`.
- `src/components/desk/PickList.tsx`: added optional `touch?: boolean` prop for 48 px phone search/row heights (shared with Rides and Recipe).
- `src/components/desk/deskEqual.ts`: `samePhoneStageSettings` accepts optional `extraOwnKeys` so `PhoneStage` redraws when a setting on `rideKeys` / `recipeKeys` moves while `rides` or `recipe` is open on the active tab, while keeping 46h memoisation skips when closed.
- `src/app/useDeskHandlers.ts` & `src/App.tsx`: added memoised `phoneOwnData` (no `settings` dependency, preserving 46h) carrying desk-own cue/ride/recipe state into `phoneDeskTabs.own`, and reused `{...dh.phoneOwnData}` on `<Desk>` so `src/App.tsx` shrinks instead of growing past its size budget.

Carried as a Claude Code PR from the Antigravity branch, with the owed check move made. `scripts/phone.mjs`'s More › Tabs line asked for `phone-tab-open-bottles` to open `phone-sheet-dye`; that button is gone, so the line now asks for the in-place body (`phone-tab-bottles` inside `phone-tab-panel-bottles`), no open button, at least two bottles as radios, the shortest at 44 px or more, and a tap on an unpicked bottle that picks it while the one picked before lets go (one checked after). Moved to what the feature now is, not loosened: a body that drew but ignored taps fails the last part.

Verification in this session (cloud, `PW_WEBGPU=1`):
- `npm run phone`: the More › Tabs line passes (18 bottles, shortest 48 px, a tap moves the pick from `ink` to `water`, one checked after; the probe lives in `scripts/phoneTabs.mjs` because phone.mjs is over its size budget, and phone.mjs shrinks 207 bytes). One line fails, portrait plate 66% < 67%, which already fails on main at d3205c2 without this change.
- `npm run layout`: 106/106.
- `npm run panel` 275/275, `desk` 59/59, `panelkinds` 21/21, `deskmemo` 38/38, `desklayout` 72/72, `sizes` all passed, `lint` exit 0.

## Notes
- **8-tabs-b**: the bottles line in `scripts/phone.mjs` is moved (above). The other seven in-place panels (dyes, tools, cues, rides, recipe, score, mixer) have no phone line yet; that is narrowed into `docs/plan/needs/8-tabs-b-phone-check.md`. `phone` and `live` remain `"On the laptop's desk."` because they are laptop/Mac-app-specific surfaces.
