# Check lines for docking and panel windows (55-36, 55-5, 8g-1/2/3)

Ships: none

**Checks added.** `scripts/layoutDock.mjs`, a module beside `scripts/layout.mjs` (at its size ceiling) and run from it, holds seven lines. 55-36: the plate preview and Save are the same box on Perform, Sequence and Setup at 1440×900 and 1280×800, from a fresh page per tab and after ⌘2/⌘3 on one page. 55-5: a panel docked from the panel browser on a full deck lands in the window and inside the deck's visible box, deck at its start and at its end, and its title's flash animation starts once and runs out once (counted from the animation events). 8g-1: ⌘1, ⌘2, ⌘P, ?, B and Tab pressed in a popped Cues window reach the desk; its set name field keeps b, space, r and 1 and still passes ⌘2. 8g-2: after a reload with Cues and Tools popped, "Reopen the windows" brings both back in one click, each drawing its panel (not a failed card), with away cards on the desk. 8g-3: on Sequence the popped Tools window stays and nothing claims it, and Bring it back docks Tools in Sequence's deck with its controls; Close on the failed card of a popped panel that throws (`chromaglassPanelFault`) closes its window and leaves no away card; the phone layout taking the page closes the windows the desk opened.

**Red before, green after.** On 7c3aa19 (before #1735) the 55-36 line is red (Sequence's plate 733×482 against Perform's 824×450 at 1440) and the 55-5 line is red (the Mixer at x 2942 on a 1440 window). On 2d7735d (before #1714) the 8g-1, 8g-2, 8g-3 and failed-card lines are red. The desk-going line was green on both parents (the desk already closed its windows on unmount); it was proved by taking `closeAll()` out of the desk's unmount and seeing it red ("the window stayed up with the desk gone"). All seven green on main.

**No phone change.** No touch path is asked: the lines are the desk's and its panel windows'.

## Found
- **55-5**: the desk takes `cg-dock-flash` off on a 1.2 s timer started a frame before the 1.1 s animation, so a late first frame ends the flash by a cancel (1.07 s headless). Unseen, since the keyframes run to transparent on an ease-out; the line counts a cancel past 0.9 s as the flash played. Clearing the class on `animationend` would make it exact.
- **8g-2**: Playwright lets a page open windows without a gesture, so a real browser's popup blocker may let only the first of two windows reopen on one click. Worth a look on the Mac.
- **8g-1**: R, Space and Esc (Mixer sheet) from a panel's window are not asked; `docs/plan/needs/8g-1-window-show-keys.md`.

## Notes
- **55-36**: the check it was owed is written (`npm run layout`).
- **55-5**: the check it was owed is written (`npm run layout`).
- **8g-1**: written for ⌘1–3, ⌘P, ?, B, Tab and the field; R, Space and Esc wait.
- **8g-2**: the check it was owed is written (`npm run layout`).
- **8g-3**: the check it was owed is written, Bring it back, failed-card Close and the desk going (`npm run layout`).
