# 54r-0c-2d: tighten Setup's WallTestBar padding so it stays on one row at 1280×800

Ships: 54r-0c-2d

Adding Stand by (`54r-0c-2`, #2249) put four `px-4` controls inside `WallTestBar`
(`Live`, `Test pattern`, `Identify`, `Stand by`), carrying 128 px of horizontal padding
inside Setup's `plate-show-group` beside `Record` and `Blackout`. At 1280×800 the plate
column is 550 px wide, so `plate-show-group` wrapped `Blackout` onto a second row and
dropped the plate 36 px below Perform and Sequence (`356,222 550×234` vs
`356,186 550×270` in `scripts/layoutDock.mjs`).

Wrapped `WallTestBar`'s three controls in `<span className="contents [&_button]:whitespace-nowrap [&_button]:px-1.5 min-[1440px]:[&_button]:px-3">` (`src/components/desk/WallTestBar.tsx`).
- Keeps `Record` and `Blackout` untouched at `px-2.5` on every tab, so `Blackout`'s box stays identical across Perform, Sequence, and Setup (`55-40`).
- Keeps Perform and Sequence untouched (`plate-show-group` stays `377.5×40`).
- Matches `Segmented`'s existing `compact` padding (`px-1.5`) below 1440 px, saving 80 px across the four buttons inside `WallTestBar` (`Live`, `Test pattern`, `Identify`, `Stand by`), and relaxes to `px-3` at 1440 px and wider.
- `whitespace-nowrap` prevents any label (including `Back to show` when Stand by is pressed) from wrapping vertically inside its 32 px button.
- Phone version: none owed (`WallTestBar` is desk-only; the phone uses `StandbyPill.tsx` and has no plate bar).

`npm run layout` was attempted on both `origin/main` and this branch, but waited over 15 minutes on `scripts/runnerhold.mjs` while `reelreader` run `51915159728` held `reelreader-mac` / `reelreader-mac-2`. Per the waiting cap in the run instructions, the layout check was stopped and is left to run once that lock clears (or in the nightly sweep).

Checks run locally:
- `npm run lint` → `linthypot: ok (no file has more Math.hypot calls than it had on 2026-12-18)` (`exit 0`)
- `npm run sizes` → `all passed`
- `npm run panel` → `284/284 checks passed`
- `npm run desk` → `65/65 checks passed`
- `npm run panelkinds` → `21/21 panel-kind checks passed`
- `npm run desklayout` → `79/79 checks passed`
- `npm run build` → emitted `.\[\&_button\]\:px-1\.5 button`, `.\[\&_button\]\:whitespace-nowrap button`, and `@media(min-width:1440px){.min-\[1440px\]\:\[\&_button\]\:px-3 button}` in `dist/assets/index-DU6bd0bE.css`.

## Notes
- **54r-0c-2d**: `npm run layout` could not run here because `reelreader` run `51915159728` held the Mac runner lock past 15 minutes. Confirm the `scripts/layoutDock.mjs:125` line passes at 1280×800 and 1440×900 (and check with Stand by pressed to `Back to show`, and with Blackout pressed to `Blacked out` at 1280×800).
