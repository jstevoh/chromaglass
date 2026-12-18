# 55-3, 55-24: the phone's Looks sheet opens on its looks, and the clean-screen hint says two-finger tap

Ships: 55-3, 55-24

**55-3:** Extracted the Looks sheet's folded controls into `src/components/phone/PhoneLookControls.tsx` (with shared sheet primitives in `src/components/phone/PhoneUi.tsx`, keeping `PhoneStage.tsx` under 100 KB). The Looks sheet now opens on the `Random look` / `Back` / `Save` row followed immediately by a collapsed `Look controls` disclosure button (`phone-look-controls-toggle`, `aria-expanded`) and the named 64 px look chips (`LookChip` with `labelled`), so the first rows of looks appear immediately inside the first screen of the sheet at 390×844 without scrolling past nine controls. Expanding `Look controls` (`phone-look-controls`) reveals Lamp Ground, `PhoneMoire`, Two Projectors, Projector Focus, `PhoneLens`, Dye Index Boost, Heat, and (when active on opening) Ben-Day Dots and Reaction.

**55-24:** Extracted `useCleanScreenTouch` into `src/app/useCleanScreen.ts` (keeping `src/App.tsx` within its size window). Touch exit from clean screen now requires a two-finger tap (`maxCount === 2`, no finger moved > 14 px, completed within 450 ms) instead of a single still finger held for 700 ms, so single-finger strokes and holds on the plate (such as Heat's held finger) do not dismiss clean screen. Updated the clean-screen hint in `src/App.tsx` (`data-testid="clean-hint"`) to show `"Two-finger tap brings the controls back"` on phone/touch (`"Esc brings the controls back"` otherwise), wrapped (`max-w-[calc(100%-2rem)]`), at 12 px (`text-[12px]`), 80% white (`text-white/80`), sentence case, and updated `phone-hide`'s `aria-label` in `PhoneStage.tsx`.

## Found
- **55-3b** (S, open): Update `scripts/phone.mjs:799,825` to open `phone-look-controls-toggle` before reading `phone-ben-day` and `phone-projector-focus`, and add a 390×844 pass-mark line checking that the first look chip sits inside the first screen of `phone-sheet-looks`.
- **55-24b** (S, open): Update `scripts/phone.mjs:1074-1080` from a 1-finger center hold to a 2-finger tap for exiting clean screen, and assert `clean-hint` fits within 390 px, is wrapped at 12 px and 80%, and reads `"Two-finger tap brings the controls back"`.

## Notes
- **55-3**: `npm run desk` (48/48), `npm run panelkinds` (21/21), `npm run lint`, `npm run sizes`, and `npm run build` all pass on the branch. Browser harnesses (`npm run phone`, `npm run readable`, `npm run looksgrid`, `npm run saves`) were blocked on `owner-mac` deploy and the active film lock queue after > 15 min waiting, so the check moves and browser measurements are queued in `docs/plan/needs/`.
