# 14ae-4b: the Settings drawer no longer lies over Record and Blackout

Ships: 14ae-4b

`npm run soundwords` was 15/16 on main: the check opens Settings on Sound, leaves it open, and
clicks Record options, and the drawer took the click. It was a fault in the app and not in the
check. 55-40 moved Record and Blackout from the header into the plate bar, and the desk's docked
Settings drawer still started just under the header, so at 1440×900 and 1280×720 Blackout, Record
and Record options were all under it. A show with Settings open had no Blackout on screen.

The drawer now starts at the top of the plate (186 px at 1440×900), below the plate bar.
`usePreviewFrame`, which already measures the plate's hole, publishes its top as
`--plate-hole-top`, and Settings (and Stage) pass it to the sheet; with no desk the drawer stays
under the header as before. The check is unchanged.

`soundwords` 27/27 (was 15/16, the run stopping at that click). A new line in `npm run layout`
asks that all three buttons are on top with Settings open at both sizes: red before the change,
green after. `layout` 108/109, `panel` 284/284.

Phone: none owed. Settings there is a full-screen sheet, not a drawer, and is not changed.

## Found

- **14ae-4c** (S, open): `npm run layout` is red on main (4ab5b67, 107/108) on "the plate preview
  and the Save button are the same box on Perform, Sequence and Setup": at 1280×800 the plate
  starts at y 222 on Setup and 186 on Perform, so changing tab moves the picture by 36 px.
