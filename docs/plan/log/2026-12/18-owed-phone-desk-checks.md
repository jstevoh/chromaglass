# 55-3, 55-24, 55-39, 55-43, 55-4a: the owed phone and desk checks

Ships: none

This writes the checks Antigravity's shipped 55-3, 55-24, 55-39, 55-43 and 55-4 owed; their need
files are answered and deleted.

**Phone (`npm run phone`, 385 of 385 on this tree).** Three phone lines had gone red on purpose-built
changes, not on faults: 55-3 folded the Looks sheet's controls behind `phone-look-controls-toggle`,
so the Ben-Day and Projector Focus lines found no controls; and 55-24 made a held finger leave
Clean screen alone and a two-finger tap bring the controls back, so the old "a still finger brings
them back" line was red and the run then timed out on a hidden dock. Both blocks moved out of
`scripts/phone.mjs` (near its size line; it shrank 144727 to 139904 bytes and its ceiling is banked)
into `scripts/phoneLookControls.mjs` and `scripts/phoneClean.mjs`. New lines: at 390×844 the Looks
sheet opens with its first look chip wholly in view and drawn on top, inside the sheet's scroller, unscrolled (55-3);
the clean-screen hint fits the screen at 12 px or more and 80 % opacity or more and names the
two-finger tap (its alpha read from Chromium's oklab colour, not assumed), a painting finger, a held
finger and a one-finger tap leave the controls hidden, and a two-finger
tap brings them back (55-24).

**Desk (`npm run deskreach`).** The macro line's bar changed on purpose: 55-39 moved Macro after
Patches and added the deck's row of panel names, so the bar is now that Tools, Dyes and Patches
stay whole unscrolled, Macro's name is on the screen, and one click on it brings every Macro dial
whole. New lines in `scripts/deskreachDeck.mjs`: the names matched to the panels by id, every deck name whole and drawn at 1280×800, and a
click on a hidden panel's name brings it whole into the deck (55-39); "+ Panel here" only in edit
mode, opening the panel list, and the last panel growing to fill the deck up to twice its width on
Sequence and on Setup with Live Show docked last (55-43); the desk's first-visit hint, its three
lines inside the preview letting the pointer through, gone on the first press and not drawn on the
next load, and the No sound chip opening Sound's source (55-4).

## Found

- **55-39** Bug, red in `deskreach`: at 1280×800 a click on Film's name leaves Film 20 px past the
  deck's right edge. Once the deck scrolls it starts at x 28, so its clientWidth drops 1224 to 1196
  and its end moves 1718 to 1746; `scrollDeckPanel` (Desk.tsx) clamps to the end read before the
  scroll and stops 28 px short. Passed to the phone-and-desk reds thread.
- **55-4** Without WebGPU (CI's Linux Chromium) the needs-WebGPU screen covers the desk's plate, so the 55-4
  press line sends its pointerdown to `#liquid-canvas` and says so; with WebGPU it presses with
  the mouse.

## Notes

- **35c-6a** rides1280 at 1280×800 is still red on this tree, unchanged by this PR.
