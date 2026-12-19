# 19ak-67: main's 12-19 Stage mode reds (layout, switches, readable, phone, tip pad, desk reach, assistant)

Ships: 19ak-67

Main's deploy of 8d7dd15 (12:19 UTC 12-19) was red in the browser parts. `npm run culprit` named
#1768 (54i-11, Stage mode and the status strip) for The layout, Readable, Switches, The phone,
Tip pad, deskreach and the assistant's room keys: last green deploy 790e537 (07:14Z), first red
the deploy after #1768 merged (08:09Z). Every line traced to five things the merge did:

1. The desk strip took a new 24 px grid row 2 across the whole desk without renumbering the
   rows placed by number, so the side columns (`gridRow: 2 / 4`) lost 24 px and the deck names
   (`gridRow: 3`) landed in the wrong row. That is the 1280×800 rides under the fold, the
   Tip pad off screen at 40 px (and the tilt lines behind it), the bottles under the strip at
   900 px, the 361 controls at rest in Perform's menus and the knob that would not take a hand.
   The strip now sits at the top of the plate's own column, so only the plate gives up its height.
2. The Stage mode button was 100×20, under the 24 px floor: now 24 px tall.
3. The strip's slot labels were 11 px, under the 12 px floor (398 lines in 71 views): now 12 px,
   desk and phone.
4. With Stage mode on, the switch that turns it off lit itself in the dimmed tokens: 1.00:1 on
   against off on the desk and the phone, and the settings sheet's track was not the accent.
   Those three switches carry `data-stage-keep`, under which the on-state tokens are the day ones.
5. `stageMode` was a rig key the assistant's room list did not have: `assistant.mjs --write` (90).

## Found
- **19ak-67** (S, shipped here): main's 12-19 Stage mode reds after #1768, five causes, fixed in the app with no check changed.
- **19ak-67b**: "A show night" went red at deploy 1854 (280eb37, 06:13Z) on the owner's Mac; culprit names #1767 (Guide, PerformerGuide, TrackPanel). Not fixed here.
- **19ak-67c**: "The press and its lift" and heldpress are red on owner-mac-b only from deploy 1843 (03:24Z); suspects #1754, #1755, #1753, #1747, #1752 need a Mac bisect (bars are per Mac).
- **19ak-67d**: "The show opens without stopping" has been red on owner-mac-b on every deploy read since 1836 (02:06Z), before today's window; "The sound's renders, with a plate" flips (suspects #1748, #1783, #1785).
- **19ak-67e**: lab33 smear and lab6 inktitle run out of time on the cloud shard; #1651 splits the smear check.

## Notes
- **54i-11**: the strip is no longer a row of the desk grid but the first child of the plate column, a rounded 28 px bar; on the phone it stays in the Play tray and the Stage dock.
- **54i-11**: the dark booth keeps exactly one lit thing outside the plate, the Stage mode switch when it is on, so the way out of it can be found in the dark.
