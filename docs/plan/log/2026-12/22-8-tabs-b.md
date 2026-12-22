# 8-tabs-b: draw desk-own panels in place on the phone's Tabs sheet

Ships: 8-tabs-b

The phone's `More › Tabs` sheet (`PhoneTabsBody.tsx`) previously drew every desk-own panel (`bottles`, `dyes`, `tools`, `cues`, `rides`, `recipe`, `score`, `mixer`) as a button that opened its own phone sheet instead of rendering the panel itself. Now all eight render in place with touch-sized bodies (`≥ 44–48 px` targets, sliders only on the phone per `panelkinds`) via a new module `src/components/phone/PhoneOwnPanels.tsx`, sharing the desk's libs and components (`PickList`, `MixerPanel`, `SongScore`, `LookChip`, `TipPad`, `VideoShelf`, `Bottle`/`LiveBottle`, `PicturePaletteButton`, `DESK_TOOLS`).

- `src/components/phone/PhoneOwnPanels.tsx`: new module providing `renderPhoneOwnPanel`, `PhoneOwnDeskData`, and `PhoneOwnHost` for `bottles`, `dyes`, `tools`, `cues`, `rides`, `recipe`, `score`, and `mixer`. `phone` (QR link from laptop) and `live` (Mac app stream) stay `"On the laptop's desk."`.
- `src/components/phone/PhoneTabsBody.tsx`: renders `t.render(id) ?? renderPhoneOwnPanel(...)` instead of the `OWN_SHEET` redirect button.
- `src/components/phone/PhoneStage.tsx`: passes `PhoneStage`'s live props as `host` into `PhoneTabsBody`.
- `src/components/desk/PickList.tsx`: added optional `touch?: boolean` prop for 48 px phone search/row heights (shared with Rides and Recipe).
- `src/components/desk/deskEqual.ts`: `samePhoneStageSettings` accepts optional `extraOwnKeys` so `PhoneStage` redraws when a setting on `rideKeys` / `recipeKeys` moves while `rides` or `recipe` is open on the active tab, while keeping 46h memoisation skips when closed.
- `src/app/useDeskHandlers.ts` & `src/App.tsx`: added memoised `phoneOwnData` (no `settings` dependency, preserving 46h) carrying desk-own cue/ride/recipe state into `phoneDeskTabs.own`, and reused `{...dh.phoneOwnData}` on `<Desk>` so `src/App.tsx` shrinks instead of growing past its size budget.

Verification run in this session (node checks passed; `npm run phone` was cancelled waiting in `maclock` behind deploy shards and still needs to run, along with moving `scripts/phone.mjs:1017-1022`):
- `npm run panel` → `275/275 checks passed`
- `npm run desk` → `59/59 checks passed`
- `npm run panelkinds` → `21/21 panel-kind checks passed`
- `npm run deskmemo` → `38/38 checks passed`
- `npm run desklayout` → `72/72 checks passed`
- `npm run sizes` → `all passed`
- `npm run lint` → `exit 0`

## Notes
- **8-tabs-b**: check move owed in `scripts/phone.mjs:1017-1022` (see `docs/plan/needs/8-tabs-b-phone-check.md`): it still pins `phone-tab-open-bottles` opening `phone-sheet-dye`, whereas Perform's `bottles` card now renders `phone-tab-bottles` in place. `phone` and `live` remain `"On the laptop's desk."` because they are laptop/Mac-app-specific surfaces.
