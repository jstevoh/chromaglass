# src/components/settings: the settings panel's sections

`SettingsPanel.tsx` was 201 KB until PLAN 19ai-9, and 160 KB of it was one JSX tree:
twenty-nine sections, each `{keep(id) && (<section ...>)}`, reading the panel's props and
locals by name. Each section is now a component here, its markup moved verbatim, and the
panel draws them in the order they stood. A section is handed one object, `SectionCtx`
(`props.ts`), and destructures the names its markup reads; the panel keeps the shells (the
sheet with its rail and search, the Stage sheet, a desk panel), the engine's polling and
the section state.

Files follow the rail's groups (`lib/settingsMap.ts`), with Feed cut by section because it
holds the three longest:

| File | Sections (by id) |
|---|---|
| `PlaySections.tsx` | `master`, `mixer` |
| `SoundSection.tsx` | `audio-input` |
| `ShuffleControls.tsx` | none of its own: `ShuffleControls` (Shuffle's Off / On a Timer / On a Drop and its note, drawn in `SoundSection`'s Set-up fold with the `Shuffle Every` slider passed as its child, so the dial stays in the sheet's own markup for `npm run panel`) and `shuffleSummary` for the fold's line (PLAN 14z-8) |
| `SoundFolds.tsx` | none of its own: `OtherProgramsFold` (Ableton Link, DAW bridge, OSC out), `SetupFold` (Input Delay, On a New Song, Shuffle), `useSettingsSearchQuery`, `matchesOtherPrograms`, `matchesSetup`, and `otherProgramsSummary`, drawn inside `audio-input` so one-time setup stays folded until opened, active, in trouble, or matched by Settings search |
| `RoomFilmSections.tsx` | `room`, `film` |
| `PatchesSection.tsx` | `patches` |
| `ControlSelect.tsx` | `ControlSelect`, a patch row's Control list: one option until someone reaches it, then the whole list (`npm run golookdom`) |
| `HandControls.tsx` | none of its own: a hand cord's Size, Roam, Spot (Across/Down when no area is picked, 57-24), Volume, Drops and masters, under its row in `patches` (PLAN 38v-1) |
| `MidiSection.tsx` | `midi` |
| `LookSections.tsx` | `look`, `show`, `camera`, `stock`, `lamp`, `macro` |
| `TextureSection.tsx` | `texture`: `TextureSection`, the dye up close: turbulence, grain, particles, lacing, air (PLAN 35c-8) |
| `DarkFieldSection.tsx` | `darkfield`: `DarkFieldSection`, the black light (UV Lamp, Dye Fade, PLAN 62-1), the fire and the black water (Firelight, Flicker, Black Water, 62-2), the lamps at the side (Edge Lamps, 62-4), the chemical clock's own light (Clock Glow, 62-5), dark field, foam optics and the polarisers (PLAN 35c-8) |
| `SpecialSection.tsx` | `special`, in Chemistry: `SpecialSection`, soap film, glow, glitter and the tank (PLAN 35c-8) |
| `VideoSignalSection.tsx` | `signal`: `VideoSignalSection`, the old video machines (PLAN 59-19b) |
| `VideoLoopSection.tsx` | `videoloop`: `VideoLoopSection`, the camera on the wall, with Trap/Release and the camera tiller (PLAN 59-19, 59-19c) |
| `MoireSection.tsx` | `moire`, the moiré pack's sheets (PLAN 45a) |
| `CutGelsSection.tsx` | `cutgels`: `CutGelsSection`, gel and card on the glass (PLAN 59-20) |
| `LookBuildSection.tsx` | `build`: `LookBuildSection`, Build a Look: a look's dyes, pour styles, liquids, areas and opening picture (PLAN 59-54) |
| `LookBuildPickers.tsx` | `LookBuildPickers`, not a section: those pickers, drawn by the section, the phone's Looks sheet and the remote (`thumb` for 44 px targets; `onLay` where the caller can lay the plate again; `disabled` to switch off every picker and the dish when the remote is offline) |
| `SlitScanSection.tsx` | `slitscan`: `SlitScanSection`, the slit-scan camera (PLAN 59-20) |
| `MotionSections.tsx` | `kaleidoscope`, `tilt`, `spin`, `physics`, `automation` |
| `ChemistrySections.tsx` | `squish`, `oil`, `ferro`, `reactions` |
| `PourSections.tsx` | `interaction`, `liquids` |
| `StageSections.tsx` | `projectors`, `mapping`, `mark`, `simulation`, `layers` |
| `SavedLogoShelf.tsx` | `SavedLogoShelf`, not a section: saved logo library shelf rendered inside Stage → Mark (`StageSections.tsx`) for one-click logo switching and persistence |
| `FeedbackPane.tsx` | not a section: Feedback, the rail's last row under the groups, and the phone's More → Feedback sheet (PLAN 39a) |
| `GpuPassReadout.tsx` | `GpuPassReadout`, not a section: `?debug`'s GPU pass list under the Simulation section's frame split (PLAN 14ab-17) |
| `controls.tsx` | `Slider` and `PinChips` (with `PinContext`), which every section draws |
| `patchLists.ts` | what a patch listens to and is plugged into, plus `sameMapping`, `patchesSectionEqual`, `usePatchCordCallbacks`, and `areasForCordLayer` |
| `props.ts` | `SettingsPanelProps`, its domain bags (`FilmPanelProps`, `TempoPanelProps`, `ScenePanelProps`, `WallPanelProps`, PLAN 19ai-9a), and `SectionCtx` |

A new section is a component in its group's file, a `<XSection c={c} />` line in the
panel's `sections` at its place in the sheet, and a row in `SETTINGS_SECTIONS`. A name a
section starts reading goes into `SectionCtx` and the object the panel builds; the
typecheck says which is missing. The checks that read the panel's markup as text (`panel`,
`desklayout`, `rowfade`) read the panel and this folder as one text through
`scripts/settingsSource.mjs`, so a section's `<Slider>` is found wherever it lives.

Sound (`SoundSection.tsx`) is the one page for sound since PLAN 35c-7: its top is the
Sound sheet's body (`SoundPanel`), which App() hands the panel as `soundSources`, a
function given the section's Input picker to draw under the Mic. `SettingsPanelProps`
lost `onOpenSound` for it: there is no sheet to open.
